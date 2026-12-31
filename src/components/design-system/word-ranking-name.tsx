import { Sparkles } from "lucide-react";

function attemptsLabel(count: number): string {
  return `${count} tentativa${count === 1 ? "" : "s"}`;
}

/**
 * Nome de quem venceu o "Dobrar aposta" no ranking do Palavra: o selo dourado e as tentativas
 * de cada uma das duas palavras ficam logo abaixo do nome (não no placar de tentativas do dia).
 */
export function WordRankingName({
  name,
  doubleAttemptsA,
  doubleAttemptsB,
}: {
  name: string;
  doubleAttemptsA: number | null;
  doubleAttemptsB: number | null;
}) {
  const parts = [
    doubleAttemptsA !== null ? `Palavra 1: ${attemptsLabel(doubleAttemptsA)}` : null,
    doubleAttemptsB !== null ? `Palavra 2: ${attemptsLabel(doubleAttemptsB)}` : null,
  ].filter((part): part is string => part !== null);

  return (
    <span className="inline-flex flex-col items-start gap-1 align-top no-underline">
      <span className="underline underline-offset-2">{name}</span>

      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/50 bg-gradient-to-r from-amber-500/15 via-yellow-400/25 to-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 shadow-[0_0_14px_rgba(245,158,11,0.28)] dark:text-amber-300">
        <Sparkles className="h-3 w-3 animate-pulse text-amber-600 dark:text-amber-300" />

        <span>Dobrou a aposta</span>
      </span>

      {parts.length > 0 ? (
        <span className="text-[10px] font-normal text-text-subtle">{parts.join(" · ")}</span>
      ) : null}
    </span>
  );
}
