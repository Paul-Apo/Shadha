"use client";

import { textDirection } from "@/lib/text-direction";
import type { MakerProfile, PublicContact } from "@shada/shared";
import { Button, MakerCard, cx } from "@shada/ui";
import { useEffect, useId, useState } from "react";
import { recapT } from "@/i18n/recap";
import { useRecapT } from "@/i18n/use-recap-t";
import { excerpt } from "@/components/recap/recap-view";
import { useKiosk, useKioskStore } from "./KioskProvider";
/**
 * "Meet the maker": her name, her approved story, her photo (only if she gave
 * one) and the contact channels she switched on for the screen. Everything comes
 * from `GET /api/k/makers/:id`, which returns only screen-consented contacts.
 *
 * Props:
 * - `makerId`: the maker to show.
 * - `open` / `defaultOpen`: controlled or uncontrolled expansion. Leave `open`
 *   unset to let the visitor toggle it with the "Meet the maker" button.
 * - `onOpen(makerId)`: called each time the card opens, whoever opened it.
 *   A voice "show maker" tool can open it by passing `open={true}`.
 * - `collapsible`: false shows the card without a toggle (used on the slip, where the
 *   card keeps to the name, photo and contacts).
 * - `dense`: on the slip with three makers or more, the card keeps to caption sizes so they fit.
 * - `summary`: shown beside the toggle while the card is closed (the maker's name and stall).
 * - `name`: the maker's name as the order has it; shown while the profile loads, or alone if
 *   it cannot load (offline), so the slip always says whom to pay.
 */
export interface MeetTheMakerProps {
  makerId: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpen?: (makerId: string) => void;
  collapsible?: boolean;
  dense?: boolean;
  summary?: { name: string; place?: string };
  name?: string;
  className?: string;
}

type Load = { status: "loading" } | { status: "ready"; maker: MakerProfile } | { status: "error" };

export function MeetTheMaker({
  makerId,
  open: controlled,
  defaultOpen = false,
  onOpen,
  collapsible = true,
  dense = false,
  summary,
  name,
  className,
}: MeetTheMakerProps) {
  const { api } = useKiosk();
  const language = useKioskStore((s) => s.language);
  const t = useRecapT();
  const panelId = useId();
  const [own, setOwn] = useState(defaultOpen || !collapsible);
  const open = controlled ?? own;
  // Results are kept with what they were fetched for, so a new maker or language shows "loading".
  const key = `${makerId}:${language}`;
  const [fetched, setFetched] = useState<{ key: string; load: Load } | null>(null);
  const load: Load = fetched?.key === key ? fetched.load : { status: "loading" };

  useEffect(() => {
    if (open) onOpen?.(makerId);
  }, [open, makerId, onOpen]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void api.maker(makerId, language).then((r) => {
      if (!live) return;
      setFetched({
        key: `${makerId}:${language}`,
        load: r.ok ? { status: "ready", maker: r.data } : { status: "error" },
      });
    });
    return () => {
      live = false;
    };
  }, [open, api, makerId, language]);

  const size = dense ? "dense" : collapsible ? "kiosk" : "compact";
  const card =
    load.status !== "ready" && name ? (
      <MakerCard name={name} size={size} />
    ) : load.status === "loading" ? (
      <p className="type-caption text-ink-muted">{t("meet.loading")}</p>
    ) : load.status === "error" ? (
      <p className="type-body text-ink">{t("meet.unavailable")}</p>
    ) : (
      <KioskMakerCard maker={load.maker} lang={language} size={size} />
    );

  return (
    <div className={cx("flex flex-col gap-3", className)} data-slot="meet-the-maker">
      {collapsible && !open && summary ? (
        <MakerCard name={summary.name} place={summary.place} />
      ) : null}
      {collapsible ? (
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-controls={panelId}
          className="self-start"
          onClick={() => setOwn(!open)}
        >
          {open ? t("meet.close") : t("meet.open")}
        </Button>
      ) : null}
      {open ? (
        <section
          id={panelId}
          aria-live="polite"
          className={collapsible ? "bg-surface p-4 hairline border-line animate-rise" : undefined}
        >
          {card}
        </section>
      ) : null}
    </div>
  );
}

function contactLabel(c: PublicContact, lang: "en" | "ar") {
  return c.label || recapT(lang, `channel.${c.channel}`);
}

function KioskMakerCard({
  maker,
  lang,
  size,
}: {
  maker: MakerProfile;
  lang: "en" | "ar";
  size: "kiosk" | "compact" | "dense";
}) {
  return (
    <MakerCard
      name={maker.display_name}
      place={maker.stall_label}
      story={size !== "kiosk" || !maker.story ? undefined : excerpt(maker.story, 220)}
      badge={maker.is_sample ? recapT(lang, "sample") : undefined}
      photo={
        maker.photo_url
          ? {
              src: maker.photo_url,
              alt: recapT(lang, "meet.photo", { name: maker.display_name }),
            }
          : undefined
      }
      contacts={maker.contacts.map((c) => ({
        label: contactLabel(c, lang),
        value: c.value,
        dir: c.channel === "pickup_note" ? textDirection(c.value) : "ltr",
      }))}
      size={size}
    />
  );
}
