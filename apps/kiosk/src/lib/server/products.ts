import { productSummarySchema, type Language } from "@shada/shared";
import { serverEnv } from "@/lib/server/env";
export async function publishedProducts(lang: Language) {
  const env = serverEnv();
  const res = await fetch(env.API_URL.replace(/\/+$/, "") + "/products?lang=" + lang, {
    headers: { "x-kiosk-token": env.KIOSK_TOKEN },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Product catalog unavailable");
  return productSummarySchema.array().parse(await res.json());
}
