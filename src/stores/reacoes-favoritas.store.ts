import type { ReacoesFavoritasState } from "@/types/stores/reacoes-favoritas-state";
import type { ReacoesFavoritasStorageState } from "@/types/stores/reacoes-favoritas-storage-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { FAVORITAS_MAX, ehTipoDeReacao, usarReacao } from "@/lib/reactions/favoritas";

/** A chave do `localStorage` onde ficam as últimas reações usadas (a mesma nas duas abas). */
export const REACOES_FAVORITAS_STORAGE_KEY = "enois-reacoes-favoritas";

/**
 * Traz as últimas reações guardadas para uma forma válida.
 *
 * Nada do que veio do navegador é confiável: o código tem de ser uma reação (`LIKE`, `HEART_PURPLE`),
 * sem repetir e no máximo `FAVORITAS_MAX`; o resto da lista é descartado e o excesso, cortado. Lista
 * vazia fica vazia: o compacto mostra o desenho do design system até a primeira reação usada.
 *
 * O formato antigo (`favoritas` + `escolheu`, da fileira escolhida à mão) não é lido: aquela lista
 * era a escolha, não o uso.
 */
function normalizar(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  const fileira: string[] = [];
  for (const item of valor) {
    if (ehTipoDeReacao(item) && !fileira.includes(item) && fileira.length < FAVORITAS_MAX) {
      fileira.push(item);
    }
  }
  return fileira;
}

export const useReacoesFavoritasStore = create<ReacoesFavoritasState>()(
  persist(
    (set) => ({
      ultimas: [],

      usar: (tipo: string) => set((s) => ({ ultimas: usarReacao(s.ultimas, tipo) })),
    }),
    {
      name: REACOES_FAVORITAS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): ReacoesFavoritasStorageState => ({ ultimas: s.ultimas }),
      merge: (guardado, atual) => {
        const valor = (guardado ?? {}) as ReacoesFavoritasStorageState;
        return { ...atual, ultimas: normalizar(valor.ultimas) };
      },
    },
  ),
);

/**
 * Traz as últimas reações guardadas para dentro do store.
 *
 * O store nasce sem ler o navegador (`skipHydration`) para desenhar sempre o mesmo HTML no servidor
 * e no primeiro render; a leitura acontece uma vez, depois da montagem, por quem monta o seletor.
 */
export function hidratarReacoesFavoritas(): Promise<void> {
  return Promise.resolve(useReacoesFavoritasStore.persist.rehydrate());
}
