import type { EdrawEnergy } from "./edraw-energy";
import type { EdrawPixel } from "./edraw-pixel";

export type EdrawPaintResult = {
  energy: EdrawEnergy;
  pixels: EdrawPixel[];
  alreadyApplied: boolean;
  unlockedAchievements: string[];
};
