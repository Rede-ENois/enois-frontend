import { useCallback, useEffect, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useWordAnswerStore } from "@/stores/word-answer.store";
import type { WordAcheFacilState } from "@/types/application/daily-games/word-ache-facil-state";
import type { WordDoubleState } from "@/types/application/daily-games/word-double-state";
import {
  DailyWord as DailyWordView,
  type UserWordStats,
  WORD_LENGTH,
} from "@rede-enois/design-system/domain";

import { randomUUID } from "@/lib/api-client";
import { dailyWordsApi, previousChallengeDate } from "@/lib/api/daily-games";
import { dailyDateLabel, useDailyShare } from "@/lib/daily-share";

import { WordAcheFacilView } from "@/components/design-system/word-ache-facil-view";
import { WordDoubleView } from "@/components/design-system/word-double-view";
import { WordRankingName } from "@/components/design-system/word-ranking-name";

// ─── Estatísticas e Persistência Local ─────────────────────────────────────────

const STATS_STORAGE_KEY = "enois_wordle_stats_v1";
const TODAY_KEY = ["daily-games", "words", "today"] as const;
const WORD_PATTERN = /^[A-Z]{5}$/;
const ACHE_FACIL_PATTERN = /^[A-Z]{7}$/;

function loadWordStats(): UserWordStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // localStorage indisponivel (modo privado): comeca do zero.
  }
  return {
    played: 0,
    won: 0,
    currentStreak: 0,
    maxStreak: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
  };
}

function recordWordGame(won: boolean, attempts: number, date: string): UserWordStats {
  const current = loadWordStats();
  if (current.lastRecordedDate === date) return current;

  const next: UserWordStats = {
    played: current.played + 1,
    won: won ? current.won + 1 : current.won,
    currentStreak: won ? current.currentStreak + 1 : 0,
    maxStreak: won ? Math.max(current.maxStreak, current.currentStreak + 1) : current.maxStreak,
    distribution: {
      ...current.distribution,
      ...(won ? { [attempts]: (current.distribution[attempts] || 0) + 1 } : {}),
    },
    lastRecordedDate: date,
  };

  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // localStorage indisponivel (modo privado): a estatistica fica so na memoria.
  }
  return next;
}

function guessErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("vocabulario") || message.includes("INVALID_GUESS")) {
    return "Palavra não encontrada no dicionário.";
  }
  if (message.includes("GAME_FINISHED")) {
    return "O desafio já foi encerrado.";
  }
  if (message.includes("GUESS_ALREADY_USED")) {
    return "Você já usou essa palavra hoje.";
  }
  if (message.includes("INVALID_CHALLENGE_DATE")) {
    return "O desafio de ontem já saiu da retomada.";
  }
  if (
    message.toLowerCase().includes("failed to fetch") ||
    message.includes("internal_error") ||
    message.includes("HTTP 5")
  ) {
    return "Não foi possível falar com o servidor. Tente de novo em instantes.";
  }
  return message || "Não foi possível registrar o palpite.";
}

/**
 * O jogo das palavras do dia. O "start" é só da tela (não envia palpite); quando ele falha — ou
 * quando o palpite é recusado com o desafio ainda NOT_STARTED por outra aba — a tela mostra o
 * motivo do servidor em vez de ficar presa, e o retomar com o mesmo lugar de antes não abre uma
 * sessão nova.
 */
export function DailyWord() {
  const client = useQueryClient();
  const [showPrevious, setShowPrevious] = useState(false);
  const [draft, setDraft] = useState("");
  const [shakeRow, setShakeRow] = useState<number | null>(null);
  const [lastConfirmedRow, setLastConfirmedRow] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [stats, setStats] = useState<UserWordStats>(loadWordStats);
  const [doubleDraft, setDoubleDraft] = useState("");
  const [doubleLocalError, setDoubleLocalError] = useState<string | null>(null);
  const [acheFacilDraft, setAcheFacilDraft] = useState("");
  const [acheFacilLocalError, setAcheFacilLocalError] = useState<string | null>(null);
  const requestIdRef = useRef<string>(randomUUID());
  const doubleRequestIdRef = useRef<string>(randomUUID());
  const acheFacilRequestIdRef = useRef<string>(randomUUID());

  const today = useQuery({
    queryKey: TODAY_KEY,
    queryFn: () => dailyWordsApi.today(),
  });
  const previousDate = today.data ? previousChallengeDate(today.data.date) : undefined;
  const previous = useQuery({
    queryKey: ["daily-games", "words", "previous", previousDate],
    queryFn: () => dailyWordsApi.today(previousDate),
    enabled: Boolean(previousDate),
  });
  // O ranking acompanha o desafio exibido: hoje ou o de ontem (retomada), nunca o outro dia.
  const rankingDate = showPrevious ? previousDate : today.data?.date;
  const ranking = useQuery({
    queryKey: ["daily-games", "words", "leaderboard", rankingDate ?? "pending"],
    queryFn: () => dailyWordsApi.leaderboard(rankingDate),
    enabled: Boolean(rankingDate),
  });

  const state = showPrevious ? previous.data : today.data;
  const finished = state?.status === "WON" || state?.status === "LOST";

  // Ao perder, a resposta certa sai na mensagem de fim de jogo do próprio jogo (via override do
  // provedor); ao sair da tela ou trocar de desafio a resposta antiga não fica pendurada.
  const setLostWordAnswer = useWordAnswerStore((s) => s.setAnswer);
  const lostAnswer = state?.status === "LOST" && state.answer ? state.answer : null;
  useEffect(() => {
    setLostWordAnswer(lostAnswer);
    return () => setLostWordAnswer(null);
  }, [lostAnswer, setLostWordAnswer]);

  const doubleQuery = useQuery({
    queryKey: ["daily-games", "words", "double", state?.date],
    queryFn: () => dailyWordsApi.doubleToday(state!.date),
    enabled: Boolean(state?.date) && finished,
    retry: false,
  });

  const acheFacilQuery = useQuery({
    queryKey: ["daily-games", "words", "acheFacil", state?.date],
    queryFn: () => dailyWordsApi.acheFacilToday(state!.date),
    enabled: Boolean(state?.date) && finished,
    retry: false,
  });

  const start = useMutation({
    mutationFn: dailyWordsApi.start,
    onSuccess: (data) => {
      client.setQueryData(TODAY_KEY, data);
      setLocalError(null);
    },
    onError: (error) => setLocalError(guessErrorMessage(error)),
  });

  function triggerShake(row: number) {
    setShakeRow(row);
    window.setTimeout(() => setShakeRow(null), 600);
  }

  function showError(msg: string) {
    setLocalError(msg);
    window.setTimeout(() => setLocalError(null), 4000);
  }

  // Sem o "start" separado: um desafio NOT_STARTED já aceita o palpite, e é a recusa dele que
  // diz por que o jogo não abre (dicionário, data fora do prazo, servidor).
  const guess = useMutation({
    mutationFn: ({ word, requestId, date }: { word: string; requestId: string; date?: string }) =>
      dailyWordsApi.guess(word, requestId, date),
    onSuccess: (data, { date }) => {
      client.setQueryData(date ? ["daily-games", "words", "previous", date] : TODAY_KEY, data);
      if (date && date !== previousDate) return;
      if (date !== (showPrevious ? previousDate : undefined)) return;
      if (data.guesses.length > 0) setLastConfirmedRow(data.guesses.length - 1);
      setDraft("");
      requestIdRef.current = randomUUID();
      if (data.status === "WON" || data.status === "LOST") {
        void client.invalidateQueries({ queryKey: ["daily-games", "words", "leaderboard"] });
        const updated = recordWordGame(data.status === "WON", data.guesses.length, data.date);
        setStats(updated);
        window.setTimeout(() => setStatsOpen(true), 1200);
      }
    },
    onError: (error, { date }) => {
      if (date !== (showPrevious ? previousDate : undefined)) return;
      setLocalError(guessErrorMessage(error));
      triggerShake(state?.guesses.length ?? 0);
    },
  });

  const startDouble = useMutation({
    mutationFn: () => dailyWordsApi.startDouble(state?.date),
    onSuccess: (data) => {
      client.setQueryData(["daily-games", "words", "double", data.date], data);
      setDoubleDraft("");
      setDoubleLocalError(null);
    },
    onError: (error) => {
      setDoubleLocalError(
        error instanceof Error ? error.message : "Não foi possível iniciar o Dobrar aposta.",
      );
    },
  });

  const guessDouble = useMutation({
    mutationFn: ({ word, requestId, date }: { word: string; requestId: string; date?: string }) =>
      dailyWordsApi.guessDouble(word, requestId, date),
    onSuccess: (data, { date }) => {
      client.setQueryData(["daily-games", "words", "double", data.date], data);
      setDoubleDraft("");
      setDoubleLocalError(null);
      doubleRequestIdRef.current = randomUUID();
      if (data.status === "WON" || data.status === "LOST") {
        void client.invalidateQueries({ queryKey: ["daily-games", "words", "leaderboard"] });
        void client.invalidateQueries({ queryKey: ["daily-games", "words", "today"] });
        void client.invalidateQueries({
          queryKey: ["daily-games", "words", "acheFacil", date ?? state?.date],
        });
        if (date) {
          void client.invalidateQueries({ queryKey: ["daily-games", "words", "previous", date] });
        }
      }
    },
    onError: (error) => {
      setDoubleLocalError(
        error instanceof Error ? error.message : "Não foi possível registrar o palpite.",
      );
    },
  });

  const startAcheFacil = useMutation({
    mutationFn: () => dailyWordsApi.startAcheFacil(state?.date),
    onSuccess: (data) => {
      client.setQueryData(["daily-games", "words", "acheFacil", data.date], data);
      setAcheFacilDraft("");
      setAcheFacilLocalError(null);
    },
    onError: (error) => {
      setAcheFacilLocalError(
        error instanceof Error ? error.message : "Não foi possível iniciar o Ache Fácil.",
      );
    },
  });

  const guessAcheFacil = useMutation({
    mutationFn: ({ word, requestId, date }: { word: string; requestId: string; date?: string }) =>
      dailyWordsApi.guessAcheFacil(word, requestId, date),
    onSuccess: (data, { date }) => {
      client.setQueryData(["daily-games", "words", "acheFacil", data.date], data);
      setAcheFacilDraft("");
      setAcheFacilLocalError(null);
      acheFacilRequestIdRef.current = randomUUID();
      if (data.status === "WON" || data.status === "LOST") {
        void client.invalidateQueries({ queryKey: ["daily-games", "words", "leaderboard"] });
        void client.invalidateQueries({ queryKey: ["daily-games", "words", "today"] });
        void client.invalidateQueries({
          queryKey: ["daily-games", "words", "double", date ?? state?.date],
        });
      }
    },
    onError: (error) => {
      setAcheFacilLocalError(
        error instanceof Error ? error.message : "Não foi possível registrar o palpite.",
      );
    },
  });

  const handleAcheFacilKey = useCallback(
    (key: string) => {
      const acheState: WordAcheFacilState | undefined = acheFacilQuery.data;
      if (!acheState || acheState.status !== "IN_PROGRESS" || guessAcheFacil.isPending) return;
      setAcheFacilLocalError(null);
      if (key === "ENTER") {
        if (!ACHE_FACIL_PATTERN.test(acheFacilDraft)) {
          setAcheFacilLocalError("A palavra precisa ter 7 letras.");
          return;
        }
        guessAcheFacil.mutate({
          word: acheFacilDraft,
          requestId: acheFacilRequestIdRef.current,
          date: state?.date,
        });
        return;
      }
      if (key === "⌫") {
        setAcheFacilDraft((value) => value.slice(0, -1));
      } else if (/^[A-Z]$/.test(key)) {
        setAcheFacilDraft((value) => (value.length < 7 ? value + key : value));
      }
    },
    [acheFacilDraft, acheFacilQuery.data, guessAcheFacil, state?.date],
  );

  const handleDoubleKey = useCallback(
    (key: string) => {
      const doubleState: WordDoubleState | undefined = doubleQuery.data;
      if (!doubleState || doubleState.status !== "IN_PROGRESS" || guessDouble.isPending) return;
      setDoubleLocalError(null);
      if (key === "ENTER") {
        if (!WORD_PATTERN.test(doubleDraft)) {
          setDoubleLocalError("A palavra precisa ter 5 letras.");
          return;
        }
        guessDouble.mutate({
          word: doubleDraft,
          requestId: doubleRequestIdRef.current,
          date: state?.date,
        });
        return;
      }
      if (key === "⌫") {
        setDoubleDraft((value) => value.slice(0, -1));
      } else if (/^[A-Z]$/.test(key)) {
        setDoubleDraft((value) => (value.length < 5 ? value + key : value));
      }
    },
    [doubleDraft, doubleQuery.data, guessDouble, state?.date],
  );

  const submit = useCallback(() => {
    if (!state || state.status === "WON" || state.status === "LOST" || guess.isPending) return;
    // Afinar uma palavra inexistente não pode fechar a sessão da pessoa: só o primeiro palpite
    // válido abre o desafio (o `start`), e é o palpite que o segue.
    if (state.status === "NOT_STARTED") {
      if (!WORD_PATTERN.test(draft)) {
        showError("A palavra precisa ter 5 letras.");
        return;
      }
      setLocalError(null);
      start.mutate(undefined, {
        onSuccess: () => {
          if (!showPrevious) guess.mutate({ word: draft, requestId: requestIdRef.current });
        },
      });
      return;
    }
    if (draft.length < WORD_LENGTH) {
      showError("A palavra precisa ter 5 letras.");
      triggerShake(state.guesses.length);
      return;
    }
    setLocalError(null);
    guess.mutate({
      word: draft,
      requestId: requestIdRef.current,
      date: showPrevious ? previousDate : undefined,
    });
  }, [state, guess, start, draft, showPrevious, previousDate]);

  const handleKey = useCallback(
    (key: string) => {
      if (!state || state.status === "WON" || state.status === "LOST" || guess.isPending) return;
      setLocalError(null);
      if (key === "ENTER") {
        submit();
      } else if (key === "⌫") {
        setDraft((d) => d.slice(0, -1));
      } else if (/^[A-Z]$/.test(key)) {
        setDraft((d) => (d.length < WORD_LENGTH ? d + key : d));
      }
    },
    [state, guess.isPending, submit],
  );

  const confirmedGuesses = state?.guesses ?? [];

  const dailyShare = useDailyShare();
  const share = () => {
    if (!state || (state.status !== "WON" && state.status !== "LOST")) return;
    void dailyShare.share({
      game: "word",
      dateLabel: dailyDateLabel(state.date),
      won: state.status === "WON",
      marks: confirmedGuesses.map(({ marks }) => marks),
    });
  };

  return (
    <>
      <DailyWordView
        loading={showPrevious ? previous.isPending : today.isPending}
        loadError={showPrevious ? previous.isError : today.isError}
        onRetryLoad={() => void (showPrevious ? previous.refetch() : today.refetch())}
        canTogglePrevious={previous.data?.status === "IN_PROGRESS" || showPrevious}
        showPrevious={showPrevious}
        onTogglePrevious={() => {
          setShowPrevious(!showPrevious);
          setDraft("");
          setLastConfirmedRow(null);
          setLocalError(null);
          setDoubleDraft("");
          setDoubleLocalError(null);
          doubleRequestIdRef.current = randomUUID();
          setAcheFacilDraft("");
          setAcheFacilLocalError(null);
          acheFacilRequestIdRef.current = randomUUID();
        }}
        state={state}
        onStart={() => start.mutate()}
        startPending={start.isPending}
        startError={start.isError}
        draft={draft}
        shakeRow={shakeRow}
        lastConfirmedRow={lastConfirmedRow}
        localError={localError}
        guessPending={guess.isPending}
        onKey={handleKey}
        stats={stats}
        statsOpen={statsOpen}
        onStatsOpenChange={setStatsOpen}
        onShare={share}
        shareStatus={dailyShare.status}
        ranking={{
          loading: ranking.isPending,
          error: ranking.isError,
          onRetry: () => void ranking.refetch(),
          items: ranking.data?.items.map((item) => ({
            ...item,
            // O pacote publicado só desenha o nome como texto no link do ranking; para quem
            // dobrou a aposta, o nome vira o bloco com o selo dourado e as tentativas das duas
            // palavras logo abaixo dele.
            name: (item.doubled ? (
              <WordRankingName
                name={item.name}
                doubleAttemptsA={item.doubleAttemptsA}
                doubleAttemptsB={item.doubleAttemptsB}
              />
            ) : (
              item.name
            )) as unknown as string,
            href: `/perfil/${item.username}`,
          })),
        }}
      />
      {finished && (
        <WordDoubleView
          state={doubleQuery.data}
          loading={doubleQuery.isPending}
          error={doubleQuery.isError}
          onRetry={() => void doubleQuery.refetch()}
          onStart={() => {
            setDoubleLocalError(null);
            startDouble.mutate();
          }}
          startPending={startDouble.isPending}
          startError={startDouble.isError ? doubleLocalError : null}
          draft={doubleDraft}
          onKey={handleDoubleKey}
          guessPending={guessDouble.isPending}
          localError={doubleLocalError}
        />
      )}
      {finished && (
        <WordAcheFacilView
          state={acheFacilQuery.data}
          loading={acheFacilQuery.isPending}
          error={acheFacilQuery.isError}
          onRetry={() => void acheFacilQuery.refetch()}
          onStart={() => {
            setAcheFacilLocalError(null);
            startAcheFacil.mutate();
          }}
          startPending={startAcheFacil.isPending}
          startError={startAcheFacil.isError ? acheFacilLocalError : null}
          draft={acheFacilDraft}
          onKey={handleAcheFacilKey}
          guessPending={guessAcheFacil.isPending}
          localError={acheFacilLocalError}
        />
      )}
    </>
  );
}
