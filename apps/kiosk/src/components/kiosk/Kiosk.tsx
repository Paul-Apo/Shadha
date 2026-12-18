"use client";

import { VisitMusic } from "./VisitMusic";

import { OperatorPanel, VoicePreset } from "@/operator/OperatorPanel";
import { CameraNote, Presence } from "@/presence/Presence";
import { useEffect, useState } from "react";
import { startOffline } from "@/offline/runtime";
import type { View } from "@/lib/store";
import { VoiceMakerView } from "@/voice/MakerView";
import { VoiceGuide } from "@/voice/VoiceGuide";
import { AddedToast } from "./AddedToast";
import { AttractView } from "./AttractView";
import { BasketDrawer } from "./BasketDrawer";
import { ConversationView } from "./ConversationView";
import { DemoReset } from "./DemoReset";
import { GridView } from "./GridView";
import { Keepsake } from "./Keepsake";
import { HandoffSlip } from "./HandoffSlip";
import { KioskFrame } from "./KioskFrame";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { OfflineBanner } from "./OfflineBanner";
import { ProductView } from "./ProductView";
import { CamelDirectorContext, useCamelDirector } from "./use-camel-director";
import { useIdleReset } from "./use-idle-reset";

function Screen({ view }: { view: View }) {
  switch (view.name) {
    case "attract":
      return <AttractView />;
    case "conversation":
      return <ConversationView suggestion={view.suggestion} />;
    case "grid":
      return <GridView />;
    case "product":
      return <ProductView key={view.productId} productId={view.productId} from={view.from} />;
    case "voice-maker":
      return <VoiceMakerView maker={view.maker} />;
    case "handoff":
      return <HandoffSlip checkout={view.checkout} returnCode={view.returnCode} />;
    case "keepsake":
      return <Keepsake url={view.url} />;
  }
}

/** The kiosk screen: attract until someone taps, then the stall, reset after a minute alone. */
export function Kiosk() {
  const view = useKioskStore((s) => s.view);
  useIdleReset();
  const camel = useCamelDirector();

  const { store } = useKiosk();
  const [panel, setPanel] = useState(false);
  const enabled = useKioskStore((s) => s.voiceEnabled);
  const online = useKioskStore((s) => s.online);
  useEffect(() => {
    if (typeof indexedDB !== "undefined") return startOffline(store);
  }, [store]);
  const frame = (
    <VisitMusic>
      <Presence>
        <KioskFrame>
          <OfflineBanner />
          <Screen view={view} />
          <BasketDrawer />
          <AddedToast />
          <DemoReset />
          <CameraNote />
        </KioskFrame>
      </Presence>
    </VisitMusic>
  );
  return (
    <CamelDirectorContext.Provider value={camel}>
      {online && enabled && !panel ? (
        <VoiceGuide express={camel.express}>
          <VoicePreset />
          {frame}
        </VoiceGuide>
      ) : (
        frame
      )}
      <OperatorPanel open={panel} setOpen={setPanel} />
    </CamelDirectorContext.Provider>
  );
}
