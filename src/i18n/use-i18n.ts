import { useContext } from "react";

import { I18nContext } from "@/i18n/i18n-context";
import { translate } from "@/i18n/locale";
import type { MessageKey } from "@/types/i18n/message-key";

/**
 * Acesso aos textos da interface no idioma ativo. Sem o provedor (testes de componente isolados,
 * SSR de telas que não são do app) cai em pt-BR e no-op para trocar o idioma.
 */
export function useI18n() {
  const context = useContext(I18nContext);
  const locale = context?.locale ?? "pt-BR";
  return {
    locale,
    t: (key: MessageKey, params?: Record<string, string>) => translate(locale, key, params),
    setLocale: context?.setLocale ?? (() => {}),
  };
}
