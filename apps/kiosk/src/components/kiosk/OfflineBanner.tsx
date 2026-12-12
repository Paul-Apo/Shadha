"use client";

import { useT } from "@/i18n/use-t";
import { useKioskStore } from "./KioskProvider";

/** A slim strip across the top while the API can't be reached. */
export function OfflineBanner() {
  const online = useKioskStore((s) => s.online);
  const t = useT();
  const pending = useKioskStore((s) => s.pending);
  if (online && !pending) return null;
  return (
    <div
      role="status"
      className="absolute inset-x-0 top-0 z-40 bg-ink px-12 py-2 text-center text-body text-aged-paper"
    >
      {!online && t("offline.banner")} {pending > 0 && t("offline.pending", { count: pending })}
    </div>
  );
}
