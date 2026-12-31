import { useEffect, useRef, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import { Button, Input } from "@rede-enois/design-system/ui";
import { Gauge, Keyboard, Timer, Zap } from "lucide-react";

import {
  MARCHA_PALAVRAS,
  MARCHA_TEMPO,
  bonusTempoMarcha,
  palavrasDaCorrida,
  pontuacaoPalavra,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

export function MeteMarcha({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [palavras, setPalavras] = useState<string[]>(() => palavrasDaCorrida());
  const [indice, setIndice] = useState(0);
  const [digitado, setDigitado] = useState("");
  const [tempo, setTempo] = useState(MARCHA_TEMPO);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [melhorCombo, setMelhorCombo] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  const [abalando, setAbalando] = useState(0);
  const [venceu, setVenceu] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prazoRef = useRef(0);

  const pontuacaoFinal = pontos + bonusTempoMarcha(tempo);
  const palavra = palavras[Math.min(indice, MARCHA_PALAVRAS - 1)] ?? "";

  const iniciar = () => {
    setPalavras(palavrasDaCorrida());
    setIndice(0);
    setDigitado("");
    setTempo(MARCHA_TEMPO);
    setPontos(0);
    setCombo(0);
    setMelhorCombo(0);
    setAcertos(0);
    setMensagem(null);
    setVenceu(false);
    prazoRef.current = Date.now() + MARCHA_TEMPO * 1000;
    setFaseJogo("jogando");
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const finalizar = (ganhou: boolean) => {
    setVenceu(ganhou);
    setFaseJogo("fim");
  };

  useEffect(() => {
    if (fase !== "jogando") return;
    const timer = window.setInterval(() => {
      const restante = Math.max(0, Math.ceil((prazoRef.current - Date.now()) / 1000));
      setTempo(restante);
      if (prazoRef.current <= Date.now()) {
        window.clearInterval(timer);
        finalizar(false);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [fase]);

  const enviar = () => {
    if (fase !== "jogando") return;
    const tentativa = digitado.trim().toUpperCase();
    if (!tentativa) {
      inputRef.current?.focus();
      return;
    }
    if (tentativa === palavra) {
      const proximoCombo = combo + 1;
      const ganhos = pontuacaoPalavra(proximoCombo);
      setPontos((valor) => valor + ganhos);
      setCombo(proximoCombo);
      setMelhorCombo((valor) => Math.max(valor, proximoCombo));
      setAcertos((valor) => valor + 1);
      setDigitado("");
      setMensagem({ texto: `Mandou bem! +${ganhos} pts · combo ×${proximoCombo}`, tom: "ok" });
      if (indice + 1 >= MARCHA_PALAVRAS) {
        setIndice(MARCHA_PALAVRAS);
        finalizar(true);
        return;
      }
      setIndice((valor) => valor + 1);
      inputRef.current?.focus();
      return;
    }
    setCombo(0);
    setAbalando((valor) => valor + 1);
    prazoRef.current = Math.max(Date.now(), prazoRef.current - 2000);
    setTempo(Math.max(0, Math.ceil((prazoRef.current - Date.now()) / 1000)));
    setMensagem({ texto: "Errou: −2 segundos e combo zerado.", tom: "erro" });
    inputRef.current?.focus();
  };

  const progresso = Math.min(1, (indice + (fase === "fim" && venceu ? 0 : 0)) / MARCHA_PALAVRAS);

  return (
    <GameFrame
      title="Mete Marcha"
      tagline="Corrida de digitação contra o relógio"
      icon={Gauge}
      accent="from-amber-500/20 via-transparent to-orange-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip
              label="Tempo"
              value={`${tempo}s`}
              icon={Timer}
              tone={tempo <= 10 ? "danger" : "default"}
            />
            <StatChip label="Pontos" value={pontos} icon={Zap} tone="accent" />
            <StatChip label="Combo" value={`×${combo}`} icon={Gauge} />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="marcha"
          emoji="🏎️"
          objective={`Digite ${MARCHA_PALAVRAS} palavras em ${MARCHA_TEMPO} segundos, sem deixar o combo cair.`}
          rules={[
            "Digite a palavra que aparece e aperte Enter (ou o botão) para acelerar.",
            "Acerto soma 50 pontos + 10 por cada acerto seguido (combo).",
            "Erro tira 2 segundos do relógio e zera o combo.",
            "Cada segundo que sobrar no fim vale 5 pontos de bônus.",
          ]}
          onStart={iniciar}
          startLabel="Largada!"
        />
      ) : fase === "jogando" ? (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl border border-border-soft bg-gradient-to-r from-surface-2 via-surface-3 to-surface-2 p-4">
            <div className="flex items-center justify-between text-xs text-text-subtle">
              <span>
                Palavra {Math.min(indice + 1, MARCHA_PALAVRAS)} de {MARCHA_PALAVRAS}
              </span>

              <span>{acertos} acerto(s)</span>
            </div>

            <div className="relative mt-3 h-9">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border-soft" />
              <div
                className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-primary to-amber-400 transition-all duration-300"
                style={{ width: `${progresso * 100}%` }}
              />

              <div
                className="absolute top-1/2 -translate-y-1/2 text-2xl transition-all duration-300"
                style={{ left: `calc(${progresso * 100}% - 16px)` }}
              >
                🏎️
              </div>
            </div>

            <p className="mt-1 text-center text-[11px] text-text-subtle">
              Largada → Bandeira quadriculada 🏁
            </p>
          </div>

          <form
            key={abalando}
            onSubmit={(event) => {
              event.preventDefault();
              enviar();
            }}
            className={cn("mx-auto max-w-xl space-y-4 text-center", abalando > 0 && "exp-shake")}
          >
            <div className="rounded-3xl border border-border-soft bg-surface-2/70 px-4 py-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-text-subtle">
                Digite agora
              </p>

              <p className="mt-2 select-none break-all text-3xl font-black tracking-[0.18em] text-text-strong sm:text-4xl">
                {palavra}
              </p>
            </div>

            <div className="flex gap-2">
              <Input
                ref={inputRef}
                autoFocus
                aria-label="Digite a palavra"
                value={digitado}
                onChange={(event) => setDigitado(event.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={24}
                placeholder="Digite e aperte Enter"
                className="text-center text-lg font-bold uppercase tracking-widest"
              />

              <Button type="submit" className="w-auto shrink-0 rounded-full px-6">
                Acelerar
              </Button>
            </div>
            {mensagem ? (
              <p
                role="status"
                className={cn(
                  "text-sm font-semibold",
                  mensagem.tom === "ok"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-500",
                )}
              >
                {mensagem.texto}
              </p>
            ) : (
              <p className="text-xs text-text-subtle">Enter envia. Acentos não são necessários.</p>
            )}
          </form>

          <div className="mx-auto max-w-xl">
            <Meter value={tempo} max={MARCHA_TEMPO} tone={tempo <= 10 ? "danger" : "warning"} />

            <p className="mt-1 flex items-center justify-center gap-1 text-center text-xs text-text-subtle">
              <Keyboard className="h-3.5 w-3.5" /> Errar custa 2s · combo atual ×{combo}
            </p>
          </div>
        </div>
      ) : (
        <ResultPanel
          gameId="marcha"
          title="Mete Marcha"
          emoji={venceu ? "🏁" : "⏰"}
          score={pontuacaoFinal}
          won={venceu}
          headline={venceu ? "Bandeira quadriculada!" : "O relógio cortou a corrida"}
          detail={`${acertos} de ${MARCHA_PALAVRAS} palavras em ${MARCHA_TEMPO - tempo}s, melhor combo ×${melhorCombo}.`}
          breakdown={[
            { label: `Acertos e combo`, value: `${pontos}` },
            { label: `Bônus de tempo (${tempo}s × 5)`, value: `${bonusTempoMarcha(tempo)}` },
          ]}
          shareText={`Mete Marcha: ${acertos}/${MARCHA_PALAVRAS} palavras, combo ×${melhorCombo} e ${pontuacaoFinal} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
