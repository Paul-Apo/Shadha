"use client";

import { scentPicks, guidePick, welcome } from "@shada/shared";
import { Highlights } from "./Highlights";
import { Button, Chip, Rule, SkeletonClipping } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import {
  SUGGESTIONS,
  SUGGESTION_IDS,
  recommend,
  type CatalogFilters,
  type SuggestionId,
} from "@/lib/catalog-filters";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { VoiceCaptions, VoiceControls } from "@/voice/VoicePanel";
import { AskTheMaker } from "./AskTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductClipping } from "./ProductClipping";
import { ReasonLine } from "./ReasonLine";
import { useCatalog } from "./use-catalog";
import { VisitLayout } from "./VisitLayout";

function Recommendations({ suggestion }: { suggestion: SuggestionId }) {
  const catalog = useCatalog();
  const t = useT();
  const { store } = useKiosk();
  const filters: CatalogFilters = SUGGESTIONS[suggestion];

  if (catalog.status === "loading") {
    return (
      <div className="grid grid-cols-3 gap-8">
        <SkeletonClipping />
        <SkeletonClipping />
        <SkeletonClipping />
      </div>
    );
  }
  if (catalog.status === "error") return <AskTheMaker onRetry={catalog.retry} />;

  const matches = recommend(catalog.items, suggestion);
  const scents = scentPicks(matches);
  const picks = [...scents, ...matches.filter((p) => !scents.includes(p))];
  return (
    <section className="flex flex-col gap-6">
      <h3 className="text-h3 font-bold">{t("recommend.title")}</h3>
      {picks.length === 0 ? (
        <p className="text-lead text-faded-ink">{t("recommend.none")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-8">
          {picks.map((p, i) => (
            <li key={p.id}>
              <ProductClipping
                product={p}
                from={{ name: "conversation", suggestion }}
                tilt={i % 2 ? "right" : "left"}
                layout="row"
                reason={<ReasonLine product={p} occasion={filters.occasion} />}
              />
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => {
          store.getState().setFilters(SUGGESTIONS[suggestion]);
          store.getState().setView({ name: "grid" });
        }}
      >
        {t("recommend.seeAll")}
      </Button>
    </section>
  );
}

/**
 * The camel on its stage and, beside it, the newspaper panel: the caption as a
 * headline and suggested questions.
 */
export function ConversationView({ suggestion }: { suggestion?: SuggestionId }) {
  const { store } = useKiosk();
  const t = useT();

  const guide = useVoiceGuide();
  const language = useKioskStore((s) => s.language);
  const items = useKioskStore((s) => s.catalog[s.language]);
  const online = useKioskStore((s) => s.online);
  const options = items && suggestion ? scentPicks(recommend(items, suggestion)) : [];
  const pitch = options[0] ? guidePick(options[0], language, options[1]) : null;
  const answering = !suggestion && guide?.exchanges.some((turn) => turn.heard || turn.saying);
  const askOffline = (id: SuggestionId) => {
    const s = store.getState();
    if (id === "everything") {
      s.setFilters({});
      s.setView({ name: "grid" });
    } else {
      s.setView({ name: "conversation", suggestion: id });
    }
  };

  return (
    <VisitLayout stage={suggestion ? "narrow" : "wide"}>
      <div className="flex flex-col gap-8">
        {answering ? (
          <VoiceCaptions compact />
        ) : (
          <h2 aria-live="polite" className="text-h2 font-bold">
            {suggestion
              ? (pitch ?? t(`suggestion.${suggestion}`))
              : items?.length
                ? welcome(items, language).reply
                : t("conversation.greeting")}
          </h2>
        )}
        <Rule />
        {pitch && options.length > 0 && (
          <div className="flex flex-wrap gap-4">
            {options.slice(0, 2).map((item) => (
              <Button
                key={item.id}
                variant="secondary"
                onClick={() => {
                  store.getState().setView({
                    name: "product",
                    productId: item.id,
                    from: { name: "conversation", suggestion },
                  });
                  const line = guidePick(item, language);
                  if (line) guide?.announce(line, false);
                }}
              >
                {language === "ar" ? "اكتشف" : "Explore"} {item.name}
              </Button>
            ))}
          </div>
        )}
        {!suggestion && <Highlights />}
        <div className="flex flex-col gap-4">
          {!suggestion && !answering ? (
            <p className="text-lead text-faded-ink">{t("conversation.prompt")}</p>
          ) : null}
          <div className="flex flex-wrap gap-4">
            {SUGGESTION_IDS.map((id) => (
              <Chip
                key={id}
                selected={id === suggestion}
                onClick={() => {
                  askOffline(id);
                  if (!guide || id === "everything") return;
                  const matches = scentPicks(recommend(items ?? [], id));
                  const line = matches[0] && guidePick(matches[0], language, matches[1]);
                  if (line) guide.announce(line, false);
                  else void guide.sendText(t(`suggestion.${id}`));
                }}
              >
                {t(`suggestion.${id}`)}
              </Chip>
            ))}
          </div>
        </div>

        {suggestion && <VoiceCaptions compact />}
        {suggestion && suggestion !== "everything" ? (
          <Recommendations suggestion={suggestion} />
        ) : null}
        {!online && <p className="text-lead">{t("offline.caption")}</p>}
        <VoiceControls />
      </div>
    </VisitLayout>
  );
}
