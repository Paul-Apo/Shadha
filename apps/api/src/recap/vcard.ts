import type { RecapMaker } from "@shada/shared";

export function instagramUrl(value: string) {
  const handle = value.trim().replace(/^@/, "");
  return /^(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9._]{0,29}$/.test(handle)
    ? "https://www.instagram.com/" + handle + "/"
    : null;
}

function escapeText(value: string) {
  return value
    .replace(/[\\,;]/g, "\\$&")
    .replace(/\r\n|[\r\n]/g, "\\n")
    .replaceAll("\0", "");
}

// Fold at 75 octets without splitting an Arabic code point.
function fold(line: string) {
  let count = 0,
    out = "";
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (count + bytes > 75) {
      out += "\r\n ";
      count = 1;
    }
    out += char;
    count += bytes;
  }
  return out;
}

// Only accepts the public recap projection. No lookup of account or profile data.
export function vcard(maker: Pick<RecapMaker, "displayName" | "contacts">) {
  const name = escapeText(maker.displayName);
  const lines = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + name, "N:" + name + ";;;;"];
  const notes = ["Met at Al Dhafra Festival via Shada"];
  for (const c of maker.contacts) {
    const value = c.value.trim();
    switch (c.channel) {
      case "phone":
      case "whatsapp":
        if (/^\+?[0-9 -]{6,20}$/.test(value)) {
          const phone = value.replace(/[ -]/g, "");
          lines.push("TEL;TYPE=CELL:" + phone);
          if (c.channel === "whatsapp") lines.push("URL:https://wa.me/" + phone.replace(/^\+/, ""));
        }
        break;
      case "instagram": {
        const url = instagramUrl(value);
        if (url) lines.push("URL:" + url);
        break;
      }
      case "website":
        if (/^https:\/\//i.test(value) && URL.canParse(value))
          lines.push("URL:" + new URL(value).href);
        break;
      case "pickup_note":
        notes.push(escapeText(value));
        break;
    }
  }
  return [...new Set(lines), "NOTE:" + notes.join("\\n"), "END:VCARD", ""].map(fold).join("\r\n");
}
