"use client";

import { AttractView } from "./AttractView";
import { BrowseView } from "./BrowseView";
import { KioskFrame } from "./KioskFrame";
import { useKioskStore } from "./KioskProvider";
import { OfflineBanner } from "./OfflineBanner";
import { useIdleReset } from "./use-idle-reset";

/** The kiosk screen: attract until someone taps, then the stall, reset after a minute alone. */
export function Kiosk() {
  const view = useKioskStore((s) => s.view.name);
  useIdleReset();

  return (
    <KioskFrame>
      <OfflineBanner />
      {view === "attract" ? <AttractView /> : <BrowseView />}
    </KioskFrame>
  );
}
