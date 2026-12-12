import sharp from "sharp";
import { imageLimit, imageTypes } from "@shada/shared";
import { HttpError } from "../http/errors.js";
export async function resizeImage(bytes: Buffer, contentType: string) {
  const invalid = new HttpError(
    400,
    "invalid_image",
    "Choose a JPEG, PNG or WebP image up to 2 MB",
  );
  if (
    !Buffer.isBuffer(bytes) ||
    !bytes.length ||
    bytes.length > imageLimit ||
    !imageTypes.some((type) => type === contentType)
  )
    throw invalid;
  try {
    const source = sharp(bytes, { limitInputPixels: 24000000, failOn: "warning", animated: false });
    const meta = await source.metadata();
    if ("image/" + meta.format !== contentType || (meta.pages ?? 1) > 1) throw invalid;
    const output = await source
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    if (output.length > imageLimit) throw invalid;
    return output;
  } catch {
    throw invalid;
  }
}
