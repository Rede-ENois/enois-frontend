import { texts } from "@/texts";
import { Empilha, ExperienciasRanking } from "@rede-enois/design-system/domain";

import { useExperienciaSessao } from "./use-experiencia-sessao";

/** Página do jogo Empilha: torre de timing com ganho e perda de faíscas e ranking. */
export function ExperienciasEmpilhaPage() {
  const session = useExperienciaSessao("empilha");
  return (
    <>
      <Empilha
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
        gameTitle={texts.experiencias.jogos.empilha.title}
        entries={session.ranking.entries}
        loading={session.ranking.loading}
        error={session.ranking.error}
        onRetry={session.ranking.retry}
      />
    </>
  );
}
