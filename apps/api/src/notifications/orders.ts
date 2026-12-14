import { orderSchema } from "@shada/shared";
import webpush from "web-push";
import { z } from "zod";
import type { Db } from "../db/client.js";
import type { Env } from "../env.js";

export type NotifyOrder = (orderId: string) => Promise<void>;

// Checkout is committed before delivery. Don't log subscription URLs or response bodies.
export function queueAlert(notify: NotifyOrder | undefined, id: string, warn: () => void) {
  if (notify)
    void Promise.resolve()
      .then(() => notify(id))
      .catch(warn);
}

// Validate again on delivery since an authenticated maker can write through RLS.
export const endpoint = z
  .url()
  .max(2048)
  .refine((raw) => {
    if (!URL.canParse(raw)) return false;
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      (["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"].includes(
        url.hostname,
      ) ||
        url.hostname.endsWith(".notify.windows.com"))
    );
  });
export const subscription = z.object({
  endpoint,
  keys: z.strictObject({
    p256dh: z.string().regex(/^[\w-]{87}$/),
    auth: z.string().regex(/^[\w-]{22}$/),
  }),
});
const alertOrder = orderSchema.pick({
  maker_id: true,
  order_no: true,
  items: true,
  total_aed: true,
});
export function orderMessage(order: z.infer<typeof alertOrder>) {
  const count = order.items.reduce((sum, i) => sum + i.quantity, 0);
  return `New order ${order.order_no} · ${count} ${count === 1 ? "item" : "items"} · AED ${order.total_aed}. Visitor coming to your counter.`;
}

type Settings = Pick<
  Env,
  "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT" | "RESEND_API_KEY" | "RESEND_FROM"
>;
export function orderNotifier(
  db: Db,
  env: Settings,
  send = webpush.sendNotification,
  mail = fetch,
): NotifyOrder | undefined {
  const deliver = makerNotifier(db, env, send, mail);
  if (!deliver) return;
  return async (id) => {
    // A concurrent offline replay can return the same committed order ID.
    const { data } = await db
      .from("orders")
      .update({ alert_claimed_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "pending")
      .is("alert_claimed_at", null)
      .select("maker_id,order_no,items,total_aed")
      .maybeSingle()
      .throwOnError();
    if (!data) return;
    const order = alertOrder.parse(data);
    const message = orderMessage(order);
    await deliver(order.maker_id, message, "New counter order");
  };
}

export type NotifyTrial = (makerId: string, productName: string) => Promise<void>;
export function trialNotifier(
  db: Db,
  env: Settings,
  send = webpush.sendNotification,
  mail = fetch,
): NotifyTrial | undefined {
  const deliver = makerNotifier(db, env, send, mail);
  if (!deliver) return;
  return (makerId, name) =>
    deliver(
      makerId,
      "A visitor would like to try " + name + ". Please meet them at the counter.",
      "Product trial requested",
    );
}

function makerNotifier(
  db: Db,
  env: Settings,
  send: typeof webpush.sendNotification,
  mail: typeof fetch,
) {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
    RESEND_API_KEY: emailKey,
  } = env;
  const vapidDetails =
    publicKey && privateKey && subject ? { publicKey, privateKey, subject } : undefined;
  if (!vapidDetails && !emailKey) return;
  return async (makerId: string, message: string, title: string) => {
    const jobs: Promise<unknown>[] = [];
    if (vapidDetails) {
      const { data: devices } = await db
        .from("push_subscriptions")
        .select("endpoint,p256dh,auth,user_id")
        .eq("maker_id", makerId)
        .throwOnError();
      for (const device of devices) {
        const parsed = subscription.extend({ user_id: z.uuid() }).safeParse({
          user_id: device.user_id,
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth },
        });
        if (!parsed.success) continue;
        jobs.push(
          send({ endpoint: parsed.data.endpoint, keys: parsed.data.keys }, message, {
            vapidDetails,
            TTL: 120,
            urgency: "high",
            timeout: 8000,
          }).catch(async (error: unknown) => {
            if (error instanceof webpush.WebPushError && [404, 410].includes(error.statusCode)) {
              await db
                .from("push_subscriptions")
                .delete()
                .eq("maker_id", makerId)
                .eq("user_id", device.user_id)
                .eq("endpoint", device.endpoint)
                .eq("auth", device.auth);
              return;
            }
            throw error;
          }),
        );
      }
    }
    if (emailKey)
      jobs.push(
        (async () => {
          const { data: users } = await db
            .from("maker_users")
            .select("user_id")
            .eq("maker_id", makerId)
            .throwOnError();
          await Promise.all(
            z
              .array(z.object({ user_id: z.uuid() }))
              .parse(users)
              .map(async ({ user_id }) => {
                const {
                  data: { user },
                } = await db.auth.admin.getUserById(user_id);
                if (!user?.email || !user.email_confirmed_at) return;
                const response = await mail("https://api.resend.com/emails", {
                  method: "POST",
                  signal: AbortSignal.timeout(8000),
                  headers: {
                    authorization: "Bearer " + emailKey,
                    "content-type": "application/json",
                  },
                  body: JSON.stringify({
                    from: env.RESEND_FROM ?? "Shada <onboarding@resend.dev>",
                    to: [user.email],
                    subject: title,
                    text: message,
                  }),
                });
                if (!response.ok) throw new Error("Order email unavailable");
              }),
          );
        })(),
      );
    if ((await Promise.allSettled(jobs)).some((r) => r.status === "rejected"))
      throw new Error("Alert delivery failed");
  };
}
