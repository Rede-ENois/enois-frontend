import type { MarketplacePalette } from "@/types/application/marketplace/marketplace-palette";

const FALLBACK: MarketplacePalette = {
  bg: "#17121f",
  surface: "#231b31",
  border: "#3b2d52",
  primary: "#ac8bea",
  strong: "#f4f0fa",
  subtle: "#b9aecb",
};

/** Cores reais do pacote do tema; JSON inválido ou pacote antigo cai na paleta neutra. */
export function paletteOf(packageJson: string): MarketplacePalette {
  try {
    const palette = JSON.parse(packageJson).palette ?? {};
    return {
      bg: palette.background ?? FALLBACK.bg,
      surface: palette.surface ?? FALLBACK.surface,
      border: palette.border ?? FALLBACK.border,
      primary: palette.primary ?? FALLBACK.primary,
      strong: palette.text?.strong ?? FALLBACK.strong,
      subtle: palette.text?.subtle ?? FALLBACK.subtle,
    };
  } catch {
    return FALLBACK;
  }
}
