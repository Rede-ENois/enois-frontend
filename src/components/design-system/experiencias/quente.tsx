import { useCallback, useEffect, useRef, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { PalpiteQuente } from "@/types/components/experiencias/palpite-quente";
import type { ResultadoRodadaQuente } from "@/types/components/experiencias/resultado-rodada-quente";
import { Button, Input } from "@rede-enois/design-system/ui";
import { HelpCircle, Search, Thermometer, Timer } from "lucide-react";

import {
  QUENTE_FAIXAS,
  QUENTE_PALPITES,
  QUENTE_TEMPO,
  dicaTemperatura,
  pontuacaoQuente,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

const CORES_NIVEL = [
  "bg-sky-500",
  "bg-cyan-500",
  "bg-amber-400",
  "bg-orange-500",
  "bg-rose-500",
] as const;

const ROTULOS_NIVEL = ["Congelando", "Frio", "Morno", "Quente", "Fervendo"] as const;

export function TaQuenteFrio({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [rodada, setRodada] = useState(0);
  const [alvo, setAlvo] = useState(0);
  const [palpite, setPalpite] = useState("");
  const [tentativas, setTentativas] = useState<PalpiteQuente[]>([]);
  const [tempo, setTempo] = useState(QUENTE_TEMPO);
  const [pontos, setPontos] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [resultados, setResultados] = useState<ResultadoRodadaQuente[]>([]);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" | "neutro" } | null>(
    null,
  );
  const [avancando, setAvancando] = useState(false);
  const prazoRef = useRef(0);

  const maximo = QUENTE_FAIXAS[Math.min(rodada, QUENTE_FAIXAS.length - 1)]!;

  const iniciarRodada = useCallback((indice: number) => {
    const faixa = QUENTE_FAIXAS[Math.min(indice, QUENTE_FAIXAS.length - 1)]!;
    setRodada(indice);
    setAlvo(1 + Math.floor(Math.random() * faixa));
    setPalpite("");
    setTentativas([]);
    setTempo(QUENTE_TEMPO);
    setMensagem(null);
    setAvancando(false);
    prazoRef.current = Date.now() + QUENTE_TEMPO * 1000;
  }, []);

  const iniciar = () => {
    setPontos(0);
    setAcertos(0);
    setResultados([]);
    setFaseJogo("jogando");
    iniciarRodada(0);
  };

  const fecharRodada = useCallback(
    (
      rodadaAtual: number,
      acertou: boolean,
      ganhos: number,
      usados: number,
      texto: string,
      alvoDaRodada: number,
    ) => {
      setAvancando(true);
      setMensagem({ texto, tom: acertou ? "ok" : "erro" });
      if (acertou) {
        setPontos((valor) => valor + ganhos);
        setAcertos((valor) => valor + 1);
      }
      setResultados((lista) => [
        ...lista,
        {
          rodada: rodadaAtual + 1,
          alvo: alvoDaRodada,
          palpites: usados,
          pontos: acertou ? ganhos : 0,
          acertou,
        },
      ]);
      window.setTimeout(() => {
        if (rodadaAtual + 1 >= QUENTE_FAIXAS.length) {
          setFaseJogo("fim");
          return;
        }
        iniciarRodada(rodadaAtual + 1);
      }, 1100);
    },
    [iniciarRodada],
  );

  useEffect(() => {
    if (fase !== "jogando" || avancando) return;
    const timer = window.setInterval(() => {
      const restante = Math.max(0, Math.ceil((prazoRef.current - Date.now()) / 1000));
      setTempo(restante);
      if (prazoRef.current <= Date.now()) {
        window.clearInterval(timer);
        fecharRodada(
          rodada,
          false,
          0,
          tentativas.length,
          `O tempo acabou! O número era ${alvo}.`,
          alvo,
        );
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [alvo, avancando, fecharRodada, fase, rodada, tentativas.length]);

  const chutar = () => {
    if (fase !== "jogando" || avancando) return;
    const valor = Number(palpite.trim());
    if (!Number.isInteger(valor) || valor < 1 || valor > maximo) {
      setMensagem({ texto: `Digite um número inteiro de 1 a ${maximo}.`, tom: "neutro" });
      return;
    }
    const usados = tentativas.length + 1;
    const distancia = Math.abs(valor - alvo);
    if (distancia === 0) {
      const ganhos = pontuacaoQuente(usados);
      fecharRodada(
        rodada,
        true,
        ganhos,
        usados,
        `Acertou na mosca! ${alvo} em ${usados} palpite(s): +${ganhos} pts.`,
        alvo,
      );
      return;
    }
    const dica = dicaTemperatura(distancia, maximo);
    const novo: PalpiteQuente = { valor, rotulo: dica.rotulo, nivel: dica.nivel, distancia };
    setTentativas((lista) => [...lista, novo]);
    setPalpite("");
    if (usados >= QUENTE_PALPITES) {
      fecharRodada(rodada, false, 0, usados, `Acabaram os palpites! O número era ${alvo}.`, alvo);
      return;
    }
    setMensagem({
      texto: `${valor} → ${dica.rotulo} (restam ${QUENTE_PALPITES - usados} palpites)`,
      tom: dica.nivel >= 3 ? "ok" : "neutro",
    });
  };

  const nivelAtual = tentativas.length > 0 ? tentativas[tentativas.length - 1]!.nivel : null;

  return (
    <GameFrame
      title="Tá Quente / Tá Frio"
      tagline="Dedução numérica com termômetro"
      icon={HelpCircle}
      accent="from-cyan-500/20 via-transparent to-rose-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Rodada" value={`${rodada + 1}/${QUENTE_FAIXAS.length}`} />
            <StatChip label="Pontos" value={pontos} icon={Search} tone="accent" />
            <StatChip
              label="Tempo"
              value={`${tempo}s`}
              icon={Timer}
              tone={tempo <= 7 ? "danger" : "default"}
            />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="quente"
          emoji="🌡️"
          objective={`Ache ${QUENTE_FAIXAS.length} números escondidos em faixas cada vez maiores (1–100, 1–200, 1–500).`}
          rules={[
            "Digite um palpite de 1 até o limite da rodada e receba a temperatura da sua distância.",
            "Fervendo, quente, morno, frio ou congelando indicam quão perto você chegou.",
            `São ${QUENTE_PALPITES} palpites e ${QUENTE_TEMPO} segundos por rodada; errar tudo ou estourar o tempo encerra a rodada.`,
            "Acertar rende 60 pontos + 10 por palpite que sobrou.",
          ]}
          onStart={iniciar}
          startLabel="Medir a temperatura"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1.05fr_.95fr]">
          <div className="space-y-4 rounded-3xl border border-cyan-500/25 bg-gradient-to-b from-cyan-500/10 to-surface-2 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">
                  Rodada {rodada + 1} de {QUENTE_FAIXAS.length}
                </p>

                <p className="text-2xl font-black text-text-strong">1 a {maximo}</p>
              </div>

              <div className="text-right text-xs text-text-subtle">
                <p>Palpites usados</p>

                <p className="text-lg font-bold text-text-strong">
                  {tentativas.length}/{QUENTE_PALPITES}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border-soft bg-surface-card/70 p-3">
              <div className="flex items-center justify-between text-xs text-text-subtle">
                <span className="flex items-center gap-1">
                  <Thermometer className="h-4 w-4" /> Termômetro
                </span>

                <span className="font-semibold text-text-strong">
                  {nivelAtual === null ? "Sem palpite ainda" : ROTULOS_NIVEL[nivelAtual]}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {ROTULOS_NIVEL.map((rotulo, indice) => (
                  <div key={rotulo} className="text-center">
                    <div
                      className={cn(
                        "h-3 rounded-full transition-all",
                        CORES_NIVEL[indice],
                        nivelAtual === null || indice > nivelAtual ? "opacity-20" : "opacity-100",
                        nivelAtual === indice && "exp-pulse",
                      )}
                    />

                    <span
                      className={cn(
                        "mt-1 block text-[9px] uppercase tracking-wide sm:text-[10px]",
                        nivelAtual === indice ? "font-bold text-text-strong" : "text-text-subtle",
                      )}
                    >
                      {rotulo}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                chutar();
              }}
            >
              <div className="flex gap-2">
                <Input
                  autoFocus
                  aria-label="Seu palpite"
                  value={palpite}
                  onChange={(event) => setPalpite(event.target.value.replace(/[^\d]/g, ""))}
                  placeholder={`Número de 1 a ${maximo}`}
                  inputMode="numeric"
                  maxLength={3}
                  disabled={avancando}
                  className="text-center text-lg font-bold"
                />

                <Button
                  type="submit"
                  className="w-auto shrink-0 rounded-full px-6"
                  disabled={avancando}
                >
                  Chutar
                </Button>
              </div>

              <Meter value={tempo} max={QUENTE_TEMPO} tone={tempo <= 7 ? "danger" : "primary"} />
            </form>

            {mensagem ? (
              <p
                role="status"
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-semibold",
                  mensagem.tom === "ok"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : mensagem.tom === "erro"
                      ? "bg-rose-500/10 text-rose-500"
                      : "bg-surface-card/70 text-text-strong",
                )}
              >
                {mensagem.texto}
              </p>
            ) : (
              <p className="text-xs text-text-subtle">
                Dica: comece pelo meio da faixa; cada palpite afunila o intervalo.
              </p>
            )}
          </div>

          <aside className="space-y-3">
            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Seus palpites ({tentativas.length})
              </p>
              {tentativas.length === 0 ? (
                <p className="mt-2 text-sm text-text-subtle">
                  Os palpites aparecem aqui com a dica de calor.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {[...tentativas].reverse().map((item, indice) => (
                    <li
                      key={`${item.valor}-${indice}`}
                      className="exp-slide flex items-center gap-3 rounded-2xl border border-border-soft bg-surface-card px-3 py-2 text-sm"
                    >
                      <span className="w-10 text-center font-black text-text-strong">
                        {item.valor}
                      </span>

                      <span className={cn("h-2.5 w-2.5 rounded-full", CORES_NIVEL[item.nivel])} />

                      <span className="flex-1 font-medium text-text-strong">{item.rotulo}</span>

                      <span className="text-xs text-text-subtle">distância {item.distancia}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {resultados.length > 0 ? (
              <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                  Rodadas anteriores
                </p>

                <ul className="mt-2 space-y-1.5 text-sm">
                  {resultados.map((item) => (
                    <li key={item.rodada} className="flex items-center justify-between gap-2">
                      <span
                        className={
                          item.acertou
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-text-subtle"
                        }
                      >
                        Rodada {item.rodada}:{" "}
                        {item.acertou ? `acertou ${item.alvo}` : `era ${item.alvo}`}
                      </span>

                      <span className="font-bold text-text-strong">+{item.pontos}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="quente"
          title="Tá Quente / Tá Frio"
          emoji={acertos >= 2 ? "🔥" : "❄️"}
          score={pontos}
          won={acertos >= 2}
          headline={acertos >= 2 ? "Faro de detetive!" : "O número escapou"}
          detail={`Você acertou ${acertos} de ${QUENTE_FAIXAS.length} rodadas.`}
          breakdown={resultados.map((item) => ({
            label: `Rodada ${item.rodada} (1–${QUENTE_FAIXAS[item.rodada - 1]}) — ${item.acertou ? `${item.palpites} palpite(s)` : `era ${item.alvo}`}`,
            value: `${item.pontos} pts`,
          }))}
          shareText={`Tá Quente / Tá Frio: acertei ${acertos}/3 números e fiz ${pontos} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
