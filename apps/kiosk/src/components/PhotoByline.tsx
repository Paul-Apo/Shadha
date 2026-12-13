import type { PhotoCredit, Language } from "@shada/shared";

const licenses: Record<string, string> = {
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
};

/** Kiosk credits stay on screen. Public links never include the visit URL. */
export function PhotoByline({
  credit,
  maker,
  lang,
  linked = false,
}: {
  credit: PhotoCredit;
  maker: string;
  lang: Language;
  linked?: boolean;
}) {
  const {
    image_credit_author: author,
    image_credit_source: source,
    image_credit_url: url,
    image_license: license,
  } = credit;
  const label = (
    <>
      <bdi>{author || maker}</bdi>
      {source && (
        <>
          {" "}
          / <bdi>{source}</bdi>
        </>
      )}
    </>
  );
  const licenseUrl = license && licenses[license];
  if (!author && !maker) return null;
  return (
    <small className="my-2 block type-caption text-ink-muted wrap-anywhere">
      {lang === "ar" ? "تصوير: " : "Photo: "}
      {linked && url ? (
        <a className="underline underline-offset-2" href={url} rel="noreferrer">
          {label}
        </a>
      ) : (
        label
      )}
      {license && (
        <>
          {" "}
          ·{" "}
          {linked && licenseUrl ? (
            <a className="underline" href={licenseUrl} rel="noreferrer">
              <bdi className="whitespace-nowrap">{license}</bdi>
            </a>
          ) : (
            <bdi className="whitespace-nowrap">{license}</bdi>
          )}
        </>
      )}
    </small>
  );
}
