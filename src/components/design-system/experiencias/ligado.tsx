import { useCallback, useEffect, useRef, useState } from "react";

import type { EtapaLigado } from "@/types/components/experiencias/etapa-ligado";
import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import { Button } from "@rede-enois/design-system/ui";
import { Brain, Check, Eye, Sparkles } from "lucide-react";

import {
  LIGADO_NIVEIS,
  LIGADO_VIDAS,
  gerarSequencia,
  pontuacaoLigado,
  tamanhoSequencia,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Lives, Meter, ResultPanel, StatChip } from "./ui";

const PADS = [
  {
    rotulo: "Verde",
    tecla: "1",
    emoji: "🌿",
    classe: "bg-emerald-500 hover:bg-emerald-400",
    brilho: "shadow-[0_0_34px_rgba(16,185,129,.8)] border-emerald-200",
  },
  {
    rotulo: "Vermelho",
    tecla: "2",
    emoji: "❤️",
    classe: "bg-rose-500 hover:bg-rose-400",
    brilho: "shadow-[0_0_34px_rgba(244,63,94,.8)] border-rose-200",
  },
  {
    rotulo: "Amarelo",
    tecla: "3",
    emoji: "⚡",
    classe: "bg-amber-400 hover:bg-amber-300",
    brilho: "shadow-[0_0_34px_rgba(251,191,36,.8)] border-amber-100",
  },
  {
    rotulo: "Azul",
    tecla: "4",
    emoji: "💎",
    classe: "bg-sky-500 hover:bg-sky-400",
    brilho: "shadow-[0_0_34px_rgba(14,165,233,.8)] border-sky-200",
  },
] as const;

export function TaLigado({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [nivel, setNivel] = useState(1);
  const [vidas, setVidas] = useState(LIGADO_VIDAS);
  const [pontos, setPontos] = useState(0);
  const [sequencia, setSequencia] = useState<number[]>([]);
  const [entrada, setEntrada] = useState<number[]>([]);
  const [etapa, setEtapa] = useState<EtapaLigado>("mostrando");
  const [padAtivo, setPadAtivo] = useState<number | null>(null);
  const [padErrado, setPadErrado] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  const [rodada, setRodada] = useState(0);
  const [acertosNiveis, setAcertosNiveis] = useState(0);
  const timers = useRef<number[]>([]);

  const limparTimers = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  useEffect(() => limparTimers, [limparTimers]);

  const agendar = useCallback((fn: () => void, ms: number) => {
    const timer = window.setTimeout(fn, ms);
    timers.current.push(timer);
  }, []);

  const prepararNivel = useCallback(
    (nivelAtual: number) => {
      limparTimers();
      setNivel(nivelAtual);
      setSequencia(gerarSequencia(tamanhoSequencia(nivelAtual)));
      setEntrada([]);
      setPadAtivo(null);
      setPadErrado(null);
      setEtapa("mostrando");
      setRodada((valor) => valor + 1);
    },
    [limparTimers],
  );

  const iniciar = () => {
    limparTimers();
    setVidas(LIGADO_VIDAS);
    setPontos(0);
    setAcertosNiveis(0);
    setMensagem(null);
    setFaseJogo("jogando");
    prepararNivel(1);
  };

  // Toca a sequência quando entra em "mostrando".
  useEffect(() => {
    if (fase !== "jogando" || etapa !== "mostrando" || sequencia.length === 0) return;
    const intervalo = Math.max(300, 560 - nivel * 28);
    const locais: number[] = [];
    sequencia.forEach((pad, indice) => {
      locais.push(
        window.setTimeout(() => {
          setPadAtivo(pad);
        }, indice * intervalo),
      );
      locais.push(
        window.setTimeout(
          () => {
            setPadAtivo(null);
          },
          indice * intervalo + intervalo * 0.62,
        ),
      );
    });
    locais.push(
      window.setTimeout(
        () => {
          setEtapa("respondendo");
          setMensagem(null);
        },
        sequencia.length * intervalo + 180,
      ),
    );
    return () => locais.forEach((timer) => window.clearTimeout(timer));
  }, [etapa, fase, nivel, rodada, sequencia]);

  const clicarPad = useCallback(
    (pad: number) => {
      if (fase !== "jogando" || etapa !== "respondendo") return;
      setPadAtivo(pad);
      window.setTimeout(() => setPadAtivo((atual) => (atual === pad ? null : atual)), 140);
      const esperado = sequencia[entrada.length];
      if (pad !== esperado) {
        setPadErrado(pad);
        setEtapa("pausa");
        const restantes = vidas - 1;
        setVidas(restantes);
        if (restantes <= 0) {
          setMensagem({ texto: "Sequência errada. Vidas esgotadas!", tom: "erro" });
          agendar(() => setFaseJogo("fim"), 700);
          return;
        }
        setMensagem({
          texto: `Errou a sequência! −1 vida. Repetindo o nível ${nivel} com nova ordem.`,
          tom: "erro",
        });
        agendar(() => prepararNivel(nivel), 950);
        return;
      }
      const proxima = [...entrada, pad];
      setEntrada(proxima);
      if (proxima.length === sequencia.length) {
        const ganhos = pontuacaoLigado(nivel);
        setPontos((valor) => valor + ganhos);
        setAcertosNiveis((valor) => valor + 1);
        setEtapa("pausa");
        if (nivel >= LIGADO_NIVEIS) {
          setMensagem({
            texto: `Nível ${nivel} dominado! Você completou os ${LIGADO_NIVEIS} níveis!`,
            tom: "ok",
          });
          agendar(() => setFaseJogo("fim"), 600);
          return;
        }
        setMensagem({
          texto: `Nível ${nivel} dominado! +${ganhos} pts. A sequência aumenta...`,
          tom: "ok",
        });
        agendar(() => prepararNivel(nivel + 1), 850);
      }
    },
    [agendar, entrada, etapa, fase, nivel, prepararNivel, sequencia, vidas],
  );

  useEffect(() => {
    if (fase !== "jogando" || etapa !== "respondendo") return;
    const aoTeclar = (event: KeyboardEvent) => {
      const indice = ["1", "2", "3", "4"].indexOf(event.key);
      if (indice >= 0) {
        event.preventDefault();
        clicarPad(indice);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [clicarPad, etapa, fase]);

  const venceu = fase === "fim" && nivel >= LIGADO_NIVEIS && vidas > 0;

  return (
    <GameFrame
      title="Tá Ligado?"
      tagline="Memória de sequência"
      icon={Brain}
      accent="from-fuchsia-500/20 via-transparent to-violet-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Nível" value={`${nivel}/${LIGADO_NIVEIS}`} />
            <StatChip label="Pontos" value={pontos} icon={Sparkles} tone="accent" />

            <div className="flex items-center gap-2 rounded-2xl border border-border-soft bg-surface-2/80 px-3 py-1.5">
              <span className="text-xs text-text-subtle">Vidas</span>

              <Lives total={LIGADO_VIDAS} current={vidas} />
            </div>
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="ligado"
          emoji="🧠"
          objective={`Repita ${LIGADO_NIVEIS} sequências cada vez mais longas com ${LIGADO_VIDAS} vidas.`}
          rules={[
            "As luzes piscam em uma ordem: observe tudo antes de clicar.",
            "Repita a sequência clicando nos botões ou usando as teclas 1, 2, 3 e 4.",
            "Errou? Perde 1 vida e o mesmo nível volta com uma sequência nova.",
            "Cada nível vencido vale 50 pontos e a sequência fica 1 maior (até 10 luzes).",
          ]}
          onStart={iniciar}
          startLabel="Preparar memória"
        />
      ) : fase === "jogando" ? (
        <div className="mx-auto max-w-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-subtle">
            <span className="font-semibold text-text-strong">
              Nível {nivel} · {tamanhoSequencia(nivel)} luzes
            </span>

            <span>
              {etapa === "mostrando"
                ? "👀 Observe a sequência..."
                : etapa === "respondendo"
                  ? `Sua vez: ${entrada.length}/${sequencia.length}`
                  : "Aguarde..."}
            </span>
          </div>

          <Meter value={nivel - 1} max={LIGADO_NIVEIS} tone="primary" />

          <div className="grid grid-cols-2 gap-3">
            {PADS.map((item, indice) => {
              const ativo = padAtivo === indice;
              const errado = padErrado === indice;
              const bloqueado = etapa !== "respondendo";
              return (
                <button
                  key={item.rotulo}
                  type="button"
                  onClick={() => clicarPad(indice)}
                  disabled={bloqueado}
                  aria-label={`${item.rotulo} (tecla ${item.tecla})`}
                  className={cn(
                    "relative grid h-32 place-items-center rounded-3xl border-2 border-white/15 text-white shadow-lg transition-all duration-100 select-none sm:h-40",
                    item.classe,
                    ativo && "scale-[1.04] border-white brightness-125 " + item.brilho,
                    !ativo && !errado && "opacity-65 saturate-75",
                    errado && "exp-shake border-white brightness-150",
                    bloqueado ? "cursor-default" : "cursor-pointer active:scale-95",
                  )}
                >
                  <span className="text-4xl drop-shadow">{item.emoji}</span>

                  <span className="absolute bottom-2 left-3 text-xs font-bold uppercase tracking-wide text-white/90">
                    {item.rotulo}
                  </span>

                  <span className="absolute bottom-2 right-3 rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] font-bold">
                    {item.tecla}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            {etapa === "respondendo" && sequencia.length > 0
              ? sequencia.map((_, indice) => (
                  <span
                    key={indice}
                    className={cn(
                      "h-2 w-2 rounded-full transition-all",
                      indice < entrada.length ? "scale-125 bg-emerald-500" : "bg-border-strong/60",
                    )}
                  />
                ))
              : null}
          </div>

          {mensagem ? (
            <p
              role="status"
              className={cn(
                "flex items-center justify-center gap-1.5 text-center text-sm font-semibold",
                mensagem.tom === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500",
              )}
            >
              {mensagem.tom === "ok" ? <Check className="h-4 w-4" /> : null} {mensagem.texto}
            </p>
          ) : null}
          {etapa === "mostrando" ? (
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-text-subtle">
              <Eye className="h-3.5 w-3.5" /> As luzes acendem sozinhas. Não clique durante a
              exibição.
            </p>
          ) : null}
        </div>
      ) : (
        <ResultPanel
          gameId="ligado"
          title="Tá Ligado?"
          emoji={venceu ? "🧠" : "💫"}
          score={pontos}
          won={venceu}
          headline={venceu ? "Memória de elefante!" : "A sequência ficou grande demais"}
          detail={`Você passou por ${acertosNiveis} nível(is) e chegou ao nível ${Math.min(nivel, LIGADO_NIVEIS)}.`}
          breakdown={[
            { label: `Níveis vencidos (${acertosNiveis})`, value: `${pontos}` },
            { label: "Vidas restantes", value: `${Math.max(0, vidas)}` },
          ]}
          shareText={`Tá Ligado?: cheguei ao nível ${Math.min(nivel, LIGADO_NIVEIS)} e fiz ${pontos} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
