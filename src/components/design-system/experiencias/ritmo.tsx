import { useCallback, useEffect, useRef, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { NotaRitmo } from "@/types/components/experiencias/nota-ritmo";
import { Button } from "@rede-enois/design-system/ui";
import { Music2, Timer, Zap } from "lucide-react";

import { BATIDAS_RITMO, RITMO_DURACAO, RITMO_NOTAS, julgarTempo } from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, ResultPanel, StatChip } from "./ui";

const VELOCIDADE = 0.24; // px por ms

export function Bateria({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [notas, setNotas] = useState<NotaRitmo[]>([]);
  const [agora, setAgora] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [melhorCombo, setMelhorCombo] = useState(0);
  const [contagem, setContagem] = useState({ perfeito: 0, bom: 0, ok: 0, erro: 0 });
  const [flash, setFlash] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  const [venceu, setVenceu] = useState(false);

  const notasRef = useRef<NotaRitmo[]>([]);
  const inicioRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const ativoRef = useRef(false);
  const comboRef = useRef(0);
  const flashTimer = useRef<number | null>(null);

  const limpar = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (flashTimer.current !== null) {
      window.clearTimeout(flashTimer.current);
      flashTimer.current = null;
    }
    ativoRef.current = false;
  }, []);

  useEffect(() => limpar, [limpar]);

  const mostrarFlash = (texto: string, tom: "ok" | "erro") => {
    setFlash({ texto, tom });
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 420);
  };

  const finalizar = useCallback(() => {
    limpar();
    setVenceu(true);
    setFaseJogo("fim");
  }, [limpar]);

  const iniciar = () => {
    limpar();
    const iniciais: NotaRitmo[] = BATIDAS_RITMO.map((tempo) => ({
      tempo,
      julgada: false,
      resultado: null,
    }));
    notasRef.current = iniciais;
    setNotas(iniciais.map((nota) => ({ ...nota })));
    setPontos(0);
    setCombo(0);
    setMelhorCombo(0);
    setContagem({ perfeito: 0, bom: 0, ok: 0, erro: 0 });
    setFlash(null);
    setVenceu(false);
    const preparar = window.setTimeout(() => {
      inicioRef.current = performance.now();
      ativoRef.current = true;
      comboRef.current = 0;
      setFaseJogo("jogando");
      const passo = () => {
        if (!ativoRef.current) return;
        const decorrido = performance.now() - inicioRef.current;
        setAgora(decorrido);
        // Marca notas que passaram da janela sem toque como erro.
        let mudou = false;
        for (const nota of notasRef.current) {
          if (!nota.julgada && decorrido - nota.tempo > 260) {
            nota.julgada = true;
            nota.resultado = "ERROU";
            mudou = true;
            comboRef.current = 0;
            setCombo(0);
            setContagem((valor) => ({ ...valor, erro: valor.erro + 1 }));
          }
        }
        if (mudou) {
          const copia = notasRef.current.map((nota) => ({ ...nota }));
          setNotas(copia);
          mostrarFlash("Errou!", "erro");
        }
        if (decorrido >= RITMO_DURACAO) {
          finalizar();
          return;
        }
        rafRef.current = window.requestAnimationFrame(passo);
      };
      rafRef.current = window.requestAnimationFrame(passo);
    }, 450);
    flashTimer.current = preparar;
  };

  const tocar = useCallback(() => {
    if (fase !== "jogando" || !ativoRef.current) return;
    const decorrido = performance.now() - inicioRef.current;
    let maisProxima: NotaRitmo | null = null;
    let menorDelta = Number.POSITIVE_INFINITY;
    for (const nota of notasRef.current) {
      if (nota.julgada) continue;
      const delta = decorrido - nota.tempo;
      if (Math.abs(delta) <= 260 && Math.abs(delta) < menorDelta) {
        menorDelta = Math.abs(delta);
        maisProxima = nota;
      }
    }
    if (!maisProxima) {
      setFlash({ texto: "Fora do ritmo", tom: "erro" });
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(null), 300);
      return;
    }
    const delta = decorrido - maisProxima.tempo;
    const julgamento = julgarTempo(delta);
    maisProxima.julgada = true;
    maisProxima.resultado = julgamento.rotulo as NotaRitmo["resultado"];
    if (julgamento.pontos > 0) {
      comboRef.current += 1;
      setCombo(comboRef.current);
      setMelhorCombo((valor) => Math.max(valor, comboRef.current));
      setPontos((valor) => valor + julgamento.pontos);
      setContagem((valor) => ({
        ...valor,
        perfeito: valor.perfeito + (julgamento.rotulo === "PERFEITO" ? 1 : 0),
        bom: valor.bom + (julgamento.rotulo === "BOM" ? 1 : 0),
        ok: valor.ok + (julgamento.rotulo === "OK" ? 1 : 0),
      }));
      mostrarFlash(`${julgamento.rotulo} +${julgamento.pontos}`, "ok");
    } else {
      comboRef.current = 0;
      setCombo(0);
      setContagem((valor) => ({ ...valor, erro: valor.erro + 1 }));
      mostrarFlash("Errou!", "erro");
    }
    setNotas(notasRef.current.map((nota) => ({ ...nota })));
  }, [fase]);

  useEffect(() => {
    if (fase !== "jogando") return;
    const aoTeclar = (event: KeyboardEvent) => {
      if ((event.code === "Space" || event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        tocar();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [fase, tocar]);

  const posicaoNota = (tempo: number) => (tempo - agora) * VELOCIDADE - 10;

  const precisao = Math.round(
    ((contagem.perfeito * 100 + contagem.bom * 70 + contagem.ok * 40) / (RITMO_NOTAS * 100)) * 100,
  );

  return (
    <GameFrame
      title="Bateria"
      tagline="Ritmo na batida certa"
      icon={Music2}
      accent="from-pink-500/20 via-transparent to-purple-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Pontos" value={pontos} icon={Zap} tone="accent" />
            <StatChip label="Combo" value={`×${combo}`} icon={Music2} />
            <StatChip label="Precisão" value={`${precisao}%`} icon={Timer} />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="ritmo"
          emoji="🥁"
          objective={`Acerte ${RITMO_NOTAS} batidas no ritmo, com a maior precisão possível.`}
          rules={[
            "As notas deslizam da direita para a esquerda e devem ser tocadas ao cruzar a linha rosa.",
            "Toque com Espaço, Enter ou clicando/tocando no botão da bateria.",
            "PERFEITO vale 100, BOM 60, OK 30; fora da janela ou nota perdida zera o combo.",
            "O combo não multiplica pontos, mas mostra sua consistência — e entra no resultado.",
          ]}
          onStart={iniciar}
          startLabel="Contar a batida"
        />
      ) : fase === "jogando" ? (
        <div className="space-y-4">
          <div className="relative h-36 overflow-hidden rounded-3xl border border-border-soft bg-[linear-gradient(180deg,rgb(20,11,31),rgb(31,16,48))] sm:h-44">
            <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/10" />

            <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between px-4 pb-1 text-[10px] uppercase tracking-widest text-white/40">
              <span>Pista</span>

              <span>Linha de batida →</span>
            </div>

            <div className="absolute right-3 top-0 bottom-0 w-1 rounded-full bg-gradient-to-b from-pink-400 via-fuchsia-400 to-purple-500 shadow-[0_0_22px_rgba(232,121,249,.85)]" />
            {notas.map((nota, indice) => {
              if (nota.julgada) return null;
              return (
                <div
                  key={indice}
                  className="pointer-events-none absolute top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border-2 border-white/70 bg-gradient-to-br from-pink-400 to-purple-500 text-lg text-white shadow-[0_0_18px_rgba(232,121,249,.6)]"
                  style={{ right: posicaoNota(nota.tempo) }}
                >
                  🥁
                </div>
              );
            })}
            {flash ? (
              <div
                className={cn(
                  "exp-pop pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-4 py-1 text-sm font-black",
                  flash.tom === "ok" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white",
                )}
              >
                {flash.texto}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                tocar();
              }}
              aria-label="Tocar a batida"
              className={cn(
                "grid h-24 w-24 touch-none place-items-center rounded-full border-4 border-white/60 bg-gradient-to-br from-pink-500 to-purple-600 text-4xl text-white shadow-xl transition-transform select-none active:scale-90 sm:h-28 sm:w-28",
                combo >= 5 && "exp-glow",
              )}
            >
              🥁
            </button>

            <p className="text-center text-xs text-text-subtle">
              Espaço / Enter / toque aqui · combo ×{combo} ·{" "}
              {notas.filter((nota) => nota.julgada).length}/{RITMO_NOTAS} notas
            </p>
          </div>
        </div>
      ) : (
        <ResultPanel
          gameId="ritmo"
          title="Bateria"
          emoji={precisao >= 70 ? "🥁" : "🎧"}
          score={pontos}
          won={precisao >= 55}
          headline={
            precisao >= 70
              ? "Ritmo na veia!"
              : precisao >= 40
                ? "Deu pra segurar o groove"
                : "A bateria desandou"
          }
          detail={`Precisão de ${precisao}% com melhor combo ×${melhorCombo}.`}
          breakdown={[
            {
              label: "PERFEITO / BOM / OK",
              value: `${contagem.perfeito} / ${contagem.bom} / ${contagem.ok}`,
            },
            { label: "Notas perdidas ou fora", value: `${contagem.erro}` },
            { label: "Melhor combo", value: `×${melhorCombo}` },
          ]}
          shareText={`Bateria: ${pontos} pontos, precisão de ${precisao}% e combo ×${melhorCombo} no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
