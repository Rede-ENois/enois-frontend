import { useEffect, useRef, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";
import type { ExperienciasResultStatus } from "@/types/experiencias/experiencias-result-status";
import type { ExperienciasRewardStatus } from "@/types/experiencias/experiencias-reward-status";
import type { ExperienciasRunPayload } from "@/types/experiencias/experiencias-run-payload";
import type { EcoLossState } from "@rede-enois/design-system/domain";

import { randomUUID } from "@/lib/api-client";
import { experienciasApi } from "@/lib/api/experiencias";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";

/** Resposta do servidor → estado visual do resgate da faísca diária. */
const REWARD_STATUS: Record<ExperienciasResultStatus, ExperienciasRewardStatus> = {
  GRANTED: "granted",
  ALREADY_CLAIMED: "already_claimed",
  BELOW_GOAL: "below_goal",
  INELIGIBLE: "ineligible",
};

/**
 * Sessão compartilhada pelos jogos de /experiencias: regras do servidor, recorde/som locais,
 * envio do resultado (com rodada idempotente) e estados de recompensa e de perda em faíscas.
 */
export function useExperienciaSessao(game: ExperienciasGameId) {
  const authenticated = useIsAuthenticated();
  const bestScore = useExperienciasStore((state) => state.best[game] ?? 0);
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [reward, setReward] = useState<ExperienciasRewardStatus>("idle");
  const [loss, setLoss] = useState<EcoLossState>({ status: "idle" });
  const lastRunRef = useRef<ExperienciasRunPayload | null>(null);
  const runIdRef = useRef<string>("");

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const rules = useQuery({
    queryKey: ["experiencias", "regras"],
    queryFn: () => experienciasApi.rules(),
    staleTime: 5 * 60_000,
  });
  const rule = rules.data?.games.find((item) => item.id === game);

  const submit = useMutation({
    mutationFn: (payload: ExperienciasRunPayload) =>
      experienciasApi.submitResult({
        game,
        score: payload.score,
        durationMs: payload.durationMs,
        mistakes: payload.mistakes,
        runId: payload.runId,
      }),
    onSuccess: (response, payload) => {
      if (payload.runId !== runIdRef.current) return;
      setReward(REWARD_STATUS[response.status]);
      const lost = response.lostMf ?? 0;
      if (lost > 0) {
        setLoss({ status: "charged", amountLabel: formatFaisca(lost) });
      } else if (payload.mistakes > 0) {
        setLoss({ status: "empty" });
      } else {
        setLoss({ status: "idle" });
      }
    },
    onError: (_error, payload) => {
      if (payload.runId !== runIdRef.current) return;
      setReward("error");
      setLoss({ status: "error" });
    },
  });

  function handleRunStarted() {
    lastRunRef.current = null;
    runIdRef.current = randomUUID();
    setReward("idle");
    setLoss({ status: "idle" });
  }

  function handleRunFinished(result: { score: number; durationMs: number; mistakes?: number }) {
    const payload: ExperienciasRunPayload = {
      score: result.score,
      durationMs: result.durationMs,
      mistakes: result.mistakes ?? 0,
      runId: runIdRef.current || randomUUID(),
    };
    runIdRef.current = payload.runId;
    lastRunRef.current = payload;
    recordScore(game, result.score);
    if (!authenticated) {
      setReward("login");
      setLoss({ status: "idle" });
      return;
    }
    setReward("pending");
    setLoss(payload.mistakes > 0 ? { status: "pending" } : { status: "idle" });
    submit.mutate(payload);
  }

  function handleRetryReward() {
    if (!authenticated) {
      setReward("login");
      setLoss({ status: "idle" });
      return;
    }
    const payload = lastRunRef.current;
    if (!payload) {
      setReward("idle");
      setLoss({ status: "idle" });
      return;
    }
    setReward("pending");
    setLoss(payload.mistakes > 0 ? { status: "pending" } : { status: "idle" });
    submit.mutate(payload);
  }

  return {
    loading: rules.isPending,
    loadError: rules.isError || (!rules.isPending && !rule),
    retryLoad: () => void rules.refetch(),
    goal: rule?.goal ?? 0,
    rewardLabel: rule ? formatFaisca(rule.rewardMf) : "",
    lossPerMistakeLabel: rule ? formatFaisca(rule.lossPerMistakeMf) : "",
    bestScore,
    soundEnabled,
    reward,
    loss,
    loginHref: "/entrar",
    toggleSound: () => setSoundEnabled(!soundEnabled),
    handleRunStarted,
    handleRunFinished,
    handleRetryReward,
  };
}
