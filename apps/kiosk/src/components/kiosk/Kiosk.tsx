"use client";

import type { View } from "@/lib/store";
import { VoiceMakerView } from "@/voice/MakerView";
import { VoiceGuide } from "@/voice/VoiceGuide";
import { AddedToast } from "./AddedToast";
import { AttractView } from "./AttractView";
import { BasketDrawer } from "./BasketDrawer";
import { ConversationView } from "./ConversationView";
import { DemoReset } from "./DemoReset";
import { GridView } from "./GridView";
import { HandoffSlip } from "./HandoffSlip";
import { KioskFrame } from "./KioskFrame";
import { useKioskStore } from "./KioskProvider";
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
      return <HandoffSlip checkout={view.checkout} />;
  }
}

/** The kiosk screen: attract until someone taps, then the stall, reset after a minute alone. */
export function Kiosk() {
  const view = useKioskStore((s) => s.view);
  useIdleReset();
  const camel = useCamelDirector();

  return (
    <CamelDirectorContext.Provider value={camel}>
      <VoiceGuide express={camel.express}>
        <KioskFrame>
          <OfflineBanner />
          <Screen view={view} />
          <BasketDrawer />
          <AddedToast />
          <DemoReset />
        </KioskFrame>
      </VoiceGuide>
    </CamelDirectorContext.Provider>
  );
}
