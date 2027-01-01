import { enMessages } from "@/i18n/messages-en";
import { esMessages } from "@/i18n/messages-es";
import { ptBrMessages } from "@/i18n/messages-pt-br";
import type { AppLocale } from "@/types/i18n/app-locale";
import type { MessageKey } from "@/types/i18n/message-key";

const catalogs: Record<AppLocale, Record<string, string>> = {
  "pt-BR": ptBrMessages,
  en: enMessages,
  es: esMessages,
};

/** Normaliza qualquer tag de idioma conhecida (pt, pt-BR, en-US, es-ES...) para o idioma do app. */
export function normalizeAppLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null;
  const normalized = value.trim().replaceAll("_", "-").toLowerCase();
  if (!normalized) return null;
  const base = normalized.split("-")[0];
  if (base === "pt") return "pt-BR";
  if (base === "en") return "en";
  if (base === "es") return "es";
  return null;
}

/**
 * Idioma do aparelho: percorre `navigator.languages` na ordem de preferência e cai em pt-BR quando
 * nenhum dos idiomas suportados aparece. É só o padrão; a pessoa pode escolher outro nas
 * configurações (a escolha da conta vence esta detecção).
 */
export function detectDeviceLocale(): AppLocale {
  if (typeof navigator === "undefined") return "pt-BR";
  const preferred = [...(navigator.languages ?? []), navigator.language];
  for (const tag of preferred) {
    const locale = normalizeAppLocale(tag);
    if (locale) return locale;
  }
  return "pt-BR";
}

/** Tradução de desenvolvimento com interpolação simples de `{param}`. */
export function translate(
  locale: AppLocale,
  key: MessageKey,
  params?: Record<string, string>,
): string {
  const template = catalogs[locale][key] ?? ptBrMessages[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match);
}

/** Nome do idioma de origem exibido no aviso "Traduzido do inglês". */
export function languageName(locale: AppLocale, language: string): string {
  const normalized = normalizeAppLocale(language);
  if (normalized === "pt-BR") return translate(locale, "postTranslation.language.ptBR");
  if (normalized === "en") return translate(locale, "postTranslation.language.en");
  if (normalized === "es") return translate(locale, "postTranslation.language.es");
  return language;
}
