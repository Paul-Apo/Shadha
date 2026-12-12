"use client";

import type { MakerProfile } from "@shada/shared";
import { useKiosk } from "@/components/kiosk/KioskProvider";
import { VisitLayout } from "@/components/kiosk/VisitLayout";
import { Button, Rule } from "@/components/ui";
import { useT } from "@/i18n/use-t";

export function VoiceMakerView({ maker }: { maker: MakerProfile }) {
  const { store } = useKiosk();
  const t = useT();
  return (
    <VisitLayout stage="narrow">
      <article className="flex flex-col gap-6">
        <Button
          variant="quiet"
          className="self-start"
          onClick={() => store.getState().setView({ name: "conversation" })}
        >
          {t("voice.back")}
        </Button>
        <h2 className="font-headline text-h1 font-bold">{maker.display_name}</h2>
        <p className="text-lead">{maker.stall_label}</p>
        <Rule />
        <p className="text-body">{maker.bio}</p>
        <p className="text-body">{maker.story}</p>
        {maker.contacts.length > 0 && (
          <section>
            <h3 className="text-h3 font-bold">{t("voice.contacts")}</h3>
            <ul className="text-body">
              {maker.contacts.map((contact, index) => (
                <li key={`${contact.channel}-${index}`}>
                  {contact.label} <bdi>{contact.value}</bdi>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </VisitLayout>
  );
}
