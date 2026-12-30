import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import ar from "./locales/ar.json";
import fr from "./locales/fr.json";
import id from "./locales/id.json";
import de from "./locales/de.json";
import ru from "./locales/ru.json";
import tr from "./locales/tr.json";

export const supportedLanguages = [
  { code: "en", nativeName: "English" },
  { code: "ar", nativeName: "العربية" },
  { code: "fr", nativeName: "Français" },
  { code: "id", nativeName: "Bahasa Indonesia" },
  { code: "de", nativeName: "Deutsch" },
  { code: "ru", nativeName: "Русский" },
  { code: "tr", nativeName: "Türkçe" },
] as const;

export type LanguageCode = (typeof supportedLanguages)[number]["code"];

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
    fr: { translation: fr },
    id: { translation: id },
    de: { translation: de },
    ru: { translation: ru },
    tr: { translation: tr },
  },
  lng: localStorage.getItem("xdn-language") || "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (language) => {
  localStorage.setItem("xdn-language", language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
});

export default i18n;