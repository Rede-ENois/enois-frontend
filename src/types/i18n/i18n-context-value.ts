import type { AppLocale } from "./app-locale";
import type { MessageKey } from "./message-key";

export type I18nContextValue = {
  locale: AppLocale;
  t: (key: MessageKey, params?: Record<string, string>) => string;
  setLocale: (locale: AppLocale | null) => void;
};
