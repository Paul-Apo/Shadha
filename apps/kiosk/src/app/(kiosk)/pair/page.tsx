import { isPaired } from "@/lib/server/is-paired";
import { serverEnv } from "@/lib/server/env";
import { PairForm } from "./PairForm";
import { OperatorLogin } from "@/components/kiosk/OperatorLogin";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, DEFAULT_LOCALE, isLocale } from "@/lib/locale";

export const metadata = { title: "Shada · Operator" };

export default async function PairPage() {
  const paired = await isPaired();
  const clientId = serverEnv().GOOGLE_CLIENT_ID;
  if (clientId && !paired) {
    const language = (await cookies()).get(LOCALE_COOKIE)?.value;
    return (
      <OperatorLogin clientId={clientId} locale={isLocale(language) ? language : DEFAULT_LOCALE} />
    );
  }
  return <PairForm alreadyPaired={paired} />;
}
