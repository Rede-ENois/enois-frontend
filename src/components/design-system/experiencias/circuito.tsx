import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { CelulaCircuito } from "@/types/experiencias/celula-circuito";
import { Button } from "@rede-enois/design-system/ui";
import { CircuitBoard, Clock, Lightbulb, RotateCw, Zap } from "lucide-react";

import {
  CIRCUITO_TAMANHO,
  CIRCUITO_TEMPO,
  circuitoResolvido,
  gerarCircuito,
  girarMascara,
  pontuacaoCircuito,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

function desenharPeca(mask: number) {
  // Cada braço é uma barra que sai do centro até a borda; o miolo cobre as pontas.
  const bracos: { rotulo: string; classe: string }[] = [];
  if (mask & 1) bracos.push({ rotulo: "N", classe: "left-1/2 top-0 h-1/2 w-1.5 -translate-x-1/2" });
  if (mask & 2)
    bracos.push({ rotulo: "L", classe: "right-0 top-1/2 h-1.5 w-1/2 -translate-y-1/2" });
  if (mask & 4)
    bracos.push({ rotulo: "S", classe: "bottom-0 left-1/2 h-1/2 w-1.5 -translate-x-1/2" });
  if (mask & 8) bracos.push({ rotulo: "O", classe: "left-0 top-1/2 h-1.5 w-1/2 -translate-y-1/2" });
  return bracos;
}

function energiaAlcancada(celulas: readonly CelulaCircuito[], n: number): Set<number> {
  const pilha = [0];
  const vistos = new Set<number>([0]);
  while (pilha.length > 0) {
    const i = pilha.pop()!;
    const x = i % n;
    const y = Math.floor(i / n);
    const mask = celulas[i]?.mask ?? 0;
    const vizinhos: { indice: number; bit: number; oposto: number }[] = [];
    if (y > 0) vizinhos.push({ indice: i - n, bit: 1, oposto: 4 });
    if (x < n - 1) vizinhos.push({ indice: i + 1, bit: 2, oposto: 8 });
    if (y < n - 1) vizinhos.push({ indice: i + n, bit: 4, oposto: 1 });
    if (x > 0) vizinhos.push({ indice: i - 1, bit: 8, oposto: 2 });
    for (const vizinho of vizinhos) {
      if ((mask & vizinho.bit) === 0) continue;
      if ((celulas[vizinho.indice]?.mask ?? 0) & vizinho.oposto) {
        if (!vistos.has(vizinho.indice)) {
          vistos.add(vizinho.indice);
          pilha.push(vizinho.indice);
        }
      }
    }
  }
  return vistos;
}

export function Circuito({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [celulas, setCelulas] = useState<CelulaCircuito[]>(() => gerarCircuito());
  const [selecionada, setSelecionada] = useState(0);
  const [movimentos, setMovimentos] = useState(0);
  const [tempo, setTempo] = useState(CIRCUITO_TEMPO);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [concluido, setConcluido] = useState(false);
  const [resultado, setResultado] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const prazoRef = useRef(0);
  const celulasRef = useRef(celulas);

  const energizadas = useMemo(() => energiaAlcancada(celulas, CIRCUITO_TAMANHO), [celulas]);
  const pontuacao = pontuacaoCircuito(movimentos, tempo);
  const alvo = CIRCUITO_TAMANHO * CIRCUITO_TAMANHO - 1;

  useEffect(() => {
    celulasRef.current = celulas;
  }, [celulas]);

  const iniciar = () => {
    setCelulas(gerarCircuito());
    setSelecionada(0);
    setMovimentos(0);
    setTempo(CIRCUITO_TEMPO);
    setMensagem(null);
    setConcluido(false);
    setResultado(0);
    prazoRef.current = Date.now() + CIRCUITO_TEMPO * 1000;
    setFaseJogo("jogando");
  };

  useEffect(() => {
    if (fase !== "jogando") return;
    const timer = window.setInterval(() => {
      const restante = Math.max(0, Math.ceil((prazoRef.current - Date.now()) / 1000));
      setTempo(restante);
      if (prazoRef.current <= Date.now()) {
        window.clearInterval(timer);
        setConcluido(false);
        setResultado(
          Math.min(120, energiaAlcancada(celulasRef.current, CIRCUITO_TAMANHO).size * 5),
        );
        setFaseJogo("fim");
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [fase]);

  const girar = useCallback(
    (indice: number) => {
      if (fase !== "jogando" || concluido) return;
      const celula = celulas[indice];
      if (!celula || celula.travada) return;
      const proximas = celulas.map((item, posicao) =>
        posicao === indice ? { ...item, mask: girarMascara(item.mask) } : item,
      );
      setCelulas(proximas);
      setMovimentos((valor) => valor + 1);
      if (circuitoResolvido(proximas, CIRCUITO_TAMANHO)) {
        setResultado(pontuacaoCircuito(movimentos + 1, tempo));
        setConcluido(true);
        setMensagem("Luz acesa! Energia chegou até a lâmpada.");
        window.setTimeout(() => setFaseJogo("fim"), 650);
      }
    },
    [celulas, concluido, fase, movimentos, tempo],
  );

  // Teclado: setas andam pela grade, Espaço/Enter gira.
  useEffect(() => {
    if (fase !== "jogando") return;
    const aoTeclar = (event: KeyboardEvent) => {
      const n = CIRCUITO_TAMANHO;
      const x = selecionada % n;
      const y = Math.floor(selecionada / n);
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSelecionada(Math.max(0, y * n + Math.max(0, x - 1)));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setSelecionada(Math.min(n * n - 1, y * n + Math.min(n - 1, x + 1)));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelecionada(Math.max(0, selecionada - n));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelecionada(Math.min(n * n - 1, selecionada + n));
      } else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        girar(selecionada);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [fase, girar, selecionada]);

  const energia = (indice: number) => energizadas.has(indice);

  return (
    <GameFrame
      title="Circuito"
      tagline="Gire as peças até a luz acender"
      icon={CircuitBoard}
      accent="from-yellow-500/20 via-transparent to-emerald-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip
              label="Tempo"
              value={`${tempo}s`}
              icon={Clock}
              tone={tempo <= 15 ? "danger" : "default"}
            />
            <StatChip label="Movimentos" value={movimentos} icon={RotateCw} />
            <StatChip label="Pontos" value={pontuacao} icon={Zap} tone="accent" />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="circuito"
          emoji="🔌"
          objective={`Em ${CIRCUITO_TEMPO}s, gire as peças da grade ${CIRCUITO_TAMANHO}×${CIRCUITO_TAMANHO} para levar a energia da entrada até a lâmpada.`}
          rules={[
            "A energia entra pela esquerda da primeira peça e precisa chegar à última peça (lâmpada).",
            "Clique/toque em uma peça para girá-la 90°, ou use as setas e Espaço/Enter.",
            "As peças das pontas (entrada e lâmpada) são fixas; as outras podem girar quantas vezes quiser.",
            "Quanto menos tempo e movimentos extras, maior a pontuação — resolver em até 8 giros dá bônus total.",
          ]}
          onStart={iniciar}
          startLabel="Ligar o gerador"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1.1fr_.9fr]">
          <div
            ref={gridRef}
            className="relative overflow-hidden rounded-3xl border border-border-soft bg-[radial-gradient(circle_at_20%_20%,rgba(250,204,21,.12),transparent_55%),linear-gradient(160deg,rgb(13,19,16),rgb(16,24,32))] p-3 sm:p-4"
          >
            <div className="flex items-center justify-between px-1 pb-2 text-[11px] text-emerald-100/60">
              <span>⚡ entrada</span>

              <span className="flex items-center gap-1">
                Luz <Lightbulb className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="grid h-full w-3 shrink-0 place-items-center">
                <span className="text-lg">⚡</span>
              </div>

              <div
                className="grid flex-1 gap-1.5 sm:gap-2"
                style={{ gridTemplateColumns: `repeat(${CIRCUITO_TAMANHO}, minmax(0, 1fr))` }}
                role="grid"
                aria-label="Grade do circuito"
              >
                {celulas.map((celula, indice) => {
                  const ligada = energia(indice);
                  const selecionadaAgora = selecionada === indice;
                  const ehAlvo = indice === alvo;
                  const peca = desenharPeca(celula.mask);
                  return (
                    <button
                      key={indice}
                      type="button"
                      onClick={() => {
                        setSelecionada(indice);
                        girar(indice);
                      }}
                      aria-label={`Peça ${indice + 1}${celula.travada ? " (fixa)" : ""}`}
                      className={cn(
                        "relative aspect-square rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
                        selecionadaAgora
                          ? "border-amber-400 ring-2 ring-amber-400/70 ring-offset-1 ring-offset-[rgb(16,24,32)]"
                          : "border-white/10",
                        ligada ? "bg-emerald-500/15" : "bg-white/[0.03]",
                        !celula.travada && "hover:bg-white/10 active:scale-95",
                      )}
                    >
                      {peca.map((braco) => (
                        <span
                          key={braco.rotulo}
                          className={cn(
                            "absolute rounded-full transition-colors",
                            braco.classe,
                            ligada
                              ? "bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,.9)]"
                              : "bg-slate-400/70",
                          )}
                        />
                      ))}
                      <span
                        className={cn(
                          "absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border",
                          ligada
                            ? "border-amber-200 bg-amber-400"
                            : "border-slate-300/60 bg-slate-600",
                        )}
                      />
                      {indice === 0 ? (
                        <span className="absolute -left-0.5 top-1/2 -translate-y-1/2 text-[10px]">
                          ⚡
                        </span>
                      ) : null}
                      {ehAlvo ? (
                        <span
                          className={cn(
                            "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-lg transition-all",
                            energia(alvo) ? "scale-125" : "opacity-70",
                          )}
                        >
                          {energia(alvo) ? "💡" : "🔒"}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
            {mensagem ? (
              <div className="exp-pop absolute inset-x-4 bottom-4 rounded-2xl bg-emerald-500 px-4 py-2 text-center text-sm font-bold text-white shadow-lg">
                {mensagem}
              </div>
            ) : null}
          </div>

          <aside className="space-y-3">
            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Como está a energia
              </p>

              <Meter
                value={energizadas.size}
                max={CIRCUITO_TAMANHO * CIRCUITO_TAMANHO}
                tone={energia(alvo) ? "success" : "primary"}
                className="mt-2"
              />

              <p className="mt-2 text-sm text-text-strong">
                {energizadas.size} de {CIRCUITO_TAMANHO * CIRCUITO_TAMANHO} peças energizadas
              </p>

              <p className="mt-1 text-xs text-text-subtle">
                A luz acende quando a energia atravessa as conexões até a última peça.
              </p>
            </div>

            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4 text-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Peça selecionada
              </p>

              <p className="mt-1 text-text-strong">
                {selecionada + 1} ·{" "}
                {celulas[selecionada]?.travada ? "fixa (não gira)" : "gira 90° a cada toque"}
              </p>

              <Button
                variant="outline"
                className="mt-3 w-auto rounded-full"
                disabled={
                  !celulas[selecionada] || celulas[selecionada]?.travada || fase !== "jogando"
                }
                onClick={() => girar(selecionada)}
              >
                <RotateCw className="h-4 w-4" /> Girar peça selecionada
              </Button>

              <p className="mt-2 text-xs text-text-subtle">
                Teclado: setas movem a seleção; Espaço ou Enter giram.
              </p>
            </div>

            <Meter value={tempo} max={CIRCUITO_TEMPO} tone={tempo <= 15 ? "danger" : "warning"} />

            <p className="text-center text-xs text-text-subtle">
              {tempo}s restantes · {movimentos} giro(s) · alvo do bônus: 8 giros
            </p>
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="circuito"
          title="Circuito"
          emoji={concluido ? "💡" : "🔋"}
          score={resultado}
          won={concluido}
          headline={concluido ? "Luz acesa!" : "O gerador desligou"}
          detail={
            concluido
              ? `Circuito fechado em ${movimentos} giro(s), com ${tempo}s sobrando.`
              : `O tempo acabou com ${energizadas.size} peça(s) energizada(s).`
          }
          breakdown={[
            { label: "Base", value: "500" },
            { label: `Tempo restante (${tempo}s × 10)`, value: `${tempo * 10}` },
            {
              label: `Giros extras (${movimentos} − 8)`,
              value: `−${Math.max(0, movimentos - 8) * 10}`,
            },
          ]}
          shareText={`Circuito: ${concluido ? `luz acesa em ${movimentos} giros` : "o tempo acabou"} e ${resultado} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
