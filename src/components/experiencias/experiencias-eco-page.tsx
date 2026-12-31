import { Eco } from "@rede-enois/design-system/domain";

import { useExperienciaSessao } from "./use-experiencia-sessao";

/** Página do jogo Eco: o erro devolve faíscas ao cofre; o container mapeia resposta e estados. */
export function ExperienciasEcoPage() {
  const session = useExperienciaSessao("eco");
  return (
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
  );
}
