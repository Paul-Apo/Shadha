import { headers } from "next/headers";
import { RecapNotice } from "@/components/recap/RecapNotice";
import { RECAP_LANG_HEADER, recapLangFromHeader } from "@/lib/recap/lang";

export default async function RecapNotFound() {
  const lang = recapLangFromHeader((await headers()).get(RECAP_LANG_HEADER));
  return <RecapNotice lang={lang} kind="missing" />;
}
