"use client";

import { useState } from "react";
import { Button } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useKiosk } from "./KioskProvider";
import { TopLine } from "./KioskHeader";
import { RecapQr } from "./RecapQr";
import { CamelStage } from "./CamelStage";

export function CounterReturn({ cancel }: { cancel: () => void }) {
  const t = useT();
  const { visit } = useKiosk();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  return (
    <form
      className="flex max-w-95 flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6 && !visit.confirmCollection(code)) {
          setCode("");
          setError(true);
        }
      }}
    >
      <h1 className="type-h2">{t("counter.question")}</h1>
      <label className="type-caption">
        {t("counter.code")}
        <input
          className="block w-full border-b border-gold bg-surface text-center type-h2"
          dir="ltr"
          autoComplete="off"
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, ""));
            setError(false);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="type-caption">
          {t("counter.invalid")}
        </p>
      )}
      <div className="grid grid-cols-3 gap-1" dir="ltr">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((n) => (
          <Button
            key={n}
            size="compact"
            type="button"
            variant="secondary"
            onClick={() => {
              setError(false);
              setCode((c) => (c + n).slice(0, 6));
            }}
          >
            {n}
          </Button>
        ))}
        <Button
          size="compact"
          type="button"
          variant="secondary"
          className="col-span-2"
          onClick={() => setCode((c) => c.slice(0, -1))}
        >
          {t("counter.erase")}
        </Button>
      </div>
      <Button type="submit" disabled={code.length !== 6}>
        {t("counter.confirm")}
      </Button>
      <Button type="button" variant="secondary" onClick={cancel}>
        {t("basket.close")}
      </Button>
    </form>
  );
}

export function Keepsake({ url }: { url: string }) {
  const { visit } = useKiosk();
  const t = useT();
  return (
    <div className="flex size-full flex-col">
      <TopLine />
      <main className="flex min-h-0 flex-1 justify-center gap-12 px-12 pb-6">
        <CamelStage size="medium" />
        <div className="flex max-w-120 flex-col items-center justify-center-safe gap-4 overflow-y-auto text-center">
          <h1 className="type-h1">{t("counter.thanks")}</h1>
          <RecapQr url={url} size={320} />
          <Button className="w-full" onClick={() => visit.end()}>
            {t("handoff.done")}
          </Button>
        </div>
      </main>
    </div>
  );
}
