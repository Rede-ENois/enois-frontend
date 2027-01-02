import type { ExperienciasState } from "@/types/stores/experiencias-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Recordes locais e preferência de som das brincadeiras de /experiencias. */
let hydrationStarted = false;

/** Lê recorde e som guardados no aparelho depois da montagem (uma vez por carga da página). */
export function hydrateExperiencias(): void {
  if (hydrationStarted) return;
  hydrationStarted = true;
  void useExperienciasStore.persist.rehydrate();
}

export const useExperienciasStore = create<ExperienciasState>()(
  persist(
    (set) => ({
      best: {},
      favorites: [],
      history: [],
      soundEnabled: true,
      recordScore: (game, score) =>
        set((state) => ({
          best: {
            ...state.best,
            [game]: Math.max(state.best[game] ?? 0, score),
          },
        })),
      recordPlay: (game, score, playedAt = Date.now()) =>
        set((state) => ({
          history: [{ id: `${game}:${playedAt}`, game, score, playedAt }, ...state.history].slice(
            0,
            20,
          ),
        })),
      toggleFavorite: (game) =>
        set((state) => ({
          favorites: state.favorites.includes(game)
            ? state.favorites.filter((item) => item !== game)
            : [...state.favorites, game],
        })),
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
    }),
    {
      name: "enois-experiencias-v2",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        best: state.best,
        favorites: state.favorites,
        history: state.history,
        soundEnabled: state.soundEnabled,
      }),
      // O primeiro render (SSR e hidratação) nasce igual nos dois lados; o navegador é lido depois
      // da montagem, por hydrateExperiencias(), para não divergir o HTML do servidor.
      skipHydration: true,
    },
  ),
);
