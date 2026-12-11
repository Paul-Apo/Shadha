"use client";

import { useT } from "@/i18n/use-t";
import { useKioskStore } from "./KioskProvider";

/** A slim strip across the top while the API can't be reached. */
export function OfflineBanner() {
  const online = useKioskStore((s) => s.online);
  const t = useT();
  if (online) return null;
  return (
    <div
      role="status"
      className="absolute inset-x-0 top-0 z-40 bg-ink px-12 py-2 text-center text-body text-aged-paper"
    >
      {t("offline.banner")}
    </div>
  );
}
