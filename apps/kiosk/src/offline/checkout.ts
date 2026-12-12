import {
  syncOrderSchema,
  type CheckoutRequest,
  type CheckoutResponse,
  type HandoffOrder,
  type Language,
  type Snapshot,
} from "@shada/shared";
import { database, snapshot } from "./storage";

export type LocalSlip = Omit<CheckoutResponse, "recapUrl"> & {
  recapUrl: null;
  links: Record<string, string>;
};

export function reorderLink(card: Snapshot["makers"][number], language: Language, name: string) {
  const number = card.recapContacts
    .find((c) => c.channel === "whatsapp")
    ?.value.replace(/[ ()-]/g, "")
    .replace(/^\+/, "");
  if (!number || !/^[1-9]\d{7,14}$/.test(number)) return;
  const message =
    language === "en"
      ? `Salam! I bought ${name} at Al Dhafra Festival through Shada and would like to reorder.`
      : `السلام عليكم! اشتريت ${name} من مهرجان الظفرة عبر شذى وأرغب في طلبه مرة أخرى.`;
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(message);
}

export async function queueCheckout(
  language: Language,
  items: CheckoutRequest["items"],
): Promise<LocalSlip> {
  const data = await snapshot(language);
  const orders = new Map<string, HandoffOrder>();
  const links: Record<string, string> = {};
  let total = 0;
  for (const item of items) {
    const p = data.details.find((p) => p.id === item.productId);
    const maker = data.makers.find((m) => m.id === p?.maker_id);
    if (!p?.in_stock || !maker) throw new Error("Unavailable product");
    let order = orders.get(maker.id);
    if (!order) {
      order = {
        orderNo: "",
        maker: { id: maker.id, displayName: maker.display_name },
        items: [],
        totalAed: 0,
      };
      orders.set(maker.id, order);
      const link = reorderLink(maker, language, p.name);
      if (link) links[maker.id] = link;
    }
    const fils = Math.round(p.price_aed * 100) * item.quantity;
    order.items.push({ ...item, name: p.name, priceAed: p.price_aed, lineTotalAed: fils / 100 });
    order.totalAed = (Math.round(order.totalAed * 100) + fils) / 100;
    total += fils;
  }
  const entries = [...orders.values()].map((order) =>
    syncOrderSchema.parse({
      language,
      makerId: order.maker.id,
      items: order.items.map(({ productId, quantity }) => ({ productId, quantity })),
      idempotencyKey: crypto.randomUUID(),
      localOrderNo: "L-000",
    }),
  );
  // IndexedDB's generator persists across deletes. Commit all makers or none.
  const tx = (await database()).transaction("queue", "readwrite");
  for (const entry of entries) {
    const key = await tx.store.add(entry);
    entry.localOrderNo = "L-" + String(key).padStart(3, "0");
    const order = orders.get(entry.makerId);
    if (order) order.orderNo = entry.localOrderNo;
    await tx.store.put(entry, key);
  }
  await tx.done;
  window.dispatchEvent(new Event("shada-queued"));
  return { orders: [...orders.values()], totalAed: total / 100, recapUrl: null, links };
}
