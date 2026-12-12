"use client";

import { Button, Chip, Eyebrow, TYPEFACES, type Lang } from "@shada/ui";
import { useEffect, useState } from "react";
import { SCREEN_NAMES, SCREENS, Screen, isPhone } from "./screens";
import { Gallery } from "./sections/Gallery";
import { Section } from "./sections/Section";
import { Tokens } from "./sections/Tokens";
import { TypeSpecimens } from "./sections/TypeSpecimens";
import { settingsQuery } from "./settings";

function Switch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; name: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <span className="type-label text-ink-muted">{label}</span>
      {options.map((option) => (
        <Chip
          key={option.id}
          size="compact"
          selected={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.name}
        </Chip>
      ))}
    </div>
  );
}

function ScreenPreview({ id, lang }: { id: (typeof SCREENS)[number]; lang: Lang }) {
  const phone = isPhone(id);
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="type-body-strong text-ink">{SCREEN_NAMES[id]}</span>
        <a
          className="type-label text-bronze-ink underline decoration-gold underline-offset-4"
          href={settingsQuery(lang, id)}
          target="_blank"
          rel="noreferrer"
        >
          Full size
        </a>
      </figcaption>
      <div
        className={
          phone
            ? "h-105.5 w-48.75 overflow-y-auto hairline border-line"
            : "w-fit hairline border-line"
        }
      >
        <div style={phone ? undefined : { zoom: 0.36 }}>
          <Screen id={id} lang={lang} />
        </div>
      </div>
    </figure>
  );
}

/** The review page for the design system, with a language switch. */
export function DesignLab({ initialLang }: { initialLang: Lang }) {
  const [lang, setLang] = useState(initialLang);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    window.history.replaceState(null, "", settingsQuery(lang));
  }, [lang]);

  return (
    <div data-preset="desktop" data-testid="design-lab" className="min-h-screen bg-canvas text-ink">
      <header className="layer-sticky sticky top-0 flex flex-wrap items-center justify-between gap-4 bg-canvas/95 px-8 py-3 hairline-b border-line">
        <div className="flex flex-col">
          <Eyebrow>Shada · design system v2</Eyebrow>
          <p className="type-h3 text-ink">The majlis advisor: review</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Switch
            label="Language"
            value={lang}
            options={[
              { id: "en" as Lang, name: "English" },
              { id: "ar" as Lang, name: "العربية" },
            ]}
            onChange={setLang}
          />
          <Button size="compact" variant="ghost" onClick={() => setReplay((count) => count + 1)}>
            Replay motion
          </Button>
        </div>
      </header>
      <main key={replay} className="flex flex-col gap-24 px-8 py-12">
        <Section
          id="screens"
          eyebrow="1 · Mock screens"
          title="Five screens, built only from the components"
          note="SAMPLE data. The camel is a placeholder frame. Open any screen at full size to judge it as a visitor would."
        >
          <div className="flex flex-wrap items-start gap-8">
            {SCREENS.map((id) => (
              <ScreenPreview key={id} id={id} lang={lang} />
            ))}
          </div>
        </Section>
        <Section
          id="type"
          eyebrow="2 · Type"
          title={TYPEFACES.name}
          note="Every text style is a named token. Specimens are at their real size in each preset."
        >
          <TypeSpecimens />
        </Section>
        <Section
          id="components"
          eyebrow="3 · Components"
          title="The pieces"
          note="Right-to-left aware throughout: switch the language to see every component mirror."
        >
          <Gallery lang={lang} />
        </Section>
        <Section
          id="tokens"
          eyebrow="4 · Tokens"
          title="Colour, contrast, space and motion"
          note="Gold is for hairlines and ornaments only. Bronze marks what can be touched. Every text pair meets WCAG AA."
        >
          <Tokens />
        </Section>
      </main>
    </div>
  );
}
