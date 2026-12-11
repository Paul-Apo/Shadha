import { recapT } from "@/i18n/recap";
import type { Locale } from "@/lib/locale";
import { RecapMasthead } from "./RecapMasthead";

export type RecapNoticeKind = "missing" | "expired" | "error";

/** What a visitor sees when the edition can't be shown. */
export function RecapNotice({ lang, kind }: { lang: Locale; kind: RecapNoticeKind }) {
  return (
    <>
      <RecapMasthead lang={lang} path="" />
      <main className="mx-auto max-w-xl px-5 py-12 text-center">
        <h1 className="text-[28px] leading-tight font-bold">{recapT(lang, `${kind}.title`)}</h1>
        <p className="mt-4 text-faded-ink">{recapT(lang, `${kind}.body`)}</p>
      </main>
    </>
  );
}
