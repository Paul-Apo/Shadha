// Run from the workspace with pnpm --filter @shada/api exec node scripts/sample-photos.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { z } from "zod";

const commons = "https://commons.wikimedia.org/wiki/File:";
const oils = {
  path: "c/c1/Bottles_of_essential_oils_and_perfume.jpg",
  hash: "f7d65d329e5dc187ac00dac1bfc65f8976d4ad2b51e8cc94700ccb0723fd14ae",
  author: "Christopher J. Fynn",
  license: "CC BY-SA 4.0",
};
const attar = {
  path: "9/92/Attar(2).jpg",
  hash: "ff0585977f7cae7e1249a324c0018246f391d0b6252b4ea90a49e0090ea48222",
  author: "চিত্রকথক",
  license: "CC BY-SA 4.0",
};
const burner = {
  path: "1/15/مدخنة_بخور.jpg",
  hash: "d113fd47932acf000a5907409c0da2c2e31ae0d6e16b1a97f7444a09a1bf7fc4",
  author: "بدر السنيد",
  license: "CC BY-SA 3.0",
};
const catalog = [
  [1, "perfume_oil", oils, 360, 500, 2700],
  [2, "attar", attar, 1090, 440, 1880],
  [3, "bakhoor", burner, 0, 830, 3456],
  [4, "dukhoon", burner, 0, 830, 3456],
  [6, "perfume_oil", oils, 3480, 510, 2720],
  [7, "bakhoor", burner, 0, 830, 3456],
];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const originals = new Map();
function download(photo) {
  if (!originals.has(photo.path)) {
    const url = new URL(photo.path, "https://upload.wikimedia.org/wikipedia/commons/");
    const bytes = execFileSync(
      "curl",
      ["--fail", "--silent", "--show-error", "--max-time", "90", url.href],
      { maxBuffer: 24 * 1024 * 1024 },
    );
    if (digest(bytes) !== photo.hash)
      throw new Error("Source changed. Review the photo and its license again.");
    originals.set(photo.path, bytes);
  }
  return originals.get(photo.path);
}
async function crop(photo, left, top, width) {
  const image = sharp(download(photo))
    .extract({ left, top, width, height: (width * 5) / 4 })
    .resize(1280, 1600);
  for (let quality = 86; quality >= 46; quality -= 5) {
    const data = await image.clone().webp({ quality }).toBuffer();
    if (data.length <= 300000) return data;
  }
  throw new Error("Crop exceeds the 300 kB limit");
}

process.loadEnvFile(new URL("../.env", import.meta.url));
const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
if (!["localhost", "127.0.0.1"].includes(new URL(env.SUPABASE_URL).hostname))
  throw new Error("Local Supabase only");
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const bucket = db.storage.from("product-images");
for (const [suffix, category, photo, left, top, width] of catalog) {
  const id = "00000000-0000-4000-b000-00000000000" + suffix;
  const match = { id, category, is_sample: true };
  const { data } = await db
    .from("products")
    .select("maker_id,image_url,image_credit_url")
    .match(match)
    .single()
    .throwOnError();
  const row = z
    .object({
      maker_id: z.uuid(),
      image_url: z.url().nullable(),
      image_credit_url: z.url().nullable(),
    })
    .parse(data);
  const bytes = await crop(photo, left, top, width);
  const path = row.maker_id + "/" + digest(bytes) + ".webp";
  const image_url = bucket.getPublicUrl(path).data.publicUrl;
  if (row.image_url === image_url && row.image_credit_url) {
    console.log(suffix, "already installed");
    continue;
  }
  if (row.image_url && !process.argv.includes("--replace-sample"))
    throw new Error("Existing sample photo on " + id + ". Inspect before using --replace-sample.");
  const { error } = await bucket.upload(path, bytes, { contentType: "image/webp", upsert: true });
  if (error) throw error;
  const credit = {
    image_credit_author: photo.author,
    image_credit_source: "Wikimedia Commons",
    image_credit_url: new URL(commons + photo.path.split("/").at(-1)).href,
    image_license: photo.license,
  };
  const update = db
    .from("products")
    .update({ image_url, ...credit })
    .match(match)
    .eq("maker_id", row.maker_id);
  const guarded = row.image_url
    ? update.eq("image_url", row.image_url)
    : update.is("image_url", null);
  const saved = await guarded.select("image_credit_url").single().throwOnError();
  // A new crop of the same original triggers the maker replacement safeguard.
  // Restore the verified byline only if this exact crop is still installed.
  if (!z.object({ image_credit_url: z.url().nullable() }).parse(saved.data).image_credit_url) {
    await db
      .from("products")
      .update(credit)
      .match({ ...match, image_url, maker_id: row.maker_id })
      .is("image_credit_url", null)
      .select("id")
      .single()
      .throwOnError();
  }
  console.log(suffix, bytes.length, image_url);
}
