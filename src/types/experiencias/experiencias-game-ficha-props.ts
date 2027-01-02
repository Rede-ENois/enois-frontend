import type { ExperienciasGameId } from "./experiencias-game-id";

/** Props do wrapper da ficha do jogo (dados da sessão + textos do app). */
export type ExperienciasGameFichaProps = {
  game: ExperienciasGameId;
  goal: number;
  rewardLabel: string;
  lossPerMistakeLabel: string;
  lossFree: boolean;
};
