"use client";

import type { MakerProfile } from "@shada/shared";
import { Button, Divider, MakerCard } from "@shada/ui";
import { useKiosk } from "@/components/kiosk/KioskProvider";
import { VisitLayout } from "@/components/kiosk/VisitLayout";
import { useT } from "@/i18n/use-t";

/** The maker, opened by the voice guide: their approved bio, story and screen contacts. */
export function VoiceMakerView({ maker }: { maker: MakerProfile }) {
  const { store } = useKiosk();
  const t = useT();
  return (
    <VisitLayout stage="narrow">
      <article className="flex max-w-180 flex-col gap-6 animate-rise">
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => store.getState().setView({ name: "conversation" })}
        >
          {t("voice.back")}
        </Button>
        <h2 className="type-h1 text-ink">{maker.display_name}</h2>
        <p className="type-h3 text-ink-muted">{maker.stall_label}</p>
        <Divider variant="sadu" draw />
        {maker.bio ? <p className="type-body text-ink">{maker.bio}</p> : null}
        {maker.story ? <p className="type-body text-ink">“{maker.story}”</p> : null}
        {maker.contacts.length > 0 && (
          <section className="flex flex-col gap-2 hairline-t border-line pt-4">
            <h3 className="type-label text-bronze-ink">{t("voice.contacts")}</h3>
            <MakerCard
              name={maker.display_name}
              photo={
                maker.photo_url ? { src: maker.photo_url, alt: maker.display_name } : undefined
              }
              contacts={maker.contacts.map((contact) => ({
                label: contact.label,
                value: contact.value,
              }))}
            />
          </section>
        )}
      </article>
    </VisitLayout>
  );
}
