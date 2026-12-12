"use client";

import { Banner } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useKioskStore } from "./KioskProvider";

/** A calm strip across the top while the API can't be reached or orders wait to sync. */
export function OfflineBanner() {
  const online = useKioskStore((s) => s.online);
  const t = useT();
  const pending = useKioskStore((s) => s.pending);
  if (online && !pending) return null;
  return (
    <Banner
      title={online ? t("offline.pending", { count: pending }) : t("offline.banner")}
      className="shrink-0 px-16 py-1"
    >
      {!online && pending > 0 ? t("offline.pending", { count: pending }) : undefined}
    </Banner>
  );
}
