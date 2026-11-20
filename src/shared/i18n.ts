// The texts of the interface, grouped by language (R13): French in v1. Every screen takes its
// texts from here, by key, never from a string of its own.
import { fr, type TextKey, type Texts } from "./texts/fr.ts";

export type { TextKey, Texts };

export type TranslationKey = string;

export interface I18nProvider {
  get(key: TranslationKey): string;
}

export function createI18nProvider(
  translations: Record<string, string>,
): I18nProvider {
  return {
    get(key: TranslationKey): string {
      return translations[key] ?? "";
    },
  };
}

/** The tables of the languages of the interface; adding one adds a line here. */
export const LANGUAGES: Readonly<Record<string, Texts>> = { fr };

/** The language of v1, and of any language without a table. */
export const DEFAULT_LANGUAGE = "fr";

/** The provider of a language ("fr", "en-GB"…): its table, or the French one. */
export function providerFor(language: string): I18nProvider {
  const table =
    LANGUAGES[language] ?? LANGUAGES[language.split("-")[0] ?? ""] ?? fr;
  return createI18nProvider(table);
}

export const defaultI18nProvider: I18nProvider = providerFor(DEFAULT_LANGUAGE);

export const i18nProvider = defaultI18nProvider;

/** The values of the `{name}` of a text. */
export type TextValues = Readonly<Record<string, string | number>>;

/** The text of `key`, each `{name}` replaced by its value (left as is without one). */
export function t(
  key: TextKey,
  values: TextValues = {},
  provider: I18nProvider = i18nProvider,
): string {
  return provider
    .get(key)
    .replace(/\{(\w+)\}/g, (whole, name: string) =>
      name in values ? String(values[name]) : whole,
    );
}
