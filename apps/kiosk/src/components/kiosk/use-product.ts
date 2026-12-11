"use client";

import type { ProductDetail } from "@shada/shared";
import { useEffect, useState } from "react";
import { useKiosk, useKioskStore } from "./KioskProvider";

export type ProductLoad =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; product: ProductDetail };

/** One product with its approved FAQ and maker, in the current language. */
export function useProduct(productId: string): ProductLoad {
  const { api } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const [attempt, setAttempt] = useState(0);
  const key = `${productId}:${language}:${attempt}`;
  const [result, setResult] = useState<{ key: string; load: ProductLoad } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api.product(productId, language).then((r) => {
      if (cancelled) return;
      setResult({
        key,
        load: r.ok
          ? { status: "ready", product: r.data }
          : { status: "error", retry: () => setAttempt((a) => a + 1) },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [api, productId, language, key]);

  return result?.key === key ? result.load : { status: "loading" };
}
