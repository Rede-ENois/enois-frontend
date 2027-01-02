import { texts } from "@/texts";
import { Balanca, ExperienciasPerfil, ExperienciasRanking } from "@rede-enois/design-system/domain";

import { ExperienciasGameFicha } from "./experiencias-game-ficha";
import { useExperienciaSessao } from "./use-experiencia-sessao";

/** Página do jogo Balança: equilibrar pesos com ganho e perda de faíscas e ranking. */
export function ExperienciasBalancaPage() {
  const session = useExperienciaSessao("balanca");
  return (
    <>
      <Balanca
        loading={session.loading}
        loadError={session.loadError}
        onRetryLoad={session.retryLoad}
        goal={session.goal}
        rewardLabel={session.rewardLabel}
        lossPerMistakeLabel={session.lossPerMistakeLabel}
        bestScore={session.bestScore}
        soundEnabled={session.soundEnabled}
        reward={session.reward}
        recordBonusLabel={session.recordBonusLabel}
        loss={session.loss}
        loginHref={session.loginHref}
        backHref="/experiencias"
        onToggleSound={session.toggleSound}
        onRunStarted={session.handleRunStarted}
        onRunFinished={session.handleRunFinished}
        onRetryReward={session.handleRetryReward}
      />
      <ExperienciasRanking
        gameTitle={texts.experiencias.jogos.balanca.title}
        entries={session.ranking.entries}
        loading={session.ranking.loading}
        error={session.ranking.error}
        onRetry={session.ranking.retry}
      />
      <ExperienciasPerfil
        gameTitle={texts.experiencias.jogos.balanca.title}
        authenticated={session.perfil.authenticated}
        loading={session.perfil.loading}
        error={session.perfil.error}
        onRetry={session.perfil.retry}
        loginHref={session.loginHref}
        streakDays={session.perfil.streakDays}
        longestStreak={session.perfil.longestStreak}
        playedToday={session.perfil.playedToday}
        bestScore={session.perfil.bestScore}
        rank={session.perfil.rank}
      />
      <ExperienciasGameFicha
        game="balanca"
        goal={session.goal}
        rewardLabel={session.rewardLabel}
        lossPerMistakeLabel={session.lossPerMistakeLabel}
        lossFree={session.lossFree}
      />
    </>
  );
}
