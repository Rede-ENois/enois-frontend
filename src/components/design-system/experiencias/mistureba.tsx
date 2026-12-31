import { useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import { Button } from "@rede-enois/design-system/ui";
import { Flame, Sparkles, Wand2 } from "lucide-react";

import {
  COMBUSTIVEL_INICIAL,
  ELEMENTOS_BASE,
  META_MISTUREBA,
  RECEITAS,
  emojiElemento,
  misturar,
  pontuacaoMistureba,
  rotuloElemento,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

const TOTAL_RECEITAS = RECEITAS.length;

function estadoInicial() {
  return {
    elementos: [...ELEMENTOS_BASE] as string[],
    descobertas: [] as string[],
    selecionados: [] as string[],
    combustivel: COMBUSTIVEL_INICIAL,
    combo: 0,
    melhorCombo: 0,
    reator: null as { entrada: string[]; resultado: string | null; chave: number } | null,
    aviso: null as { texto: string; tom: "ok" | "erro" | "neutro" } | null,
  };
}

export function Mistureba({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [jogo, setJogo] = useState(estadoInicial);
  const [chaveReator, setChaveReator] = useState(0);

  const pontuacao = pontuacaoMistureba(jogo.descobertas.length, jogo.melhorCombo);

  const iniciar = () => {
    setJogo(estadoInicial());
    setChaveReator((valor) => valor + 1);
    setFaseJogo("jogando");
  };

  const alternar = (elemento: string) => {
    if (fase !== "jogando") return;
    setJogo((atual) => {
      if (atual.selecionados.includes(elemento)) {
        return {
          ...atual,
          selecionados: atual.selecionados.filter((item) => item !== elemento),
          aviso: null,
        };
      }
      if (atual.selecionados.length >= 2) return atual;
      return { ...atual, selecionados: [...atual.selecionados, elemento], aviso: null };
    });
  };

  const misturarAgora = () => {
    if (fase !== "jogando" || jogo.selecionados.length !== 2) return;
    const entrada = [...jogo.selecionados];
    const resultado = misturar(entrada[0]!, entrada[1]!);
    const nova = resultado !== null && !jogo.descobertas.includes(resultado);
    const proximoCombustivel = Math.max(0, jogo.combustivel - (nova ? 1 : 2));
    const proximoCombo = nova ? jogo.combo + 1 : 0;
    const proximoMelhorCombo = Math.max(jogo.melhorCombo, proximoCombo);
    const descobertas = nova && resultado ? [...jogo.descobertas, resultado] : jogo.descobertas;
    const elementos =
      nova && resultado && !jogo.elementos.includes(resultado)
        ? [...jogo.elementos, resultado]
        : jogo.elementos;
    const acabou = proximoCombustivel <= 0 || (nova && descobertas.length >= TOTAL_RECEITAS);
    let aviso: { texto: string; tom: "ok" | "erro" | "neutro" };
    if (resultado === null) {
      aviso = { texto: "Não deu em nada... −2 de combustível.", tom: "erro" };
    } else if (nova) {
      aviso = {
        texto: `Nova descoberta: ${rotuloElemento(resultado)}! −1 de combustível.`,
        tom: "ok",
      };
    } else {
      aviso = {
        texto: `${rotuloElemento(resultado)} já estava no caderno. −2 de combustível.`,
        tom: "neutro",
      };
    }
    setJogo({
      elementos,
      descobertas,
      selecionados: [],
      combustivel: proximoCombustivel,
      combo: proximoCombo,
      melhorCombo: proximoMelhorCombo,
      reator: { entrada, resultado, chave: chaveReator + 1 },
      aviso,
    });
    setChaveReator((valor) => valor + 1);
    if (acabou) setFaseJogo("fim");
  };

  return (
    <GameFrame
      title="Mistureba"
      tagline="Laboratório de combinações"
      icon={Wand2}
      accent="from-orange-500/20 via-transparent to-amber-500/15"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Pontos" value={pontuacao} icon={Sparkles} tone="accent" />
            <StatChip label="Receitas" value={`${jogo.descobertas.length}/${META_MISTUREBA}`} />
            <StatChip
              label="Combustível"
              value={jogo.combustivel}
              icon={Flame}
              tone={jogo.combustivel <= 4 ? "danger" : "default"}
            />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="mistureba"
          emoji="⚗️"
          objective={`Descubra ${META_MISTUREBA} receitas antes de o combustível acabar.`}
          rules={[
            "Escolha dois elementos e misture para tentar uma receita nova.",
            "Descoberta nova gasta 1 de combustível e aumenta o combo (+25 no placar por acerto seguido).",
            "Mistura que não dá em nada, ou receita repetida, gasta 2 e zera o combo.",
            `São ${TOTAL_RECEITAS} receitas escondidas: elementos descobertos viram ingredientes de novas misturas.`,
          ]}
          onStart={iniciar}
          startLabel="Acender o fogo"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1.1fr_.9fr]">
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl border border-orange-500/25 bg-gradient-to-br from-orange-500/10 via-surface-2 to-surface-2 p-4">
              <div className="flex items-center justify-between text-xs text-text-subtle">
                <span>Combustível do caldeirão</span>

                <span className="font-bold text-text-strong">
                  {jogo.combustivel}/{COMBUSTIVEL_INICIAL}
                </span>
              </div>

              <Meter
                value={jogo.combustivel}
                max={COMBUSTIVEL_INICIAL}
                tone={jogo.combustivel <= 4 ? "danger" : "warning"}
                className="mt-2"
              />

              <div className="mt-4 flex items-center justify-center gap-3">
                <div
                  key={`${jogo.reator?.chave ?? 0}-a`}
                  className={cn(
                    "grid h-24 w-24 place-items-center rounded-2xl border border-dashed text-center text-xs transition-all sm:h-28 sm:w-28",
                    jogo.selecionados[0]
                      ? "border-primary bg-primary-soft text-primary-text shadow-inner"
                      : "border-border-soft bg-surface-card/50 text-text-subtle",
                  )}
                >
                  {jogo.selecionados[0] ? (
                    <span className="flex flex-col items-center gap-1">
                      <span className="text-3xl">{emojiElemento(jogo.selecionados[0])}</span>

                      <span className="font-semibold">{rotuloElemento(jogo.selecionados[0])}</span>
                    </span>
                  ) : (
                    "1º elemento"
                  )}
                </div>

                <span className="text-2xl font-black text-text-subtle">+</span>

                <div
                  className={cn(
                    "grid h-24 w-24 place-items-center rounded-2xl border border-dashed text-center text-xs transition-all sm:h-28 sm:w-28",
                    jogo.selecionados[1]
                      ? "border-primary bg-primary-soft text-primary-text shadow-inner"
                      : "border-border-soft bg-surface-card/50 text-text-subtle",
                  )}
                >
                  {jogo.selecionados[1] ? (
                    <span className="flex flex-col items-center gap-1">
                      <span className="text-3xl">{emojiElemento(jogo.selecionados[1])}</span>

                      <span className="font-semibold">{rotuloElemento(jogo.selecionados[1])}</span>
                    </span>
                  ) : (
                    "2º elemento"
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-col items-center gap-2">
                <Button
                  size="lg"
                  className="w-full max-w-xs rounded-full"
                  disabled={jogo.selecionados.length !== 2}
                  onClick={misturarAgora}
                >
                  Misturar! {jogo.selecionados.length === 2 ? "(−1 se nova, −2 se falhar)" : ""}
                </Button>
                {jogo.reator?.resultado ? (
                  <div
                    key={jogo.reator.chave}
                    className="exp-pop flex items-center gap-2 rounded-full bg-emerald-500/15 px-4 py-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-300"
                  >
                    <span className="text-xl">{emojiElemento(jogo.reator.resultado)}</span>
                    {rotuloElemento(jogo.reator.resultado)}!
                  </div>
                ) : null}
                {jogo.aviso ? (
                  <p
                    role="status"
                    className={cn(
                      "text-center text-sm font-medium",
                      jogo.aviso.tom === "ok"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : jogo.aviso.tom === "erro"
                          ? "text-rose-500"
                          : "text-text-subtle",
                    )}
                  >
                    {jogo.aviso.texto}
                  </p>
                ) : null}
                {jogo.combo >= 2 ? (
                  <span className="rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-300">
                    🔥 Combo ×{jogo.combo}
                  </span>
                ) : null}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-subtle">
                Seus elementos ({jogo.elementos.length})
              </p>

              <div className="flex flex-wrap gap-2">
                {jogo.elementos.map((elemento) => {
                  const ativo = jogo.selecionados.includes(elemento);
                  return (
                    <button
                      key={elemento}
                      type="button"
                      onClick={() => alternar(elemento)}
                      aria-pressed={ativo}
                      className={cn(
                        "exp-pop flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        ativo
                          ? "scale-105 border-primary bg-primary text-primary-foreground shadow-lg"
                          : "border-border-soft bg-surface-2 text-text-strong hover:border-primary/60 hover:bg-surface-3",
                      )}
                    >
                      <span className="text-lg">{emojiElemento(elemento)}</span>
                      {rotuloElemento(elemento)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Caderno de receitas
              </p>

              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-text">
                {jogo.descobertas.length}/{TOTAL_RECEITAS}
              </span>
            </div>

            <Meter
              value={jogo.descobertas.length}
              max={META_MISTUREBA}
              tone="success"
              className="mt-2"
            />

            <p className="mt-1 text-[11px] text-text-subtle">
              Meta: {META_MISTUREBA} receitas. Cada uma nova aparece aqui.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-2">
              {Array.from({ length: TOTAL_RECEITAS }, (_, index) => {
                const descoberta = jogo.descobertas[index];
                return (
                  <div
                    key={index}
                    className={cn(
                      "flex min-h-11 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs",
                      descoberta
                        ? "exp-pop border-emerald-500/35 bg-emerald-500/10 font-semibold text-text-strong"
                        : "border-dashed border-border-soft text-text-subtle",
                    )}
                  >
                    <span className="text-base">
                      {descoberta ? emojiElemento(descoberta) : "❓"}
                    </span>

                    <span className="truncate">
                      {descoberta ? rotuloElemento(descoberta) : "???"}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="mistureba"
          title="Mistureba"
          emoji={jogo.descobertas.length >= META_MISTUREBA ? "🧪" : "💨"}
          score={pontuacao}
          won={jogo.descobertas.length >= META_MISTUREBA}
          headline={
            jogo.descobertas.length >= META_MISTUREBA
              ? "Você virou alquimista!"
              : "O caldeirão apagou antes da meta"
          }
          detail={`${jogo.descobertas.length} receita(s) descoberta(s): ${jogo.descobertas.map(rotuloElemento).join(", ") || "nenhuma"}.`}
          breakdown={[
            {
              label: `Descobertas (${jogo.descobertas.length} × 100)`,
              value: `${jogo.descobertas.length * 100}`,
            },
            { label: `Melhor combo (${jogo.melhorCombo} × 25)`, value: `${jogo.melhorCombo * 25}` },
          ]}
          shareText={`Mistureba: descobri ${jogo.descobertas.length} receitas e fiz ${pontuacao} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
