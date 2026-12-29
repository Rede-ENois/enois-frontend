import type { EdrawAchievement } from "./edraw-achievement";
import type { EdrawEnergy } from "./edraw-energy";

export type EdrawUserStats = {
  userId: string;
  username: string | null;
  name: string | null;
  energy: EdrawEnergy | null;
  pixelsPainted: number;
  pixelsKept: number;
  colors: number;
  chunks: number;
  rank: number;
  achievements: EdrawAchievement[];
};
