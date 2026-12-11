import { SaduBorder } from "@/components/ui/SaduBorder";
import { recapT } from "@/i18n/recap";
import type { Locale } from "@/lib/locale";

/** The gazette's nameplate, with the EN/AR switch. */
export function RecapMasthead({ lang, path }: { lang: Locale; path: string }) {
  const other: Locale = lang === "ar" ? "en" : "ar";
  return (
    <header className="bg-aged-paper">
      <SaduBorder height={14} />
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <p className="text-[13px] tracking-[0.18em] text-faded-ink uppercase">
          {recapT(lang, "edition")}
        </p>
        <a
          href={`${path}?lang=${other}`}
          hrefLang={other}
          lang={other}
          aria-label={recapT(lang, "language.label")}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 border-ink px-4 text-[16px] font-bold"
        >
          {recapT(lang, "language.switch")}
        </a>
      </div>
      <p className="border-b-[5px] border-double border-ink px-4 pt-2 pb-3 text-center font-[family-name:var(--font-headline)] text-[26px] leading-tight font-bold [:lang(ar)_&]:font-[family-name:var(--font-masthead-ar)]">
        {recapT(lang, "masthead")}
      </p>
    </header>
  );
}
