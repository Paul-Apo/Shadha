"use client";

import { cx } from "@/components/ui/cx";
import { useT } from "@/i18n/use-t";
import { DuneBackdrop } from "./DuneBackdrop";

/**
 * The camel's corner of the screen: wide (~45%) while the camel is the focus,
 * narrow while the visitor browses. It sits at the inline start, so it moves to
 * the right in Arabic.
 */
export function CamelStage({ size }: { size: "wide" | "narrow" }) {
  const t = useT();
  return (
    <section
      aria-label={t("camel.placeholder")}
      className={cx(
        "relative shrink-0 overflow-hidden border-e-[5px] border-double border-ink transition-[width] duration-500",
        size === "wide" ? "w-[45%]" : "w-[24%]",
      )}
    >
      <DuneBackdrop />
      {/* Placeholder for the <Camel/> component from packages/camel. */}
      <div
        data-slot="camel"
        className="absolute inset-x-[12%] top-[38%] bottom-[14%] flex items-center justify-center rounded-[40%_40%_8px_8px] border-4 border-dashed border-ink/40 bg-aged-paper/40 p-6 text-center"
      >
        <span className="text-body text-faded-ink">{t("camel.placeholder")}</span>
      </div>
    </section>
  );
}
