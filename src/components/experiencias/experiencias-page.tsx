import { useEffect, useRef, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienciasResultStatus } from "@/types/experiencias/experiencias-result-status";
import {
  NaMosca,
  type NaMoscaRewardStatus,
  type NaMoscaRunResult,
} from "@rede-enois/design-system/domain";

import { experienciasApi } from "@/lib/api/experiencias";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

/** Resposta do servidor → estado visual do resgate da faísca diária. */
const REWARD_STATUS: Record<ExperienciasResultStatus, NaMoscaRewardStatus> = {
  GRANTED: "granted",
  ALREADY_CLAIMED: "already_claimed",
  BELOW_GOAL: "below_goal",
  INELIGIBLE: "ineligible",
};

/**
 * Container do hub /experiencias: busca as regras publicadas pelo servidor, guarda recorde/som
 * no aparelho e leva o resultado da partida ao contrato de faíscas. O jogo em si (motor, som,
 * arena e mensagens) mora no design system; aqui não há markup.
 */
export function ExperienciasPage() {
  const authenticated = useIsAuthenticated();
  const bestScore = useExperienciasStore((state) => state.best.na_mosca ?? 0);
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [reward, setReward] = useState<NaMoscaRewardStatus>("idle");
  const lastResult = useRef<NaMoscaRunResult | null>(null);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const rules = useQuery({
    queryKey: ["experiencias", "regras"],
    queryFn: () => experienciasApi.rules(),
    staleTime: 5 * 60_000,
  });
  const rule = rules.data?.games.find((game) => game.id === "na_mosca");

  const submit = useMutation({
    mutationFn: (result: NaMoscaRunResult) =>
      experienciasApi.submitResult({
        game: "na_mosca",
        score: result.score,
        durationMs: result.durationMs,
      }),
    onSuccess: (response) => setReward(REWARD_STATUS[response.status]),
    onError: () => setReward("error"),
  });

  function handleRunStarted() {
    lastResult.current = null;
    setReward("idle");
  }

  function handleRunFinished(result: NaMoscaRunResult) {
    lastResult.current = result;
    recordScore("na_mosca", result.score);
    if (!authenticated) {
      setReward("login");
      return;
    }
    setReward("pending");
    submit.mutate(result);
  }

  function handleRetryReward() {
    if (!authenticated) {
      setReward("login");
      return;
    }
    const result = lastResult.current;
    if (!result) {
      setReward("idle");
      return;
    }
    setReward("pending");
    submit.mutate(result);
  }

  return (
    <NaMosca
      loading={rules.isPending}
      loadError={rules.isError || (!rules.isPending && !rule)}
      onRetryLoad={() => void rules.refetch()}
      goal={rule?.goal ?? 0}
      rewardLabel={rule ? formatFaisca(rule.rewardMf) : ""}
      bestScore={bestScore}
      soundEnabled={soundEnabled}
      reward={reward}
      loginHref="/entrar"
      onToggleSound={() => setSoundEnabled(!soundEnabled)}
      onRunStarted={handleRunStarted}
      onRunFinished={handleRunFinished}
      onRetryReward={handleRetryReward}
    />
  );
}
