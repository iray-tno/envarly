import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { isLanguage, matchLanguage } from "./lib/languages";
import en from "./locales/en.json";
import es from "./locales/es.json";
import hi from "./locales/hi.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import ptBR from "./locales/pt-BR.json";
import ru from "./locales/ru.json";
import vi from "./locales/vi.json";
import zhCN from "./locales/zh-CN.json";
import zhTW from "./locales/zh-TW.json";

const STORAGE_KEY = "envarly-language";

function getStoredLanguage() {
  try {
    return typeof localStorage !== "undefined" && typeof localStorage.getItem === "function"
      ? localStorage.getItem(STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

const stored = getStoredLanguage();
const lng = isLanguage(stored) ? stored : matchLanguage(navigator.language);

// Picks the right glyphs for Han characters and the right screen reader voice.
i18n.on("languageChanged", (language) => {
  if (typeof document !== "undefined") document.documentElement.lang = language;
});

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ja: { translation: ja },
    "zh-CN": { translation: zhCN },
    "zh-TW": { translation: zhTW },
    ru: { translation: ru },
    ko: { translation: ko },
    vi: { translation: vi },
    es: { translation: es },
    "pt-BR": { translation: ptBR },
    hi: { translation: hi },
  },
  lng,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
