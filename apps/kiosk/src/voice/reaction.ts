import type { Emotion } from "@shada/shared";

// Match direct requests only. A product description like "happy scent" isn't a cue.
export function reactToRequest(text: string, express: (emotion: Emotion, trigger?: "hop") => void) {
  const words = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|ـ/gu, "")
    .replace(/[؟?!.,،]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  const request = words
    .replace(
      /^(?:(?:hey |يا )?(?:camel|shada|شذى|جمل) |(?:can|will|could|would) you |please |ممكن |لو سمحت |هل انت |انت |تقدر |تقدرين )+/,
      "",
    )
    .replace(/ (?:please|for me|لو سمحت)$/, "");
  if (/^(?:dance|ارقصي?)$/.test(request)) express("excited", "hop");
  else if (/^(?:laugh|اضحكي?)$/.test(request)) express("laugh");
  else if (/^(?:(?:be |get |look |act )?excited|تحمس)$/.test(request)) express("excited");
  else if (/^(?:smile|(?:be |look |act )?happy|ابتسمي?|فرحان[هة]?)$/.test(request))
    express("happy");
}
