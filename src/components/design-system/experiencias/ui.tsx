import { useEffect, useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienceRankingEntry } from "@/types/application/experiencias/experience-ranking-entry";
import type { ExperienciaReward } from "@/types/application/experiencias/experiencia-reward";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import type { GameStat } from "@/types/components/experiencias/game-stat";
import { Button } from "@rede-enois/design-system/ui";
import type { LucideIcon } from "lucide-react";
import {
  ChevronLeft,
  CircleHelp,
  Heart,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
} from "lucide-react";

import { experienciasApi } from "@/lib/api/experiencias";
import { ICONES_JOGOS } from "@/lib/experiencias/icones";
import { formatFaisca } from "@/lib/faisca";
import { useIsAuthenticated } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

export function StatChip({ label, value, icon: Icon, tone = "default" }: GameStat) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs",
        tone === "danger"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : tone === "success"
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            : tone === "accent"
              ? "border-primary/40 bg-primary-soft text-primary-text"
              : "border-border-soft bg-surface-2/80 text-text-strong",
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
      <span className="text-text-subtle">{label}</span>

      <span className="font-bold tabular-nums">{value}</span>
    </div>
  );
}

export function Lives({ total, current }: { total: number; current: number }) {
  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${Math.max(0, current)} de ${total} vidas`}
    >
      {Array.from({ length: total }, (_, index) => (
        <Heart
          key={index}
          className={cn(
            "h-4 w-4 transition-all",
            index < current
              ? "scale-100 fill-rose-500 text-rose-500"
              : "scale-90 text-border-strong opacity-60",
          )}
        />
      ))}
    </div>
  );
}

export function Meter({
  value,
  max,
  tone = "primary",
  className,
}: {
  value: number;
  max: number;
  tone?: "primary" | "danger" | "success" | "warning";
  className?: string;
}) {
  const percent = Math.max(0, Math.min(100, max <= 0 ? 0 : (value / max) * 100));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div
        className={cn(
          "h-full rounded-full transition-all duration-200",
          tone === "danger"
            ? "bg-rose-500"
            : tone === "success"
              ? "bg-emerald-500"
              : tone === "warning"
                ? "bg-amber-500"
                : "bg-primary",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function GameFrame({
  title,
  tagline,
  icon: Icon,
  onExit,
  stats,
  accent = "from-violet-500/20 via-transparent to-fuchsia-500/10",
  children,
}: {
  title: string;
  tagline: string;
  icon: LucideIcon;
  onExit: () => void;
  stats?: React.ReactNode;
  accent?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-border-soft bg-surface-card shadow-xl"
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-br opacity-90",
          accent,
        )}
      />

      <header className="relative flex flex-wrap items-center gap-3 border-b border-border-soft px-4 py-3 sm:px-6">
        <Button
          variant="outline"
          size="sm"
          className="w-auto rounded-full px-3"
          onClick={onExit}
          aria-label="Voltar às experiências"
        >
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </Button>

        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-text shadow-inner">
            <Icon className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold leading-tight text-text-strong sm:text-xl">
              {title}
            </h2>

            <p className="truncate text-xs text-text-subtle">{tagline}</p>
          </div>
        </div>
        {stats ? (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{stats}</div>
        ) : null}
      </header>

      <div className="relative p-4 sm:p-6">{children}</div>
    </section>
  );
}

export function IntroPanel({
  gameId,
  objective,
  rules,
  onStart,
  startLabel = "Começar",
  children,
}: {
  gameId: ExperienciasGameId;
  emoji?: string;
  objective: string;
  rules: string[];
  onStart: () => void;
  startLabel?: string;
  children?: React.ReactNode;
}) {
  const IconeJogo = ICONES_JOGOS[gameId];
  const best = useExperienciasStore((state) => state.best[gameId] ?? 0);
  const rewards = useQuery({
    queryKey: ["experiencias", "rewards"],
    queryFn: () => experienciasApi.rewards(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const rewardHint = rewards.data?.tiers[0]
    ? `Meta atingida rende ${formatFaisca(rewards.data.tiers[0].amount)} por jogo, 1× ao dia.`
    : undefined;
  return (
    <div className="exp-slide mx-auto max-w-2xl space-y-5 py-2">
      <div className="flex items-center gap-4">
        <span className="exp-float grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-primary-soft text-primary-text shadow-inner">
          <IconeJogo className="h-10 w-10" />
        </span>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-text">
            Seu objetivo
          </p>

          <p className="mt-1 text-lg font-semibold leading-snug text-text-strong">{objective}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border-soft bg-surface-2/70 p-4">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-subtle">
          <CircleHelp className="h-4 w-4" /> Como jogar
        </p>

        <ul className="mt-2 space-y-2 text-sm text-text-strong">
          {rules.map((rule) => (
            <li key={rule} className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />

              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>
      {children}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          {best > 0 ? (
            <p className="flex items-center gap-1.5 text-sm text-text-subtle">
              <Trophy className="h-4 w-4 text-amber-500" /> Seu recorde:{" "}
              <strong className="text-text-strong">{best} pts</strong>
            </p>
          ) : (
            <p className="text-sm text-text-subtle">Sem recorde ainda. Faça história!</p>
          )}
          {rewardHint ? (
            <p className="flex items-center gap-1.5 text-xs text-text-subtle">
              <Sparkles className="h-3.5 w-3.5 text-primary-text" /> {rewardHint}
            </p>
          ) : null}
        </div>

        <Button size="lg" className="w-auto rounded-full px-8 text-base" onClick={onStart}>
          {startLabel}
        </Button>
      </div>
    </div>
  );
}

function ShareButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "Experiências do Énóis", text });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // compartilhamento cancelado
    }
  };
  return (
    <Button
      variant="outline"
      size="sm"
      className="w-auto rounded-full"
      onClick={() => void share()}
    >
      <Share2 className="h-4 w-4" />
      {copied ? "Copiado!" : "Compartilhar"}
    </Button>
  );
}

function RewardLine({ reward, loading }: { reward?: ExperienciaReward; loading: boolean }) {
  if (loading) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-text-subtle">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Validando pontuação no servidor...
      </p>
    );
  }
  if (!reward) {
    return (
      <p className="text-xs text-text-subtle">
        Entre na sua conta para salvar o recorde no ranking e receber faíscas.
      </p>
    );
  }
  if (reward.status === "GRANTED") {
    return (
      <div className="exp-pop flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-600 dark:text-amber-300">
        <Sparkles className="h-4 w-4" /> Você ganhou {formatFaisca(reward.amount)}!
      </div>
    );
  }
  if (reward.status === "ALREADY_CLAIMED") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-text-subtle">
        <Sparkles className="h-3.5 w-3.5" /> A recompensa deste jogo hoje já foi resgatada.
      </p>
    );
  }
  if (reward.status === "BELOW_GOAL") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-text-subtle">
        <Sparkles className="h-3.5 w-3.5" /> Pontuação abaixo da meta de recompensa deste jogo.
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-xs text-text-subtle">
      <Sparkles className="h-3.5 w-3.5" /> As faíscas dos jogos são para contas verificadas com mais
      de 7 dias.
    </p>
  );
}

export function ResultPanel({
  gameId,
  title,
  score,
  headline,
  detail,
  won,
  breakdown,
  shareText,
  onReplay,
  onExit,
  children,
}: {
  gameId: ExperienciasGameId;
  title: string;
  emoji?: string;
  score: number;
  headline: string;
  detail?: string;
  won: boolean;
  breakdown?: { label: string; value: string }[];
  shareText: string;
  onReplay: () => void;
  onExit: () => void;
  children?: React.ReactNode;
}) {
  const IconeJogo = ICONES_JOGOS[gameId];
  const storedBest = useExperienciasStore((state) => state.best[gameId] ?? 0);
  const recordScore = useExperienciasStore((state) => state.recordScore);
  const authenticated = useIsAuthenticated();
  const [submitFinished, setSubmitFinished] = useState(false);
  const [reward, setReward] = useState<ExperienciaReward | undefined>(undefined);
  const [serverBest, setServerBest] = useState<number | undefined>(undefined);
  const [ranking, setRanking] = useState<ExperienceRankingEntry[]>([]);
  const started = useRef(false);
  const sent = useRef(false);
  const [previousBest] = useState(storedBest);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      recordScore(gameId, score);
    }
    if (!authenticated || sent.current) return;
    sent.current = true;
    void experienciasApi
      .leaderboard(gameId)
      .then((result) => setRanking(result.items.slice(0, 5)))
      .catch(() => undefined);
    void experienciasApi
      .submitScore(gameId, score)
      .then((result) => {
        setReward(result.reward);
        setServerBest(result.bestScore);
      })
      .catch(() => undefined)
      .finally(() => setSubmitFinished(true));
  }, [authenticated, gameId, recordScore, score]);

  const newRecord = score > previousBest && score > 0;

  return (
    <div className="exp-slide mx-auto max-w-2xl space-y-5 py-2">
      <div
        className={cn(
          "relative overflow-hidden rounded-3xl border p-5 text-center sm:p-6",
          won
            ? "border-emerald-500/40 bg-gradient-to-br from-emerald-500/15 via-surface-2 to-primary/10"
            : "border-border-soft bg-surface-2/70",
        )}
      >
        <div
          className={cn(
            "exp-pop mx-auto grid h-16 w-16 place-items-center rounded-2xl shadow",
            won
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-surface-card text-text-strong",
          )}
        >
          <IconeJogo className="h-8 w-8" />
        </div>

        <p className="mt-3 text-sm font-medium text-text-subtle">{title}</p>

        <h3 className="mt-1 text-2xl font-extrabold text-text-strong">{headline}</h3>
        {detail ? <p className="mt-1 text-sm text-text-subtle">{detail}</p> : null}
        <div className="mt-4 flex flex-wrap items-end justify-center gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-text-subtle">Pontuação</p>

            <p className="text-4xl font-black tabular-nums text-text-strong">{score}</p>
          </div>

          <div className="pb-1">
            {newRecord ? (
              <span className="exp-pop inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-300">
                <Trophy className="h-3.5 w-3.5" /> Novo recorde!
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-3 py-1 text-xs font-semibold text-text-subtle">
                <Trophy className="h-3.5 w-3.5" /> Recorde: {Math.max(storedBest, serverBest ?? 0)}{" "}
                pts
              </span>
            )}
          </div>
        </div>
        {breakdown && breakdown.length > 0 ? (
          <div className="mx-auto mt-4 grid max-w-sm gap-1 rounded-2xl border border-border-soft bg-surface-card/70 p-3 text-left text-xs">
            {breakdown.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3">
                <span className="text-text-subtle">{row.label}</span>

                <span className="font-bold text-text-strong">{row.value}</span>
              </div>
            ))}
          </div>
        ) : null}
        {children}
      </div>

      <RewardLine reward={reward} loading={authenticated && !submitFinished} />

      {ranking.length > 0 ? (
        <div className="rounded-2xl border border-border-soft bg-surface-2/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-subtle">
            <Trophy className="h-3.5 w-3.5 text-amber-500" /> Top 5 do ranking
          </p>

          <ol className="mt-2 space-y-1.5">
            {ranking.map((entry, index) => (
              <li key={entry.username} className="flex items-center gap-3 text-sm text-text-strong">
                <span
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full text-xs font-bold",
                    index === 0
                      ? "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                      : "bg-surface-3 text-text-subtle",
                  )}
                >
                  {index + 1}
                </span>

                <span className="min-w-0 flex-1 truncate">{entry.name}</span>

                <span className="font-bold tabular-nums">{entry.score}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button size="lg" className="w-auto rounded-full px-6" onClick={onReplay}>
          <RotateCcw className="h-4 w-4" /> Jogar de novo
        </Button>

        <ShareButton text={shareText} />

        <Button variant="outline" size="sm" className="w-auto rounded-full" onClick={onExit}>
          Outras experiências
        </Button>
      </div>
    </div>
  );
}
