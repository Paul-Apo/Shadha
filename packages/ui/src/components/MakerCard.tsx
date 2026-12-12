import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface MakerCardProps {
  name: string;
  /** Place and craft, such as "Liwa · Incense and oud". */
  place: string;
  /** The maker's approved words, quoted. */
  story?: string;
  photo?: { src: string; alt: string };
  /** The maker's consented reorder contact. */
  contact?: { label: string; value: string; href?: string };
  layout?: "row" | "stack";
  /** "compact" shrinks the portrait for the phone and the admin. */
  size?: "kiosk" | "compact";
  className?: string;
}

/** The maker, introduced as in a majlis: a framed portrait or monogram, the name, place and her own words. */
export function MakerCard({
  name,
  place,
  story,
  photo,
  contact,
  layout = "row",
  size = "kiosk",
  className,
}: MakerCardProps) {
  const portrait: ReactNode = photo ? (
    // A real photo only with the maker's consent; the monogram stands in otherwise.
    <img src={photo.src} alt={photo.alt} className="size-full rounded-round object-cover" />
  ) : (
    <span
      aria-hidden="true"
      className={cx(size === "kiosk" ? "type-h2" : "type-h3", "text-bronze-ink")}
    >
      {[...name.trim()][0]}
    </span>
  );
  return (
    <section
      className={cx(
        "flex gap-4",
        layout === "row" ? "items-center" : "flex-col items-start",
        className,
      )}
    >
      <div
        className={cx(
          "relative grid shrink-0 place-items-center rounded-round bg-surface hairline border-gold",
          size === "kiosk" ? "size-12" : "size-8",
        )}
      >
        {portrait}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-round hairline border-gold/40"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="type-h3 text-ink">{name}</p>
        <p className="type-caption text-ink-muted">{place}</p>
        {story && <p className="type-body text-ink">“{story}”</p>}
        {contact && (
          <p className="flex flex-wrap items-baseline gap-2 pt-1">
            <span className="type-label text-bronze-ink">{contact.label}</span>
            {contact.href ? (
              <a
                href={contact.href}
                className="type-body-strong text-ink underline decoration-gold underline-offset-4"
              >
                <bdi dir="ltr">{contact.value}</bdi>
              </a>
            ) : (
              <bdi dir="ltr" className="type-body-strong text-ink">
                {contact.value}
              </bdi>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
