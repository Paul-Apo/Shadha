import { Divider } from "@shada/ui";
import { recapT } from "@/i18n/recap";
import type { Locale } from "@/lib/locale";

/** The gazette's nameplate, with the EN/AR switch. */
export function RecapMasthead({ lang, path }: { lang: Locale; path: string }) {
  const other: Locale = lang === "ar" ? "en" : "ar";
  return (
    <header className="bg-surface">
      <Divider variant="sadu" />
      <div className="flex items-center justify-between gap-1 px-2 pt-3">
        <p className="type-caption text-ink-muted uppercase">{recapT(lang, "edition")}</p>
        <a
          href={`${path}?lang=${other}`}
          hrefLang={other}
          lang={other}
          aria-label={recapT(lang, "language.label")}
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded-full border border-line px-2 type-caption"
        >
          {recapT(lang, "language.switch")}
        </a>
      </div>
      <p className="type-h2 text-center pb-2">{recapT(lang, "masthead")}</p>
    </header>
  );
}
