"use client";

import { Toast } from "@shada/ui";
import { useEffect } from "react";
import { useT } from "@/i18n/use-t";
import { useKiosk, useKioskStore } from "./KioskProvider";

const TOAST_MS = 2200;

/** A short "Added to basket" after each add, at the foot of the screen. */
export function AddedToast() {
  const { store } = useKiosk();
  const toast = useKioskStore((s) => s.toast);
  const basketOpen = useKioskStore((s) => s.basketOpen);
  const onSlip = useKioskStore((s) => s.view.name === "handoff");
  const t = useT();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => store.getState().hideToast(), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, store]);

  // The open basket already shows what was added, and the toast would cover its checkout button;
  // on the slip the visit is over.
  if (!toast || basketOpen || onSlip) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center">
      <Toast key={toast.key}>
        <span aria-hidden="true" className="pe-2 text-bronze">
          ✓
        </span>
        {t("basket.added")}
      </Toast>
    </div>
  );
}
