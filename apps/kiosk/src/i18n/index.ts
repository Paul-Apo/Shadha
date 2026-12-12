import type { Locale } from "@/lib/locale";
import ar from "./ar.json";
import en from "./en.json";

// Voice strings are nested under `voice` and flattened to `voice.*` keys below. The public
// recap page keeps its own strings under `recap` (see ./recap.ts); they aren't kiosk keys.
const { voice: enVoice, recap: _enRecap, ...enMessages } = en;
const { voice: arVoice, recap: _arRecap, ...arMessages } = ar;
type VoiceKey = keyof typeof enVoice;
export type MessageKey = keyof typeof enMessages | `voice.${VoiceKey}`;
export type Dictionary = Record<MessageKey, string>;

function withVoice(messages: typeof enMessages, voice: Record<VoiceKey, string>): Dictionary {
  const keys = Object.keys(enVoice) as VoiceKey[];
  const voiceMessages = Object.fromEntries(keys.map((key) => [`voice.${key}`, voice[key]]));
  return { ...messages, ...voiceMessages } as Dictionary;
}
export const dictionaries = {
  en: withVoice(enMessages, enVoice),
  ar: withVoice(arMessages, arVoice),
};

export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(dictionaries.en, key);
}

export type TranslateVars = Record<string, string | number>;

/** Looks up `key` and fills `{name}` placeholders. */
export function translate(locale: Locale, key: MessageKey, vars?: TranslateVars): string {
  const template = dictionaries[locale][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}
