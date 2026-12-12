"use client";

import { textDirection } from "@/lib/text-direction";
import type { MakerProfile, PublicContact } from "@shada/shared";
import Image from "next/image";
import { useEffect, useId, useState } from "react";
import { cx } from "@/components/ui/cx";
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
 * - `collapsible`: false shows the card without a toggle (used on the slip).
 */
export interface MeetTheMakerProps {
  makerId: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpen?: (makerId: string) => void;
  collapsible?: boolean;
  className?: string;
}

type Load = { status: "loading" } | { status: "ready"; maker: MakerProfile } | { status: "error" };

export function MeetTheMaker({
  makerId,
  open: controlled,
  defaultOpen = false,
  onOpen,
  collapsible = true,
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

  return (
    <div className={cx("flex flex-col gap-4", className)} data-slot="meet-the-maker">
      {collapsible ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOwn(!open)}
          className="min-h-touch self-start rounded-full border-2 border-ink px-6 text-body font-bold"
        >
          {open ? t("meet.close") : t("meet.open")}
        </button>
      ) : null}
      {open ? (
        <section id={panelId} aria-live="polite" className="border-2 border-ink bg-aged-paper p-6">
          {load.status === "loading" ? (
            <p className="text-faded-ink">{t("meet.loading")}</p>
          ) : load.status === "error" ? (
            <p>{t("meet.unavailable")}</p>
          ) : (
            <MakerCard maker={load.maker} lang={language} compact={!collapsible} />
          )}
        </section>
      ) : null}
    </div>
  );
}

function contactLabel(c: PublicContact, lang: "en" | "ar") {
  return c.label || recapT(lang, `channel.${c.channel}`);
}

function MakerCard({
  maker,
  lang,
  compact,
}: {
  maker: MakerProfile;
  lang: "en" | "ar";
  compact: boolean;
}) {
  return (
    <div
      className={compact ? "grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2" : "flex gap-6"}
    >
      {maker.photo_url ? (
        <div
          className={cx(
            "relative shrink-0 overflow-hidden rounded-full border-2 border-ink",
            compact ? "size-16" : "size-40",
          )}
        >
          <Image
            src={maker.photo_url}
            alt={recapT(lang, "meet.photo", { name: maker.display_name })}
            fill
            unoptimized
            className="object-cover sepia-[0.15]"
          />
        </div>
      ) : null}
      <div className={compact ? "contents" : "flex min-w-0 flex-col gap-3"}>
        <h3
          className={cx(
            "flex items-center gap-4 text-h3 font-bold",
            !maker.photo_url && "col-span-full",
          )}
        >
          {maker.display_name}
          {maker.is_sample ? (
            <span className="-rotate-6 border-4 border-double border-sadu-red px-3 text-body tracking-[0.2em] text-sadu-red uppercase">
              {recapT(lang, "sample")}
            </span>
          ) : null}
        </h3>
        {maker.story ? (
          <p className="col-span-full text-lead italic">“{excerpt(maker.story, 220)}”</p>
        ) : null}
        {maker.contacts.length > 0 ? (
          <ul className="col-span-full flex flex-col gap-1 text-body">
            {maker.contacts.map((c) => (
              <li
                key={`${c.channel}-${c.value}`}
                dir={textDirection(contactLabel(c, lang))}
                className="rtl:text-right"
              >
                <span className="font-bold">
                  <bdi>{contactLabel(c, lang)}</bdi>:{" "}
                </span>
                <span dir={c.channel === "pickup_note" ? undefined : "ltr"}>{c.value}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
