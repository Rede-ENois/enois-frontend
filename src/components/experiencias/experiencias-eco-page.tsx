import { texts } from "@/texts";
import { Eco, ExperienciasRanking } from "@rede-enois/design-system/domain";

import { useExperienciaSessao } from "./use-experiencia-sessao";

/** Página do jogo Eco: o erro devolve faíscas ao cofre; o container mapeia resposta e ranking. */
export function ExperienciasEcoPage() {
  const session = useExperienciaSessao("eco");
  return (
    <>
      <Eco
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
        gameTitle={texts.experiencias.jogos.eco.title}
        entries={session.ranking.entries}
        loading={session.ranking.loading}
        error={session.ranking.error}
        onRetry={session.ranking.retry}
      />
    </>
  );
}
