import { CaptionStrip, ChatBubble, Chip, type Lang } from "@shada/ui";
import { CamelFrame } from "../CamelFrame";
import { COPY } from "../sample-data";
import { KioskTopLine } from "./KioskCanvas";

export function ConversationScreen({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  return (
    <>
      <KioskTopLine souq={copy.souq} sample={copy.sample} />
      <div className="grid h-121 grid-cols-[4fr_12fr] gap-12 px-16 pb-8">
        <CamelFrame label={copy.camel} />
        <div className="flex min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden pb-3">
            {copy.chat.map((turn, index) => (
              <ChatBubble
                key={index}
                from={turn.from === "camel" ? "camel" : "visitor"}
                label={turn.from === "camel" ? copy.shada : copy.you}
              >
                {turn.text}
              </ChatBubble>
            ))}
          </div>
          <CaptionStrip
            state="heard"
            label={copy.heard}
            text={copy.heardText}
            action={<Chip>{copy.notWhatISaid}</Chip>}
          />
        </div>
      </div>
    </>
  );
}
