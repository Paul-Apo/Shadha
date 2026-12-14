import { expect, it } from "vitest";
import { languageChoice } from "./language-choice";
it.each([
  ["Hello!", "en"],
  ["What would you suggest?", "en"],
  ["هلا", "ar"],
  ["شو هو البخور؟", "ar"],
])("selects the first clear language of %s", (phrase, language) => {
  expect(languageChoice(phrase, null)).toEqual({ language, source: "auto" });
  expect(languageChoice(phrase, "auto")).toBeNull();
  expect(languageChoice(phrase, "manual")).toBeNull();
});
it.each(["OK", "oud", "بخور", "Sample Attar", "…", ""])(
  "ignores ambiguous first input %s",
  (phrase) => expect(languageChoice(phrase, null)).toBeNull(),
);
it.each([
  ["Can you switch to Arabic, please?", "ar"],
  ["English please", "en"],
  ["كلمني بالعربي", "ar"],
  ["ممكن نتكلم بالإنجليزي؟", "en"],
  ["I prefer English", "en"],
  ["Please speak to me in Arabic", "ar"],
])("honors direct switch %s", (phrase, language) => {
  expect(languageChoice(phrase, "manual")).toEqual({ language, source: "request" });
});
it.each([
  "Arabic coffee",
  "What does oud mean in Arabic?",
  "Don't switch to English",
  "عندي عطر فرنسي",
  "How much is this?",
])("keeps the choice on %s", (phrase) => expect(languageChoice(phrase, "request")).toBeNull());
