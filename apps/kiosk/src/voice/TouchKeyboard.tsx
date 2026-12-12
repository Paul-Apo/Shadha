"use client";

import { Button } from "@shada/ui";
import { useKioskStore } from "@/components/kiosk/KioskProvider";
import { useT } from "@/i18n/use-t";

const layouts = {
  en: ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm?"],
  ar: ["١٢٣٤٥٦٧٨٩٠", "ضصثقفغعهخحج", "شسيبلاتنمك", "ظطذدزروةىء؟"],
};

export function TouchKeyboard({
  insert,
  erase,
  close,
}: {
  insert(text: string): void;
  erase(): void;
  close?(): void;
}) {
  const language = useKioskStore((s) => s.language);
  const t = useT();
  return (
    <div role="group" aria-label={t("voice.keyboard")} className="flex flex-col items-center gap-2">
      {layouts[language].map((row) => (
        <div className="flex flex-wrap justify-center gap-2" key={row}>
          {Array.from(row, (key) => (
            <Button
              key={key}
              variant="secondary"
              className="size-10 px-0 normal-case"
              onClick={() => insert(key)}
            >
              {key}
            </Button>
          ))}
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="secondary" className="min-w-60" onClick={() => insert(" ")}>
          {t("voice.space")}
        </Button>
        <Button variant="secondary" onClick={erase}>
          {t("voice.delete")}
        </Button>
        {close ? (
          <Button variant="ghost" onClick={close}>
            {t("basket.close")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
