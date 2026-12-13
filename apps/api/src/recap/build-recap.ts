import { photoCreditSchema } from "@shada/shared";
import type { Language, RecapMaker, RecapResponse, Session } from "@shada/shared";
import type { Db } from "../db/client.js";
import {
  getMaker,
  getPublicContacts,
  listApprovedProducts,
  listEventProductIds,
  listOrdersForSession,
} from "../db/repositories/index.js";

const VISIT_TIME_ZONE = "Asia/Dubai";

/** The visit's date in UAE time, as YYYY-MM-DD. */
export function visitDate(startedAt: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VISIT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(startedAt));
}

export function reorderPath(token: string, makerId: string): string {
  return `/r/${token}/reorder/${makerId}`;
}

/**
 * Builds a visitor's recap: the products they viewed or ordered, and the
 * makers behind them with recap contacts and reorder links. It contains
 * nothing that identifies the visit (no session id) or the visitor.
 */
export async function buildRecap(
  db: Db,
  session: Session,
  token: string,
  lang: Language,
): Promise<RecapResponse> {
  const [orders, viewedIds] = await Promise.all([
    listOrdersForSession(db, session.id),
    listEventProductIds(db, session.id, ["product_viewed", "product_added"]),
  ]);

  const orderedQuantity = new Map<string, number>();
  for (const order of orders) {
    for (const item of order.items) {
      orderedQuantity.set(
        item.product_id,
        (orderedQuantity.get(item.product_id) ?? 0) + item.quantity,
      );
    }
  }

  const ids = [...new Set([...viewedIds, ...orderedQuantity.keys()])];
  const found = await listApprovedProducts(db, lang, { ids });
  const byId = new Map(found.map((p) => [p.id, p]));
  const viewed = new Set(viewedIds);

  const products = ids.flatMap((id) => {
    const p = byId.get(id);
    return p
      ? [
          {
            id: p.id,
            makerId: p.maker_id,
            name: p.name,
            names: p.names,
            category: p.category,
            priceAed: p.price_aed,
            imageUrl: p.image_url,
            ...photoCreditSchema.parse(p),
            howToUse: p.how_to_use,
            story: p.story,
            isSample: p.is_sample,
            viewed: viewed.has(id),
            orderedQuantity: orderedQuantity.get(id) ?? 0,
          },
        ]
      : [];
  });

  const makerIds = [
    ...new Set([...products.map((p) => p.makerId), ...orders.map((o) => o.maker_id)]),
  ];
  const makers = (
    await Promise.all(
      makerIds.map(async (makerId): Promise<RecapMaker | null> => {
        const [maker, contacts, range] = await Promise.all([
          getMaker(db, makerId, lang, "recap"),
          getPublicContacts(db, makerId, "recap"),
          listApprovedProducts(db, lang, { makerId }),
        ]);
        if (!maker) return null;
        const hasWhatsapp = contacts.some((c) => c.channel === "whatsapp");
        return {
          id: maker.id,
          displayName: maker.display_name,
          photoUrl: maker.photo_url,
          bio: maker.bio,
          categories: [...new Set(range.map((p) => p.category))],
          story: maker.story,
          isSample: maker.is_sample,
          contacts,
          reorderLinks: hasWhatsapp
            ? [{ channel: "whatsapp", path: reorderPath(token, maker.id) }]
            : [],
        };
      }),
    )
  ).filter((m): m is RecapMaker => m !== null);

  return { visitDate: visitDate(session.started_at), language: lang, products, makers };
}
