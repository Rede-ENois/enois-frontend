import type { EdrawPaletteState } from "@/types/stores/edraw-palette-state";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

const HEX = /^#[0-9A-F]{6}$/;

/** Cores personalizadas do Édraw salvas neste aparelho (máximo 16). */
export const useEdrawPaletteStore = create<EdrawPaletteState>()(
  persist(
    (set) => ({
      customColors: [],
      addColor: (raw) =>
        set((state) => {
          const color = raw.toUpperCase();
          if (
            !HEX.test(color) ||
            state.customColors.includes(color) ||
            state.customColors.length >= 16
          ) {
            return state;
          }
          return { customColors: [...state.customColors, color] };
        }),
      removeColor: (raw) =>
        set((state) => ({
          customColors: state.customColors.filter((color) => color !== raw.toUpperCase()),
        })),
    }),
    {
      name: "enois-edraw-palette",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ customColors: state.customColors }),
    },
  ),
);
