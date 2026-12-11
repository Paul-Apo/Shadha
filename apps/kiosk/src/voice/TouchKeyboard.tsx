"use client";

import { useKioskStore } from "@/components/kiosk/KioskProvider";
import { Button } from "@/components/ui";
import { useT } from "@/i18n/use-t";

const layouts = {
  en: ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm?"],
  ar: ["١٢٣٤٥٦٧٨٩٠", "ضصثقفغعهخحج", "شسيبلاتنمك", "ظطذدزروةىء؟"],
};

export function TouchKeyboard({ insert, erase }: { insert(text: string): void; erase(): void }) {
  const language = useKioskStore((s) => s.language);
  const t = useT();
  return (
    <div role="group" aria-label={t("voice.keyboard")} className="flex flex-col items-center gap-2">
      {layouts[language].map((row) => (
        <div className="flex flex-wrap justify-center gap-2" key={row}>
          {Array.from(row, (key) => (
            <Button
              key={key}
              type="button"
              variant="secondary"
              className="size-touch px-0"
              onClick={() => insert(key)}
            >
              {key}
            </Button>
          ))}
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="min-w-48" onClick={() => insert(" ")}>
          {t("voice.space")}
        </Button>
        <Button type="button" variant="secondary" onClick={erase}>
          {t("voice.delete")}
        </Button>
      </div>
    </div>
  );
}
