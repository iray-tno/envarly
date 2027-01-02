/** Every UI language, in menu order. Each has a `src/locales/<value>.json`. */
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
  { value: "zh-CN", label: "简体中文" },
  { value: "zh-TW", label: "繁體中文" },
  { value: "ko", label: "한국어" },
  { value: "ru", label: "Русский" },
  { value: "vi", label: "Tiếng Việt" },
  { value: "es", label: "Español" },
  { value: "pt-BR", label: "Português (Brasil)" },
  { value: "hi", label: "हिन्दी" },
] as const;

export type Language = (typeof LANGUAGES)[number]["value"];

export function isLanguage(value: string | null): value is Language {
  return LANGUAGES.some((language) => language.value === value);
}

/** The UI language for a browser locale such as `es-MX`; English if there is none. */
export function matchLanguage(locale: string): Language {
  const [base, ...subtags] = locale.toLowerCase().split("-");
  if (base === "zh") {
    // An explicit script wins over the region: zh-Hans-HK is Simplified.
    if (subtags.includes("hans")) return "zh-CN";
    return subtags.some((tag) => ["hant", "tw", "hk", "mo"].includes(tag)) ? "zh-TW" : "zh-CN";
  }
  if (base === "pt") return "pt-BR";
  return isLanguage(base) ? base : "en";
}
