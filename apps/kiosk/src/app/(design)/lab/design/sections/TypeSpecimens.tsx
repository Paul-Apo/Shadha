import {
  PAIRINGS,
  PRESETS,
  STYLE_SPECS,
  TYPE_SCALE,
  TYPE_STYLES,
  cx,
  type PairingId,
  type Preset,
  type TypeStyle,
} from "@shada/ui";

const SAMPLES: Record<TypeStyle, { en: string; ar: string }> = {
  display: { en: "Al Dhafra", ar: "الظفرة" },
  h1: { en: "The maker's majlis", ar: "مجلس الصانعة" },
  h2: { en: "House bakhoor", ar: "بخور البيت" },
  h3: { en: "Rose and oud perfume oil", ar: "دهن عطر الورد والعود" },
  body: {
    en: "A soft blend of oud chips and rose, made in small batches.",
    ar: "خلطة ناعمة من رقائق العود والورد، تُصنع بكميات صغيرة.",
  },
  "body-strong": {
    en: "Please pay the maker at the counter.",
    ar: "يُرجى الدفع للصانعة عند الطاولة.",
  },
  caption: { en: "Al Dhafra · Perfume and bakhoor", ar: "الظفرة · عطور وبخور" },
  label: { en: "Perfume oil", ar: "دهن عطر" },
  price: { en: "1,240", ar: "1,240" },
};

// Written out in full so Tailwind sees every class.
const TYPE_CLASS: Record<TypeStyle, string> = {
  display: "type-display",
  h1: "type-h1",
  h2: "type-h2",
  h3: "type-h3",
  body: "type-body",
  "body-strong": "type-body-strong",
  caption: "type-caption",
  label: "type-label",
  price: "type-price",
};

const PRESET_NOTES: Record<Preset, string> = {
  kiosk: "Kiosk · read from 2–3 m · nothing under 28 px",
  phone: "Phone · the recap at 390 px",
  desktop: "Desktop · the maker admin",
};

export function TypeSpecimens({ pairing }: { pairing: PairingId }) {
  const fonts = PAIRINGS[pairing];
  return (
    <div className="flex flex-col gap-16">
      <div className="grid grid-cols-4 gap-6">
        {(
          [
            ["Latin display", fonts.latinDisplay.family, "en", "display"],
            ["Latin text", fonts.latinText.family, "en", "text"],
            ["Arabic display", fonts.arabicDisplay.family, "ar", "display"],
            ["Arabic text", fonts.arabicText.family, "ar", "text"],
          ] as const
        ).map(([role, family, lang, kind]) => (
          <div key={role} className="flex flex-col gap-1 hairline-t border-gold pt-3">
            <span className="type-label text-ink-muted">{role}</span>
            <span
              lang={lang}
              dir={lang === "ar" ? "rtl" : "ltr"}
              className={cx(kind === "display" ? "type-h1" : "type-h3", "text-ink")}
            >
              {lang === "ar" ? "أبجد هوز" : "Aa Bb Gg"}
            </span>
            <span className="type-body-strong text-ink">{family}</span>
          </div>
        ))}
      </div>
      <p className="type-body text-ink-muted">
        {fonts.summary} Arabic is set at ×{fonts.arabicDisplayScale} (display) and ×
        {fonts.arabicTextScale} (text) of the Latin size, with +{fonts.arabicDisplayLeading} and +
        {fonts.arabicTextLeading} line height, and never letter-spaced.
      </p>
      {PRESETS.map((preset) => (
        <div key={preset} data-preset={preset} className="flex flex-col gap-4">
          <p className="type-h3 text-bronze-ink" data-preset="desktop">
            {PRESET_NOTES[preset]}
          </p>
          {TYPE_STYLES.map((style) => {
            const [size, leading] = TYPE_SCALE[preset][style];
            const spec = STYLE_SPECS[style];
            const scale =
              spec.role === "display" ? fonts.arabicDisplayScale : fonts.arabicTextScale;
            return (
              <div
                key={style}
                className="grid grid-cols-[1fr_4fr_4fr] items-baseline gap-6 hairline-b border-line py-2"
              >
                <div data-preset="desktop" className="flex flex-col">
                  <span className="type-body-strong text-ink">type-{style}</span>
                  <span className="type-caption text-ink-muted">
                    {size}/{leading} · AR {Math.round(size * scale)} px
                  </span>
                </div>
                <p lang="en" dir="ltr" className={cx(TYPE_CLASS[style], "text-ink")}>
                  {SAMPLES[style].en}
                </p>
                <p lang="ar" dir="rtl" className={cx(TYPE_CLASS[style], "text-ink")}>
                  {SAMPLES[style].ar}
                </p>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
