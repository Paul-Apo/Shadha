import { openDB, type DBSchema } from "idb";
import { snapshotSchema, syncOrderSchema, type Snapshot, type Language } from "@shada/shared";
import { z } from "zod";

export type Pending = z.infer<typeof syncOrderSchema>;
interface LocalDb extends DBSchema {
  catalog: { key: Language; value: Snapshot };
  queue: { key: number; value: Pending };
}
let connection: ReturnType<typeof openDB<LocalDb>> | undefined;
export function database() {
  return (connection ??= openDB<LocalDb>("shada-offline", 1, {
    upgrade(db) {
      db.createObjectStore("catalog");
      db.createObjectStore("queue", { autoIncrement: true });
    },
  }));
}

export async function snapshot(lang: Language) {
  return snapshotSchema.parse(await (await database()).get("catalog", lang));
}

export async function cachedRead(path: string): Promise<unknown> {
  const { pathname, searchParams } = new URL(path, "https://kiosk.invalid");
  const data = await snapshot(searchParams.get("lang") === "ar" ? "ar" : "en");
  if (pathname === "/products" && searchParams.size === 1) return data.products;
  if (pathname === "/catalog/index") return data.index;
  if (pathname.startsWith("/products/"))
    return data.details.find((p) => pathname === "/products/" + p.id);
  if (pathname.startsWith("/makers/"))
    return data.makers.find((m) => pathname === "/makers/" + m.id);
}
