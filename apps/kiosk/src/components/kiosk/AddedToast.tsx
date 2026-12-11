"use client";

import { useEffect } from "react";
import { useT } from "@/i18n/use-t";
import { useKiosk, useKioskStore } from "./KioskProvider";

const TOAST_MS = 2200;

/** A short palm-green "Added to basket" after each add. */
export function AddedToast() {
  const { store } = useKiosk();
  const toast = useKioskStore((s) => s.toast);
  const basketOpen = useKioskStore((s) => s.basketOpen);
  const t = useT();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => store.getState().hideToast(), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, store]);

  // The open basket already shows what was added, and the toast would cover its checkout button.
  if (!toast || basketOpen) return null;
  return (
    <div
      key={toast.key}
      role="status"
      className="pointer-events-none absolute bottom-12 left-1/2 z-40 -translate-x-1/2 animate-rise rounded-full bg-palm-green px-10 py-4 text-lead font-bold text-aged-paper shadow-xl"
    >
      ✓ {t("basket.added")}
    </div>
  );
}
