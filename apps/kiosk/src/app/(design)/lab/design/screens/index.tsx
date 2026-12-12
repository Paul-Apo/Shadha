import type { Lang } from "@shada/ui";
import type { ReactNode } from "react";
import { AttractScreen } from "./AttractScreen";
import { ConversationScreen } from "./ConversationScreen";
import { KioskCanvas } from "./KioskCanvas";
import { ProductScreen } from "./ProductScreen";
import { RecapScreen } from "./RecapScreen";
import { SlipScreen } from "./SlipScreen";

export const SCREENS = ["attract", "conversation", "product", "slip", "recap"] as const;
export type ScreenId = (typeof SCREENS)[number];

export const SCREEN_NAMES: Record<ScreenId, string> = {
  attract: "Kiosk · attract",
  conversation: "Kiosk · conversation",
  product: "Kiosk · product detail",
  slip: "Kiosk · order slip",
  recap: "Phone · recap",
};

export function isPhone(screen: ScreenId) {
  return screen === "recap";
}

export function Screen({ id, lang }: { id: ScreenId; lang: Lang }): ReactNode {
  if (id === "recap") return <RecapScreen lang={lang} />;
  const body = {
    attract: <AttractScreen lang={lang} />,
    conversation: <ConversationScreen lang={lang} />,
    product: <ProductScreen lang={lang} />,
    slip: <SlipScreen lang={lang} />,
  }[id];
  return <KioskCanvas lang={lang}>{body}</KioskCanvas>;
}
