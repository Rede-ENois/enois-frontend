import { texts } from "@/texts";
import { ExperienciasRanking, Ritmo } from "@rede-enois/design-system/domain";

import { useExperienciaSessao } from "./use-experiencia-sessao";

/** Página do jogo Ritmo: faixas na batida com ganho e perda de faíscas e ranking. */
export function ExperienciasRitmoPage() {
  const session = useExperienciaSessao("ritmo");
  return (
    <>
      <Ritmo
        loading={session.loading}
        loadError={session.loadError}
        onRetryLoad={session.retryLoad}
        goal={session.goal}
        rewardLabel={session.rewardLabel}
        lossPerMistakeLabel={session.lossPerMistakeLabel}
        bestScore={session.bestScore}
        soundEnabled={session.soundEnabled}
        reward={session.reward}
        loss={session.loss}
        loginHref={session.loginHref}
        backHref="/experiencias"
        onToggleSound={session.toggleSound}
        onRunStarted={session.handleRunStarted}
        onRunFinished={session.handleRunFinished}
        onRetryReward={session.handleRetryReward}
      />
      <ExperienciasRanking
        gameTitle={texts.experiencias.jogos.ritmo.title}
        entries={session.ranking.entries}
        loading={session.ranking.loading}
        error={session.ranking.error}
        onRetry={session.ranking.retry}
      />
    </>
  );
}
