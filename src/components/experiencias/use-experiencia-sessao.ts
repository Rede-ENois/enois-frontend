import { useEffect, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { hydrateExperiencias, useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";
import type { ExperienciasResultStatus } from "@/types/experiencias/experiencias-result-status";
import type { ExperienciasRewardStatus } from "@/types/experiencias/experiencias-reward-status";
import type { ExperienciasRunPayload } from "@/types/experiencias/experiencias-run-payload";
import type { ExperienciasRunStartResponse } from "@/types/experiencias/experiencias-run-start-response";
import type { EcoLossState } from "@rede-enois/design-system/domain";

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
 * ranking público, abertura de rodada antes de jogar e envio do resultado (com rodada idempotente)
 * com os estados de recompensa e de perda em faíscas.
 */
export function useExperienciaSessao(game: ExperienciasGameId) {
  const queryClient = useQueryClient();
  const authenticated = useIsAuthenticated();
  const bestScore = useExperienciasStore((state) => state.best[game] ?? 0);
  const soundEnabled = useExperienciasStore((state) => state.soundEnabled);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  const recordPlay = useExperienciasStore((state) => state.recordPlay);
  const setSoundEnabled = useExperienciasStore((state) => state.setSoundEnabled);
  const [reward, setReward] = useState<ExperienciasRewardStatus>("idle");
  const [loss, setLoss] = useState<EcoLossState>({ status: "idle" });
  const [recordBonusLabel, setRecordBonusLabel] = useState<string | null>(null);
  const runPromiseRef = useRef<Promise<ExperienciasRunStartResponse> | null>(null);
  const epochRef = useRef(0);
  const lastRawRef = useRef<{ score: number; durationMs: number; mistakes: number } | null>(null);
  const lastPayloadRef = useRef<ExperienciasRunPayload | null>(null);

  useEffect(() => {
    hydrateExperiencias();
  }, []);

  const rules = useQuery({
    queryKey: ["experiencias", "regras"],
    queryFn: () => experienciasApi.rules(),
    staleTime: 5 * 60_000,
  });
  const rule = rules.data?.games.find((item) => item.id === game);

  const ranking = useQuery({
    queryKey: ["experiencias", "ranking", game],
    queryFn: () => experienciasApi.ranking(game),
    staleTime: 30_000,
  });

  const profile = useQuery({
    queryKey: ["experiencias", "perfil"],
    queryFn: () => experienciasApi.profile(),
    enabled: authenticated,
    staleTime: 30_000,
  });
  const gameProfile = profile.data?.games.find((item) => item.id === game);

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
      if (payload.runId !== lastPayloadRef.current?.runId) return;
      setReward(REWARD_STATUS[response.status]);
      if (typeof response.bestScore === "number") {
        recordScore(game, response.bestScore);
      }
      const lost = response.lostMf ?? 0;
      if (response.lossWaived) {
        setLoss({ status: "waived" });
      } else if (lost > 0) {
        setLoss({ status: "charged", amountLabel: formatFaisca(lost) });
      } else if (payload.mistakes > 0) {
        setLoss({ status: "empty" });
      } else {
        setLoss({ status: "idle" });
      }
      const bonusMf = response.recordBonusMf ?? 0;
      setRecordBonusLabel(bonusMf > 0 ? formatFaisca(bonusMf) : null);
      void queryClient.invalidateQueries({ queryKey: ["experiencias", "ranking", game] });
      void queryClient.invalidateQueries({ queryKey: ["experiencias", "perfil"] });
      void queryClient.invalidateQueries({ queryKey: ["carteira"] });
      void queryClient.invalidateQueries({ queryKey: ["experiencias", "conquistas"] });
    },
    onError: (_error, payload) => {
      if (payload.runId !== lastPayloadRef.current?.runId) return;
      setReward("error");
      setLoss({ status: "error" });
      setRecordBonusLabel(null);
    },
  });

  function beginRun(): Promise<ExperienciasRunStartResponse> {
    if (!runPromiseRef.current) {
      const request = experienciasApi.startRun(game);
      runPromiseRef.current = request;
      void request.catch(() => {
        if (runPromiseRef.current === request) runPromiseRef.current = null;
      });
    }
    return runPromiseRef.current;
  }

  /** Abre a rodada no servidor antes de liberar o início da partida (só para quem tem sessão). */
  function handleRunStarted(): Promise<void> | void {
    lastRawRef.current = null;
    lastPayloadRef.current = null;
    runPromiseRef.current = null;
    epochRef.current += 1;
    setReward("idle");
    setLoss({ status: "idle" });
    setRecordBonusLabel(null);
    if (!authenticated) return;
    return beginRun().then(() => undefined);
  }

  function handleRunFinished(result: { score: number; durationMs: number; mistakes?: number }) {
    const alreadyRecorded = lastRawRef.current === result;
    const raw = {
      score: result.score,
      durationMs: result.durationMs,
      mistakes: result.mistakes ?? 0,
    };
    lastRawRef.current = raw;
    recordScore(game, raw.score);
    if (!alreadyRecorded) recordPlay(game, raw.score);
    if (!authenticated) {
      setReward("login");
      setLoss({ status: "idle" });
      setRecordBonusLabel(null);
      return;
    }
    setReward("pending");
    setLoss(raw.mistakes > 0 ? { status: "pending" } : { status: "idle" });
    setRecordBonusLabel(null);
    const epoch = epochRef.current;
    void beginRun()
      .then((run) => {
        if (epoch !== epochRef.current) return;
        const payload: ExperienciasRunPayload = { ...raw, runId: run.runId };
        lastPayloadRef.current = payload;
        submit.mutate(payload);
      })
      .catch(() => {
        if (epoch !== epochRef.current) return;
        setReward("error");
        setLoss({ status: "error" });
        setRecordBonusLabel(null);
      });
  }

  function handleRetryReward() {
    if (!authenticated) {
      setReward("login");
      setLoss({ status: "idle" });
      setRecordBonusLabel(null);
      return;
    }
    const payload = lastPayloadRef.current;
    if (payload) {
      setReward("pending");
      setLoss(payload.mistakes > 0 ? { status: "pending" } : { status: "idle" });
      setRecordBonusLabel(null);
      submit.mutate(payload);
      return;
    }
    const raw = lastRawRef.current;
    if (raw) {
      handleRunFinished(raw);
      return;
    }
    setReward("idle");
    setLoss({ status: "idle" });
    setRecordBonusLabel(null);
  }

  return {
    loading: rules.isPending,
    loadError: rules.isError || (!rules.isPending && !rule),
    retryLoad: () => void rules.refetch(),
    goal: rule?.goal ?? 0,
    rewardLabel: rule ? formatFaisca(rule.rewardMf) : "",
    lossPerMistakeLabel: rule ? formatFaisca(rule.lossPerMistakeMf) : "",
    lossFree: rule ? rule.lossPerMistakeMf <= 0 : false,
    bestScore,
    soundEnabled,
    reward,
    loss,
    recordBonusLabel,
    loginHref: "/entrar",
    toggleSound: () => setSoundEnabled(!soundEnabled),
    handleRunStarted,
    handleRunFinished,
    handleRetryReward,
    ranking: {
      entries: ranking.data?.entries ?? [],
      loading: ranking.isPending,
      error: ranking.isError,
      retry: () => void ranking.refetch(),
    },
    perfil: {
      authenticated,
      loading: authenticated && profile.isPending,
      error: authenticated && profile.isError,
      retry: () => void profile.refetch(),
      streakDays: profile.data?.streakDays ?? 0,
      longestStreak: profile.data?.longestStreak ?? 0,
      playedToday: profile.data?.playedToday ?? false,
      bestScore: gameProfile?.bestScore ?? 0,
      rank: gameProfile?.rank ?? 0,
    },
  };
}
