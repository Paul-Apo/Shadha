"use client";

import { scentPicks, guidePick, occasionPick, welcome, type ProductSummary } from "@shada/shared";
import { Button, ChatBubble, Chip, Skeleton } from "@shada/ui";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/use-t";
import {
  SUGGESTIONS,
  SUGGESTION_IDS,
  recommend,
  type CatalogFilters,
  type SuggestionId,
} from "@/lib/catalog-filters";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { LiveCaption, VoiceControls } from "@/voice/VoicePanel";
import { AskTheMaker } from "./AskTheMaker";
import { Highlights } from "./Highlights";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductTile } from "./ProductTile";
import { reasonLine } from "./ReasonLine";
import { useCatalog } from "./use-catalog";
import { CamelStage } from "./CamelStage";
import { KioskHeader } from "./KioskHeader";

function Recommendations({ suggestion }: { suggestion: SuggestionId }) {
  const catalog = useCatalog();
  const t = useT();
  const language = useKioskStore((s) => s.language);
  const { store } = useKiosk();
  const filters: CatalogFilters = SUGGESTIONS[suggestion];

  if (catalog.status === "loading") {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton shape="card" />
        <Skeleton shape="card" />
      </div>
    );
  }
  if (catalog.status === "error") return <AskTheMaker onRetry={catalog.retry} />;

  const matches = recommend(catalog.items, suggestion);
  const scents = scentPicks(matches);
  // Two at a time keeps the side calm; "See all" opens the rest.
  const picks = [...scents, ...matches.filter((p) => !scents.includes(p))].slice(0, 2);
  return (
    <section className="flex flex-col gap-5">
      <h3 className="type-label text-bronze-ink">{t("recommend.title")}</h3>
      {picks.length === 0 ? (
        <p className="type-body text-ink-muted">{t("recommend.none")}</p>
      ) : (
        <ul className="flex flex-col gap-6">
          {picks.map((p) => (
            <li key={p.id}>
              <ProductTile
                product={p}
                layout="row"
                from={{ name: "conversation", suggestion }}
                note={reasonLine(t, language, p, filters.occasion)}
              />
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="ghost"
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

/** The model sometimes marks names in **bold**; the screen shows plain text. */
function plain(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1");
}

type Line = { id: string; from: "camel" | "visitor"; text: string; lead?: boolean };

/**
 * The conversation so far, newest at the bottom. The camel's opening line (its welcome, or its
 * pitch for the question the visitor tapped) is the page's heading; every turn after it is the
 * same size, for the camel and the visitor alike.
 */
function Transcript({ lines, thinking }: { lines: Line[]; thinking: boolean }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const count = lines.length;
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count, thinking]);
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain mask-t-from-85%">
      <div aria-live="polite" className="flex min-h-full flex-col justify-end gap-3 pb-2">
        {lines.map((line) => (
          <ChatBubble
            key={line.id}
            size="compact"
            from={line.from}
            label={line.from === "camel" ? t("voice.shada") : t("voice.you")}
          >
            {line.lead ? (
              <h2>
                <bdi>{line.text}</bdi>
              </h2>
            ) : (
              <bdi>{line.text}</bdi>
            )}
          </ChatBubble>
        ))}
        {thinking ? (
          <ChatBubble size="compact" from="camel" label={t("voice.shada")} pending />
        ) : null}
      </div>
    </div>
  );
}

/**
 * The camel on its stage, the conversation beside it, and the pieces it is talking about
 * beside that, with the questions a visitor can tap.
 */
export function ConversationView({ suggestion }: { suggestion?: SuggestionId }) {
  const { store } = useKiosk();
  const t = useT();
  const welcomeIndex = useKioskStore((s) => s.welcomeIndex);
  const guide = useVoiceGuide();
  const language = useKioskStore((s) => s.language);
  const items = useKioskStore((s) => s.catalog[s.language]);
  const online = useKioskStore((s) => s.online);
  const [chatOpen, setChatOpen] = useState(false);
  const options: ProductSummary[] =
    items && suggestion ? scentPicks(recommend(items, suggestion)) : [];
  const responseFor = (id: SuggestionId, first?: ProductSummary) => {
    if (!first) return null;
    if (id === "gift" || id === "home") return occasionPick(first, language, id);
    return guidePick(first, language);
  };
  const pitch = suggestion ? responseFor(suggestion, options[0]) : null;
  const askOffline = (id: SuggestionId) => {
    const s = store.getState();
    if (id === "everything") {
      s.setFilters({});
      s.setView({ name: "grid" });
    } else {
      s.setView({ name: "conversation", suggestion: id });
    }
  };

  const lead = suggestion
    ? (pitch ?? t(`suggestion.${suggestion}`))
    : welcome(language, welcomeIndex);
  const lines: Line[] = [];
  if (suggestion) lines.push({ id: "asked", from: "visitor", text: t(`suggestion.${suggestion}`) });
  lines.push({ id: "lead", from: "camel", text: lead, lead: true });
  const said = new Set(lines.map((line) => line.text));
  for (const turn of guide?.exchanges ?? []) {
    if (turn.heard) {
      lines.push({
        id: `${turn.id}-heard`,
        from: "visitor",
        text: turn.heard === "…" ? t("voice.unclear") : turn.heard,
      });
    }
    // The camel's spoken lines that repeat what is already on screen aren't shown twice.
    if (turn.saying && (turn.heard || !said.has(turn.saying))) {
      lines.push({ id: `${turn.id}-saying`, from: "camel", text: plain(turn.saying) });
    }
  }
  if (!online) lines.push({ id: "offline", from: "camel", text: t("offline.caption") });

  return (
    <div className="flex size-full flex-col">
      <KioskHeader />
      {/* The camel in the middle, the questions to tap on one side, its picks on the other. The
          conversation itself stays tucked away until the visitor opens it. */}
      <div className="relative grid min-h-0 flex-1 grid-cols-[6fr_11fr_8fr] gap-10 px-12 pb-4">
        <div className="flex min-h-0 flex-col justify-center-safe gap-6 pt-2">
          <Chip
            className="self-start"
            selected={chatOpen}
            aria-expanded={chatOpen}
            aria-controls="chat-panel"
            aria-pressed={undefined}
            onClick={() => setChatOpen(!chatOpen)}
          >
            {t("conversation.chat")}
          </Chip>
          {pitch && options.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {options.slice(0, 2).map((item) => (
                <Chip
                  key={item.id}
                  size="compact"
                  className="min-h-6"
                  onClick={() => {
                    store.getState().setView({
                      name: "product",
                      productId: item.id,
                      from: { name: "conversation", suggestion },
                    });
                    const line = guidePick(item, language);
                    if (line) guide?.announce(line, false, item.id);
                  }}
                >
                  {t("conversation.explore", { name: item.name })}
                </Chip>
              ))}
            </div>
          ) : null}
          {/* Questions to tap. */}
          <div className="flex flex-wrap gap-2">
            {SUGGESTION_IDS.map((id) => (
              <Chip
                key={id}
                size="compact"
                className="min-h-6"
                selected={id === suggestion}
                onClick={() => {
                  askOffline(id);
                  if (!guide || id === "everything") return;
                  const matches = scentPicks(recommend(items ?? [], id));
                  const line = responseFor(id, matches[0]);
                  if (line) guide.announce(line, false, matches[0]?.id);
                  else void guide.sendText(t(`suggestion.${id}`));
                }}
              >
                {t(`suggestion.${id}`)}
              </Chip>
            ))}
          </div>
          {guide?.exchanges.at(-1)?.outputId === "offer" && !chatOpen && (
            <p role="status" className="type-body-strong">
              {guide.exchanges.at(-1)?.saying}
            </p>
          )}
          <LiveCaption />
        </div>

        <CamelStage size="full" />

        <aside className="flex min-h-0 flex-col justify-center-safe gap-8 overflow-y-auto overscroll-contain pt-2 pb-4">
          {suggestion && suggestion !== "everything" ? (
            <Recommendations suggestion={suggestion} />
          ) : (
            <Highlights />
          )}
        </aside>

        {chatOpen ? (
          <aside
            id="chat-panel"
            aria-label={t("conversation.chat")}
            className="layer-overlay absolute inset-y-0 start-0 flex w-[30%] animate-rise flex-col gap-4 border-e border-gold/40 bg-canvas px-12 pt-2 pb-4 shadow-lift"
          >
            <div className="flex items-center justify-between">
              <p className="type-label text-bronze-ink">{t("conversation.chat")}</p>
              <Button variant="ghost" onClick={() => setChatOpen(false)}>
                {t("conversation.closeChat")}
              </Button>
            </div>
            <Transcript lines={lines} thinking={guide?.phase === "thinking"} />
          </aside>
        ) : null}
      </div>
      <VoiceControls className="px-12 pb-5" />
    </div>
  );
}
