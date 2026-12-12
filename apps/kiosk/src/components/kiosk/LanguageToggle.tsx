"use client";

import { Chip } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { LANGUAGE_LOCK } from "@/lib/language-choice";
import { useKiosk, useKioskStore } from "./KioskProvider";

/** Switches between English and Arabic; the label is always in the other language. */
export function LanguageToggle() {
  const { visit } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const t = useT();
  const other = language === "en" ? "ar" : "en";
  // The operator has locked the language: nothing to switch.
  if (LANGUAGE_LOCK) return null;
  return (
    <Chip toggle={false} onClick={() => void visit.switchLanguage(other)}>
      <span lang={other}>{t("language.toggle")}</span>
      {/* Spoken after the visible label, so the button's name still starts with what's shown. */}
      <span className="sr-only">{t("language.toggleLabel")}</span>
    </Chip>
  );
}
