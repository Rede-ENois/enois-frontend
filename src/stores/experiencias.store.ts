import type { ExperienciasState } from "@/types/stores/experiencias-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Recordes dos minigames de /experiencias, guardados neste aparelho. */
export const useExperienciasStore = create<ExperienciasState>()(
  persist(
    (set) => ({
      best: {},
      recordScore: (game, score) =>
        set((state) => ({
          best: {
            ...state.best,
            [game]: Math.max(state.best[game] ?? 0, score),
          },
        })),
    }),
    {
      name: "enois-experiencias",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ best: state.best }),
    },
  ),
);
