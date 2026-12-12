import { SOUQ_GLOSSARY, type Language } from "@shada/shared";

/**
 * Transcription settings for a visit. The language is left open in both visits, so a
 * visitor's words come back in their own script and the kiosk can follow them to Arabic
 * or back to English. (Pinning Arabic didn't improve accuracy in the noise test, and it
 * would hide an English speaker.) The souq glossary of the visit's language goes in as a
 * prompt; the `keywords` field isn't supported by the transcription models we use.
 */
export function transcriptionSettings(language: Language, model: string) {
  return { model, prompt: SOUQ_GLOSSARY[language] };
}
