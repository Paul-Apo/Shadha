"use client";

import { Button, Divider } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useCamelCue } from "./use-camel-director";

/** The friendly fallback whenever something can't be loaded: the maker is right there. */
export function AskTheMaker({ onRetry }: { onRetry?: () => void }) {
  const t = useT();
  // The camel turns calm and kind while the visitor is sent to the maker.
  useCamelCue("askMaker");
  return (
    <section
      role="alert"
      className="mx-auto flex max-w-120 flex-col items-center gap-5 py-8 text-center animate-rise"
    >
      <h2 className="type-h2 text-ink">{t("error.askMaker.title")}</h2>
      <Divider variant="sadu" className="max-w-60" />
      <p className="type-body text-ink-muted">{t("error.askMaker.body")}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {t("error.retry")}
        </Button>
      ) : null}
    </section>
  );
}
