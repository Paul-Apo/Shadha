import { imageLimit, imageTypes, uploadResponse } from "@shada/shared";
import { useState } from "react";
import type { Send } from "./Admin";

export function Bilingual({
  title,
  en,
  ar,
  short = false,
  change,
}: {
  title: string;
  en: string;
  ar: string;
  short?: boolean;
  change: (en: string, ar: string) => void;
}) {
  const Control = short ? "input" : "textarea";
  return (
    <div className="studio-pair">
      <label>
        {title} · EN
        <Control value={en} onChange={(e) => change(e.target.value, ar)} required={short} />
      </label>
      <label>
        {title} · AR
        <Control
          dir="rtl"
          lang="ar"
          value={ar}
          onChange={(e) => change(en, e.target.value)}
          required={short}
        />
      </label>
    </div>
  );
}

export function Photo({
  send,
  maker,
  url,
  set,
}: {
  send: Send;
  maker: string;
  url: string | null;
  set: (url: string | null) => void;
}) {
  const [message, setMessage] = useState("");
  async function upload(file: File) {
    if (!imageTypes.some((type) => type === file.type) || file.size > imageLimit) {
      setMessage("Choose a JPEG, PNG or WebP up to 2 MB.");
      return;
    }
    setMessage("Uploading…");
    try {
      const result = uploadResponse.parse(await send("/makers/" + maker + "/image", file, "POST"));
      set(result.url);
      setMessage("Uploaded. Save to use this photo.");
    } catch {
      setMessage("Upload failed. Check the file and try again.");
    }
  }
  return (
    <div>
      <label>
        Photo · JPEG, PNG or WebP up to 2 MB
        <input
          type="file"
          accept={imageTypes.join(",")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      {url && (
        <button
          type="button"
          className="muted"
          onClick={() => {
            set(null);
            setMessage("");
          }}
        >
          Remove photo
        </button>
      )}
      <p role="status">{message}</p>
    </div>
  );
}

export function Tags({
  title,
  items,
  set,
}: {
  title: string;
  items: string[];
  set: (items: string[]) => void;
}) {
  return (
    <label>
      {title} · comma separated
      <input
        defaultValue={items.join(", ")}
        onChange={(e) =>
          set(
            e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          )
        }
      />
    </label>
  );
}
