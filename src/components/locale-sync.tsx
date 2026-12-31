import { useEffect } from "react";

import { normalizeAppLocale } from "@/i18n/locale";
import { useLocaleStore } from "@/stores/locale.store";

import { useIsAuthenticated } from "@/lib/use-auth";
import { usePersonalization } from "@/lib/use-personalization";

/**
 * Espelha o `preferredLocale` da conta no idioma da interface. A conta é a fonte de verdade
 * (`null` = automático pelo aparelho); a gravação nas configurações atualiza o cache de
 * personalização e este efeito aplica o novo idioma na hora.
 */
export function LocaleSync() {
  const authenticated = useIsAuthenticated();
  const { data, isSuccess } = usePersonalization();
  const setLocalePreference = useLocaleStore((state) => state.setLocalePreference);
  const preferred = data?.preferredLocale ?? null;

  useEffect(() => {
    if (!authenticated) {
      setLocalePreference(null);
      return;
    }
    if (!isSuccess) return;
    setLocalePreference(normalizeAppLocale(preferred));
  }, [authenticated, isSuccess, preferred, setLocalePreference]);

  return null;
}
