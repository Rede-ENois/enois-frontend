import { texts } from "@/texts";
import type { ExperienciasGameFichaProps } from "@/types/experiencias/experiencias-game-ficha-props";
import { ExperienciasFicha } from "@rede-enois/design-system/domain";

/** Ficha do jogo: liga textos do jogo e regras da sessão à view do design system. */
export function ExperienciasGameFicha({
  game,
  goal,
  rewardLabel,
  lossPerMistakeLabel,
  lossFree,
}: ExperienciasGameFichaProps) {
  const info = texts.experiencias.jogos[game];
  const reward = goal > 0 ? texts.experiencias.cards.reward(rewardLabel, goal) : null;
  const risk = lossFree
    ? texts.experiencias.cards.noRisk
    : lossPerMistakeLabel
      ? texts.experiencias.cards.risk(lossPerMistakeLabel)
      : null;
  return (
    <ExperienciasFicha
      title={info.title}
      category={info.category}
      howToPlay={info.description}
      credits={texts.experiencias.ficha.credits}
      {...(reward ? { rewardLabel: reward } : {})}
      {...(risk ? { riskLabel: risk, riskFree: lossFree } : {})}
    />
  );
}
