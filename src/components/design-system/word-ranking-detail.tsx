import type { WordRankingAttempts } from "@/types/application/daily-games/word-ranking-attempts";
import { Sparkles } from "lucide-react";

/**
 * Placares de uma linha do ranking do Palavra: as tentativas e, quando a pessoa venceu o
 * "Dobrar aposta" do dia, o selo dourado logo abaixo.
 */
export function WordRankingDetail({ attempts }: { attempts: number | WordRankingAttempts }) {
  const count = typeof attempts === "number" ? attempts : attempts.count;
  const doubled = typeof attempts !== "number" && attempts.doubled;

  return (
    <span className="flex flex-col items-end gap-1">
      <span>
        {count} tentativa{count === 1 ? "" : "s"}
      </span>

      {doubled ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/50 bg-gradient-to-r from-amber-500/15 via-yellow-400/25 to-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 shadow-[0_0_14px_rgba(245,158,11,0.28)] dark:text-amber-300">
          <Sparkles className="h-3 w-3 animate-pulse text-amber-600 dark:text-amber-300" />

          <span>Dobrou a aposta</span>
        </span>
      ) : null}
    </span>
  );
}
