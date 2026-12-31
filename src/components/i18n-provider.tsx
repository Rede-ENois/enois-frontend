import { type ReactNode, useEffect, useState } from "react";

import { I18nContext } from "@/i18n/i18n-context";
import { detectDeviceLocale, translate } from "@/i18n/locale";
import { useLocaleStore } from "@/stores/locale.store";
import type { AppLocale } from "@/types/i18n/app-locale";
import type { MessageKey } from "@/types/i18n/message-key";

/**
 * Idioma da interface: a preferência da conta vence; sem ela, vale o idioma do aparelho. O
 * primeiro render é sempre pt-BR (igual ao HTML do servidor) e a detecção entra logo depois da
 * montagem, evitando divergência de hidratação. As traduções vêm de catálogos estáticos
 * (feitos no desenvolvimento) — nenhum texto de UI é traduzido em tempo de execução.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const preference = useLocaleStore((state) => state.preference);
  const setLocale = useLocaleStore((state) => state.setLocalePreference);
  const [deviceLocale, setDeviceLocale] = useState<AppLocale>("pt-BR");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDeviceLocale(detectDeviceLocale());
    setMounted(true);
  }, []);

  const locale = mounted ? (preference ?? deviceLocale) : "pt-BR";

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  return (
    <I18nContext.Provider
      value={{
        locale,
        t: (key: MessageKey, params?: Record<string, string>) => translate(locale, key, params),
        setLocale,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}
