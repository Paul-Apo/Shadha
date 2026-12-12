import type { ReactNode } from "react";
import { cx } from "../cx.js";

export interface MakerContact {
  label: string;
  value: string;
  href?: string;
  /** Right-to-left values (an Arabic pickup note) keep their own direction. */
  dir?: "ltr" | "rtl" | "auto";
}

function ContactLine({ contact, dense }: { contact: MakerContact; dense?: boolean }) {
  const dir = contact.dir ?? "ltr";
  const value = dense ? "type-caption text-ink" : "type-body-strong text-ink";
  return (
    <p className={cx("flex flex-wrap items-baseline", dense ? "gap-x-1" : "gap-x-2")}>
      <span className={cx(dense ? "type-caption" : "type-label", "text-bronze-ink")}>
        <bdi>{contact.label}</bdi>
      </span>
      {contact.href ? (
        <a
          href={contact.href}
          className={cx(value, "underline decoration-gold underline-offset-4")}
        >
          <bdi dir={dir}>{contact.value}</bdi>
        </a>
      ) : (
        <bdi dir={dir} className={value}>
          {contact.value}
        </bdi>
      )}
    </p>
  );
}

export interface MakerCardProps {
  name: string;
  /** Place and craft, such as "Liwa · Incense and oud". */
  place?: string;
  /** The maker's approved words, quoted. */
  story?: string;
  photo?: { src: string; alt: string };
  /** The maker's consented reorder contact. */
  contact?: MakerContact;
  /** Several consented contacts, one per line. */
  contacts?: MakerContact[];
  /** A quiet mark after the name, such as "Sample". */
  badge?: string;
  layout?: "row" | "stack";
  /**
   * "compact" shrinks the portrait for the phone and the admin. "dense" keeps to a small
   * portrait, the name and the contacts in caption size, for several makers on one screen.
   */
  size?: "kiosk" | "compact" | "dense";
  className?: string;
}

/** The maker, introduced as in a majlis: a framed portrait or monogram, the name, place and her own words. */
export function MakerCard({
  name,
  place,
  story,
  photo,
  contact,
  contacts = [],
  badge,
  layout = "row",
  size = "kiosk",
  className,
}: MakerCardProps) {
  const lines = contact ? [contact, ...contacts] : contacts;
  const dense = size === "dense";
  const portrait: ReactNode = photo ? (
    // A real photo only with the maker's consent; the monogram stands in otherwise.
    // The clip keeps a photo that fails to load (offline) from spilling its alt text.
    <span className="block size-full overflow-hidden rounded-round">
      <img src={photo.src} alt={photo.alt} className="size-full object-cover" />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className={cx(
        size === "kiosk" ? "type-h2" : size === "compact" ? "type-h3" : "type-body-strong",
        "text-bronze-ink",
      )}
    >
      {[...name.trim()][0]}
    </span>
  );
  return (
    <section
      className={cx(
        "flex",
        dense ? "gap-2" : "gap-4",
        layout === "row"
          ? story || lines.length
            ? "items-start"
            : "items-center"
          : "flex-col items-start",
        className,
      )}
    >
      <div
        className={cx(
          "relative grid shrink-0 place-items-center rounded-round bg-surface hairline border-gold",
          size === "kiosk" ? "size-12" : size === "compact" ? "size-8" : "size-6",
        )}
      >
        {portrait}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-round hairline border-gold/40"
        />
      </div>
      <div className={cx("flex min-w-0 flex-col", dense ? "gap-0" : "gap-1")}>
        <h3
          className={cx(
            "flex flex-wrap items-baseline gap-x-3 text-ink",
            dense ? "type-body-strong" : "type-h3",
          )}
        >
          {name}
          {badge && !dense && <span className="type-label text-ink-muted">{badge}</span>}
        </h3>
        {place && !dense && <p className="type-caption text-ink-muted">{place}</p>}
        {story && <p className="type-body text-ink">“{story}”</p>}
        {lines.length > 0 && (
          <div className={cx("flex flex-col", dense ? "gap-0" : "gap-0.5 pt-1")}>
            {lines.map((c) => (
              <ContactLine key={`${c.label}-${c.value}`} contact={c} dense={dense} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
