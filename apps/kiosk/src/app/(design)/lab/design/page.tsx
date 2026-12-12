import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canOpenLab } from "@/lib/server/lab-access";
import { DesignLab } from "./DesignLab";
import { Screen } from "./screens";
import { readSettings } from "./settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Design system v2",
  robots: { index: false, follow: false },
};

/**
 * The design system review page: tokens, type, components and five SAMPLE mock screens.
 * `?screen=attract&lang=ar&pairing=b&palette=dune` shows one screen alone at full size.
 */
export default async function DesignLabPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await canOpenLab())) notFound();
  const settings = readSettings(await searchParams);
  if (settings.screen) {
    return (
      <main
        data-palette={settings.palette}
        data-pairing={settings.pairing}
        data-testid="design-screen"
      >
        <Screen id={settings.screen} lang={settings.lang} />
      </main>
    );
  }
  return <DesignLab initial={settings} />;
}
