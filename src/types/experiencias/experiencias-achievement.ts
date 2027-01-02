/** Estado de uma conquista compartilhada devolvido pelo servidor. */
export type ExperienciasAchievement = {
  code: string;
  unlocked: boolean;
  achievedAt: number | null;
};
