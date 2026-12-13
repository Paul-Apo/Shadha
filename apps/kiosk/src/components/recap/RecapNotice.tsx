import { recapT } from "@/i18n/recap";
import type { Locale } from "@/lib/locale";
import { RecapMasthead } from "./RecapMasthead";

export type RecapNoticeKind = "missing" | "expired" | "error";

/** What a visitor sees when the edition can't be shown. */
export function RecapNotice({ lang, kind }: { lang: Locale; kind: RecapNoticeKind }) {
  return (
    <>
      <RecapMasthead lang={lang} path="" />
      <main className="mx-auto max-w-[600px] px-5 py-12 text-center">
        <h1 className="type-h1">{recapT(lang, `${kind}.title`)}</h1>
        <p className="mt-4 text-ink-muted">{recapT(lang, `${kind}.body`)}</p>
      </main>
    </>
  );
}
