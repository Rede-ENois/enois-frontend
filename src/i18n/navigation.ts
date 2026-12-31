import { translate } from "@/i18n/locale";
import type { AppLocale } from "@/types/i18n/app-locale";
import type { MessageKey } from "@/types/i18n/message-key";

const navigationKeys: Record<string, MessageKey> = {
  "/feed": "navigation.items.feed",
  "/rede": "navigation.items.network",
  "/comunidades": "navigation.items.communities",
  "/mensagens": "navigation.items.messages",
  "/salvos": "navigation.items.saved",
  "/blogs": "navigation.items.blogs",
  "/figurinhas": "navigation.items.stickers",
  "/vagas": "navigation.items.jobs",
  "/empresas": "navigation.items.companies",
  "/mentoria": "navigation.items.mentoring",
  "/eventos": "navigation.items.events",
  "/grupos": "navigation.items.groups",
  "/par-de-estudo": "navigation.items.studyPairs",
  "/freelances": "navigation.items.freelances",
  "/servicos": "navigation.items.services",
  "/profissional": "navigation.items.professionalProfile",
  "/explorar": "navigation.items.explore",
};

/** Rótulo traduzido de uma entrada do menu principal; rotas sem chave mantêm o texto-base. */
export function navigationLabel(path: string, locale: AppLocale, fallback: string): string {
  const key = navigationKeys[path];
  return key ? translate(locale, key) : fallback;
}
