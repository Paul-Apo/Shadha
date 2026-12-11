"use client";

import { Chip } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { useKiosk, useKioskStore } from "./KioskProvider";

/** Switches between English and Arabic; the label is always in the other language. */
export function LanguageToggle() {
  const { visit } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const t = useT();
  const other = language === "en" ? "ar" : "en";
  return (
    <Chip
      lang={other}
      aria-label={t("language.toggleLabel")}
      onClick={() => void visit.switchLanguage(other)}
    >
      {t("language.toggle")}
    </Chip>
  );
}
