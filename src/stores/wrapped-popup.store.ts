import type { WrappedPopupState } from "@/types/stores/wrapped-popup-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** A chave do `localStorage` onde ficam os anos do Wrapped que a pessoa já fechou. */
export const WRAPPED_POPUP_STORAGE_KEY = "enois-wrapped-popup";

/**
 * Os anos do popup do Énóis Wrapped já fechados: fechado uma vez, o popup daquele ano não volta
 * neste navegador. O storage é editável à mão e sobrevive a versões antigas, então o que veio dele
 * só vale se for uma lista de anos inteiros.
 */
function normalizar(valor: unknown): number[] {
  const dados = (valor && typeof valor === "object" ? valor : {}) as { fechados?: unknown };
  if (!Array.isArray(dados.fechados)) return [];
  return dados.fechados.filter(
    (ano): ano is number =>
      typeof ano === "number" && Number.isInteger(ano) && ano >= 2000 && ano <= 2100,
  );
}

export const useWrappedPopupStore = create<WrappedPopupState>()(
  persist(
    (set) => ({
      fechados: [],
      fechar: (ano: number) =>
        set((estado) => ({
          fechados: estado.fechados.includes(ano) ? estado.fechados : [...estado.fechados, ano],
        })),
    }),
    {
      name: WRAPPED_POPUP_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (estado) => ({ fechados: estado.fechados }),
      merge: (persistido, atual) => ({
        ...atual,
        fechados: normalizar(persistido),
      }),
    },
  ),
);
