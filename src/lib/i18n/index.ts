import tr from "./locales/tr.json"
import ru from "./locales/ru.json"
import en from "./locales/en.json"

export type Locale = "tr" | "ru" | "en"
export const locales: Locale[] = ["tr", "ru", "en"]
export const defaultLocale: Locale = "ru"

const translations: Record<Locale, typeof ru> = { tr, ru, en }

type NestedKeyOf<T> = T extends object
  ? { [K in keyof T]: K extends string ? (T[K] extends object ? `${K}.${NestedKeyOf<T[K]>}` : K) : never }[keyof T]
  : never

export type TranslationKey = NestedKeyOf<typeof ru>

export function getTranslations(locale: Locale) {
  return translations[locale] || translations[defaultLocale]
}

export function t(locale: Locale, key: string): string {
  const parts = key.split(".")
  let current: unknown = translations[locale] || translations[defaultLocale]
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part]
    } else {
      return key
    }
  }
  return typeof current === "string" ? current : key
}

export const localeNames: Record<Locale, string> = {
  tr: "Türkçe",
  ru: "Русский",
  en: "English",
}
