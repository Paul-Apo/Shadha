import {
  recapParamsSchema,
  recapQuerySchema,
  reorderParamsSchema,
  type Session,
} from "@shada/shared";
import type { Request } from "express";
import { Router } from "express";
import type { Db } from "../db/client.js";
import {
  findRecapSession,
  getApprovedProduct,
  getPublicContacts,
  listOrdersForSession,
  recordEvent,
  type NewEvent,
} from "../db/repositories/index.js";
import { HttpError, notFound } from "../http/errors.js";
import { instagramUrl, vcard } from "../recap/vcard.js";
import { buildRecap } from "../recap/build-recap.js";
import { reorderMessage } from "../reorder/messages.js";
import { whatsappLink } from "../reorder/whatsapp.js";

/** Public routes reached from the visitor's phone. No kiosk token; rate limited separately. */
export function recapRouter(db: Db, recapTtlDays: number): Router {
  const router = Router();

  async function sessionForToken(rawToken: unknown): Promise<{ session: Session; token: string }> {
    const params = recapParamsSchema.safeParse({ token: rawToken });
    if (!params.success) throw notFound("Recap not found");
    const lookup = await findRecapSession(db, params.data.token, recapTtlDays);
    if (lookup.status === "not_found") throw notFound("Recap not found");
    if (lookup.status === "expired")
      throw new HttpError(410, "recap_expired", "This recap has expired");
    return { session: lookup.session, token: params.data.token };
  }

  /** Counting is best effort: a failed event never blocks the visitor. */
  async function count(req: Request, event: NewEvent): Promise<void> {
    try {
      await recordEvent(db, event);
    } catch (error) {
      req.log?.warn({ err: error, type: event.type }, "could not record event");
    }
  }

  router.get("/recap/:token", async (req, res) => {
    const { session, token } = await sessionForToken(req.params.token);
    const { lang } = recapQuerySchema.parse(req.query);
    const recap = await buildRecap(db, session, token, lang ?? session.language);
    await count(req, {
      session_id: session.id,
      type: "recap_opened",
      product_id: null,
      maker_id: null,
    });
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Cache-Control", "private, no-store");
    res.json(recap);
  });

  for (const action of ["vcard", "instagram"] as const) {
    router.get(`/r/:token/${action}/:makerId`, async (req, res) => {
      const params = reorderParamsSchema.safeParse(req.params);
      if (!params.success) throw notFound("Contact not found");
      const { session, token } = await sessionForToken(params.data.token);
      const { lang } = recapQuerySchema.parse(req.query);
      const recap = await buildRecap(db, session, token, lang ?? session.language);
      const maker = recap.makers.find((m) => m.id === params.data.makerId);
      if (!maker?.contacts.length) throw notFound("Contact not found");
      res.set({
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      });
      const event = { session_id: session.id, maker_id: maker.id, product_id: null };
      if (action === "instagram") {
        const url = instagramUrl(
          maker.contacts.find((c) => c.channel === "instagram")?.value ?? "",
        );
        if (!url) throw notFound("Contact not found");
        await count(req, { ...event, type: "instagram_tap" });
        res.redirect(302, url);
        return;
      }
      await count(req, { ...event, type: "vcard_saved" });
      res
        .attachment("maker.vcf")
        .set("Content-Type", "text/vcard; charset=utf-8")
        .send(vcard(maker));
    });
  }
  router.get("/r/:token/reorder/:makerId", async (req, res) => {
    const params = reorderParamsSchema.safeParse(req.params);
    if (!params.success) throw notFound("Reorder link not found");
    const { session } = await sessionForToken(params.data.token);
    const { makerId } = params.data;

    // Only a WhatsApp contact the maker switched on for the recap, with consent.
    const contacts = await getPublicContacts(db, makerId, "recap");
    const whatsapp = contacts.find((c) => c.channel === "whatsapp");
    if (!whatsapp) throw notFound("Reorder link not found");

    // Name the first product the visitor ordered from this maker, if any.
    const orders = await listOrdersForSession(db, session.id);
    const firstItem = orders.find((o) => o.maker_id === makerId)?.items[0];
    const product = firstItem
      ? await getApprovedProduct(db, firstItem.product_id, session.language)
      : null;

    const link = whatsappLink(whatsapp.value, reorderMessage(session.language, product?.name));
    if (!link) throw notFound("Reorder link not found");

    await count(req, {
      session_id: session.id,
      type: "reorder_tap",
      product_id: null,
      maker_id: makerId,
    });
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Cache-Control", "no-store");
    res.redirect(302, link);
  });

  return router;
}
