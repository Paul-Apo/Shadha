import { Button, Chip, Divider, type Lang } from "@shada/ui";
import { CamelFrame } from "../CamelFrame";
import { COPY } from "../sample-data";
import { KioskTopLine } from "./KioskCanvas";

export function AttractScreen({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const other = lang === "en" ? "ar" : "en";
  return (
    <>
      <KioskTopLine souq={copy.souq} sample={copy.sample} />
      <div className="grid h-106 grid-cols-[7fr_9fr] gap-16 px-16">
        <CamelFrame label={copy.camel} />
        <div className="flex flex-col justify-center gap-6 pb-8">
          <h1 className="type-display text-ink animate-rise">{copy.welcome}</h1>
          <p className="max-w-160 type-h3 text-ink-muted animate-rise">{copy.welcomeLead}</p>
          <Divider variant="sadu" draw className="max-w-160" />
          <div className="flex items-center gap-4">
            <Button>{copy.start}</Button>
            <Button variant="secondary">
              <span lang={other}>{copy.otherLanguage}</span>
            </Button>
          </div>
          <div className="flex flex-col gap-2 pt-4">
            <span className="type-label text-ink-muted">{copy.askAbout}</span>
            <div className="flex flex-wrap gap-2">
              {copy.suggestions.map((text) => (
                <Chip key={text}>{text}</Chip>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0">
        <Divider variant="mashrabiya" />
      </div>
    </>
  );
}
