import type { LocaleState } from "@/types/stores/locale-state";
import { create } from "zustand";

/**
 * Idioma escolhido na conta (sincronizado de /me/preferences). `null` = automático pelo idioma do
 * aparelho; não fica em localStorage porque a preferência persistente mora no backend e a detecção
 * do aparelho é refeita a cada carga.
 */
export const useLocaleStore = create<LocaleState>()((set) => ({
  preference: null,
  setLocalePreference: (preference) => set({ preference }),
}));
