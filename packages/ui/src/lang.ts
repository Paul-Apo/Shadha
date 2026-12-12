export type Lang = "en" | "ar";

export const dirFor = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");
