import type { AppLocale } from "@/types/i18n/app-locale";

export type LocaleState = {
  /** Idioma escolhido na conta; `null` segue o idioma do aparelho. */
  preference: AppLocale | null;
  setLocalePreference: (locale: AppLocale | null) => void;
};
