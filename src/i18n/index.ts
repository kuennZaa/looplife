import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";
import en from "./en";
import th from "./th";
import de from "./de";

export const LANG_KEY = "looplife_lang";
export const SUPPORTED = ["en", "th", "de"] as const;
export type Lang = (typeof SUPPORTED)[number];

export function detectLanguage(): Lang {
  try {
    const locales = Localization.getLocales();
    for (const l of locales) {
      const code = (l.languageCode || "").toLowerCase();
      if (code === "th") return "th";
      if (code === "de") return "de";
    }
  } catch {}
  return "en";
}

export async function initI18n() {
  let lang: Lang = detectLanguage();
  try {
    const saved = await AsyncStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "th" || saved === "de") lang = saved;
  } catch {}

  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources: { en: { translation: en }, th: { translation: th }, de: { translation: de } },
      lng: lang,
      fallbackLng: "en",
      interpolation: { escapeValue: false },
    });
  }
  return lang;
}

export async function setLanguage(lang: Lang) {
  await AsyncStorage.setItem(LANG_KEY, lang);
  await i18n.changeLanguage(lang);
}

export default i18n;
