"use client";

import {
  Button,
  Chip,
  Eyebrow,
  PAIRINGS,
  PALETTE_NAMES,
  type Lang,
  type PairingId,
  type PaletteId,
} from "@shada/ui";
import { useEffect, useState } from "react";
import { SCREEN_NAMES, SCREENS, Screen, isPhone } from "./screens";
import { Gallery } from "./sections/Gallery";
import { Section } from "./sections/Section";
import { Tokens } from "./sections/Tokens";
import { TypeSpecimens } from "./sections/TypeSpecimens";
import { settingsQuery, type LabSettings } from "./settings";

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

function ScreenPreview({ id, settings }: { id: (typeof SCREENS)[number]; settings: LabSettings }) {
  const phone = isPhone(id);
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="type-body-strong text-ink">{SCREEN_NAMES[id]}</span>
        <a
          className="type-label text-bronze-ink underline decoration-gold underline-offset-4"
          href={settingsQuery(settings, id)}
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
          <Screen id={id} lang={settings.lang} />
        </div>
      </div>
    </figure>
  );
}

/** The review page for the design system, with switches for the type pairing, palette and language. */
export function DesignLab({ initial }: { initial: LabSettings }) {
  const [settings, setSettings] = useState(initial);
  const [replay, setReplay] = useState(0);
  const update = (change: Partial<LabSettings>) =>
    setSettings((current) => ({ ...current, ...change }));

  useEffect(() => {
    window.history.replaceState(null, "", settingsQuery(settings));
  }, [settings]);

  return (
    <div
      data-palette={settings.palette}
      data-pairing={settings.pairing}
      data-preset="desktop"
      data-testid="design-lab"
      className="min-h-screen bg-canvas text-ink"
    >
      <header className="layer-sticky sticky top-0 flex flex-wrap items-center justify-between gap-4 bg-canvas/95 px-8 py-3 hairline-b border-line">
        <div className="flex flex-col">
          <Eyebrow>Shada · design system v2</Eyebrow>
          <p className="type-h3 text-ink">The majlis advisor: review</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Switch
            label="Type"
            value={settings.pairing}
            options={(Object.keys(PAIRINGS) as PairingId[]).map((id) => ({
              id,
              name: PAIRINGS[id].name,
            }))}
            onChange={(pairing) => update({ pairing })}
          />
          <Switch
            label="Palette"
            value={settings.palette}
            options={(Object.keys(PALETTE_NAMES) as PaletteId[]).map((id) => ({
              id,
              name: PALETTE_NAMES[id],
            }))}
            onChange={(palette) => update({ palette })}
          />
          <Switch
            label="Language"
            value={settings.lang}
            options={[
              { id: "en" as Lang, name: "English" },
              { id: "ar" as Lang, name: "العربية" },
            ]}
            onChange={(lang) => update({ lang })}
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
              <ScreenPreview key={id} id={id} settings={settings} />
            ))}
          </div>
        </Section>
        <Section
          id="type"
          eyebrow="2 · Type"
          title={PAIRINGS[settings.pairing].name}
          note="Every text style is a named token. Specimens are at their real size in each preset."
        >
          <TypeSpecimens pairing={settings.pairing} />
        </Section>
        <Section
          id="components"
          eyebrow="3 · Components"
          title="The pieces"
          note="Right-to-left aware throughout: switch the language to see every component mirror."
        >
          <Gallery lang={settings.lang} />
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
