import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { RecapFrontPage } from "@/components/recap/RecapFrontPage";
import { RecapNotice } from "@/components/recap/RecapNotice";
import { recapT } from "@/i18n/recap";
import { RECAP_LANG_HEADER, recapLangFromHeader } from "@/lib/recap/lang";
import { publicApiUrl } from "@/lib/server/env";
import { loadRecap } from "@/lib/server/recap";

export const dynamic = "force-dynamic";

async function language() {
  return recapLangFromHeader((await headers()).get(RECAP_LANG_HEADER));
}

/** Share metadata says what the page is, never who visited or what they bought. */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await language();
  const title = `${recapT(lang, "title")} · Shada`;
  return {
    title,
    description: recapT(lang, "standfirst"),
    openGraph: { title, description: recapT(lang, "standfirst"), type: "article" },
  };
}

export default async function RecapPage({ params }: { params: Promise<{ token: string }> }) {
  const [{ token }, lang] = await Promise.all([params, language()]);
  const result = await loadRecap(token, lang);
  if (result.kind === "missing") notFound();
  if (result.kind !== "ok") return <RecapNotice lang={lang} kind={result.kind} />;
  return (
    <RecapFrontPage
      recap={result.recap}
      lang={lang}
      reorderBase={publicApiUrl()}
      path={`/r/${token}`}
    />
  );
}
