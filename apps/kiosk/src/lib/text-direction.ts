const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/**
 * The direction a short mixed line should run in: Arabic if it contains any Arabic
 * letter, otherwise left to right. A label such as "WhatsApp (sample)" then reads as
 * one left-to-right unit inside an Arabic page, instead of its colon landing on the
 * wrong side.
 */
export function textDirection(text: string): "rtl" | "ltr" {
  return ARABIC.test(text) ? "rtl" : "ltr";
}
