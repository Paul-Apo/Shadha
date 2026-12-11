"use client";

import { Button, Clipping } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { useCamelCue } from "./use-camel-director";

/** The friendly fallback whenever something can't be loaded: the maker is right there. */
export function AskTheMaker({ onRetry }: { onRetry?: () => void }) {
  const t = useT();
  // The camel turns calm and kind while the visitor is sent to the maker.
  useCamelCue("askMaker");
  return (
    <Clipping
      role="alert"
      className="mx-auto flex max-w-[960px] flex-col items-center gap-6 text-center"
    >
      <h2 className="text-h2 font-bold">{t("error.askMaker.title")}</h2>
      <p className="text-lead text-faded-ink">{t("error.askMaker.body")}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {t("error.retry")}
        </Button>
      ) : null}
    </Clipping>
  );
}
