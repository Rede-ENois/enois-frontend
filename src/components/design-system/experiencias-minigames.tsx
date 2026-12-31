import { useCallback, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { useExperienciasStore } from "@/stores/experiencias.store";
import type { ExperienciasGameId } from "@/types/components/experiencias-game-id";
import { Sparkles, Trophy } from "lucide-react";

import { experienciasApi } from "@/lib/api/experiencias";
import { ARCADIA_CSS } from "@/lib/experiencias/arcadia-css";
import { JOGOS } from "@/lib/experiencias/catalogo";
import { ICONES_JOGOS } from "@/lib/experiencias/icones";
import { formatFaisca } from "@/lib/faisca";
import { cn } from "@/lib/utils";

import { Circuito } from "./experiencias/circuito";
import { DeuRuim } from "./experiencias/deuruim";
import { Leilao } from "./experiencias/leilao";
import { TaLigado } from "./experiencias/ligado";
import { MeteMarcha } from "./experiencias/marcha";
import { Mistureba } from "./experiencias/mistureba";
import { NaMosca } from "./experiencias/mosca";
import { Pescaria } from "./experiencias/pesca";
import { TaQuenteFrio } from "./experiencias/quente";
import { Bateria } from "./experiencias/ritmo";
import { SenhaDoInferno } from "./experiencias/senha";
import { TorrarTudo } from "./experiencias/torrar";

function JogoAtivo({ id, onExit }: { id: ExperienciasGameId; onExit: () => void }) {
  switch (id) {
    case "mistureba":
      return <Mistureba onExit={onExit} />;
    case "senha":
      return <SenhaDoInferno onExit={onExit} />;
    case "mosca":
      return <NaMosca onExit={onExit} />;
    case "torrar":
      return <TorrarTudo onExit={onExit} />;
    case "marcha":
      return <MeteMarcha onExit={onExit} />;
    case "ligado":
      return <TaLigado onExit={onExit} />;
    case "deuruim":
      return <DeuRuim onExit={onExit} />;
    case "quente":
      return <TaQuenteFrio onExit={onExit} />;
    case "ritmo":
      return <Bateria onExit={onExit} />;
    case "pesca":
      return <Pescaria onExit={onExit} />;
    case "circuito":
      return <Circuito onExit={onExit} />;
    case "leilao":
      return <Leilao onExit={onExit} />;
  }
}

export function ExperienciasMinigames() {
  const [ativo, setAtivo] = useState<ExperienciasGameId | null>(null);
  const best = useExperienciasStore((state) => state.best);
  const rewards = useQuery({
    queryKey: ["experiencias", "rewards"],
    queryFn: () => experienciasApi.rewards(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const sair = useCallback(() => setAtivo(null), []);

  if (ativo) return <JogoAtivo id={ativo} onExit={sair} />;

  const premio = rewards.data?.tiers[0];
  const jogados = JOGOS.filter((jogo) => (best[jogo.id] ?? 0) > 0).length;

  return (
    <section className="mx-auto w-full max-w-5xl space-y-5" aria-labelledby="experiencias-title">
      <style>{ARCADIA_CSS}</style>

      <header className="relative overflow-hidden rounded-3xl border border-border-soft bg-gradient-to-br from-violet-500/20 via-surface-card to-fuchsia-500/10 p-5 shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-fuchsia-500/20 blur-3xl" />

        <div className="relative">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Sparkles className="h-4 w-4" /> Experiências do Énóis
          </p>

          <h1
            id="experiencias-title"
            className="mt-2 text-2xl font-black leading-tight text-text-strong sm:text-4xl"
          >
            Arcade com objetivo, risco e consequência
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-text-subtle sm:text-base">
            {JOGOS.length} jogos diferentes entre si: descoberta, precisão, memória, ritmo, lógica,
            estratégia e corrida contra o relógio. Cada erro tem peso e cada recorde fica guardado
            no seu perfil.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {premio ? (
              <span className="flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3.5 w-3.5" /> Meta batida rende {formatFaisca(premio.amount)}{" "}
                por jogo · 1× ao dia
              </span>
            ) : null}
            <span className="flex items-center gap-1.5 rounded-full border border-border-soft bg-surface-2/70 px-3 py-1.5 text-xs font-semibold text-text-strong">
              <Trophy className="h-3.5 w-3.5 text-amber-500" /> {jogados}/{JOGOS.length} jogos com
              recorde
            </span>
          </div>
          {rewards.data?.rule ? (
            <p className="mt-2 text-[11px] text-text-subtle">{rewards.data.rule}</p>
          ) : null}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {JOGOS.map((jogo) => {
          const recorde = best[jogo.id] ?? 0;
          const IconeJogo = ICONES_JOGOS[jogo.id];
          return (
            <button
              key={jogo.id}
              type="button"
              onClick={() => setAtivo(jogo.id)}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-3xl border border-border-soft bg-surface-card p-4 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary/60 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <div
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70 transition-opacity group-hover:opacity-100",
                  jogo.brilho,
                )}
              />

              <div className="relative flex items-start justify-between gap-2">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-card text-primary-text shadow-inner transition-transform group-hover:scale-110">
                  <IconeJogo className="h-7 w-7" />
                </span>

                <span className="rounded-full border border-border-soft bg-surface-card/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-text-subtle">
                  {jogo.categoria}
                </span>
              </div>

              <div className="relative mt-3 flex-1">
                <h2 className="text-lg font-black text-text-strong">{jogo.titulo}</h2>

                <p className="mt-0.5 text-sm font-medium text-text-strong/80">{jogo.chamada}</p>

                <p className="mt-2 text-xs leading-relaxed text-text-subtle">{jogo.objetivo}</p>
              </div>

              <div className="relative mt-4 flex items-center justify-between gap-2">
                {recorde > 0 ? (
                  <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <Trophy className="h-3 w-3" /> Recorde {recorde}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-text-subtle">
                    Ainda sem recorde
                  </span>
                )}
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground transition-transform group-hover:translate-x-0.5">
                  Jogar →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
