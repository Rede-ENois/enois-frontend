import { useEffect, useRef, useState } from "react";

import type { AlvoMosca } from "@/types/components/experiencias/alvo-mosca";
import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import { Button } from "@rede-enois/design-system/ui";
import { Crosshair, Flame, Target } from "lucide-react";

import { MOSCA_ALVOS, MOSCA_VIDAS, pontuacaoNaMosca } from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Lives, Meter, ResultPanel, StatChip } from "./ui";

function duracaoAlvo(rodada: number) {
  return Math.max(950, 1550 - rodada * 55);
}

export function NaMosca({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [rodada, setRodada] = useState(1);
  const [vidas, setVidas] = useState(MOSCA_VIDAS);
  const [pontos, setPontos] = useState(0);
  const [acertos, setAcertos] = useState(0);
  const [naMosca, setNaMosca] = useState(0);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  const [alvoVisual, setAlvoVisual] = useState<AlvoMosca | null>(null);
  const [sequencia, setSequencia] = useState(0);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const alvoRef = useRef<AlvoMosca | null>(null);
  const vidasRef = useRef(MOSCA_VIDAS);
  const rodadaRef = useRef(1);
  const resolvidoRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const limparTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => limparTimers, []);

  const iniciar = () => {
    limparTimers();
    setRodada(1);
    setVidas(MOSCA_VIDAS);
    setPontos(0);
    setAcertos(0);
    setNaMosca(0);
    setMensagem(null);
    setAlvoVisual(null);
    alvoRef.current = null;
    vidasRef.current = MOSCA_VIDAS;
    rodadaRef.current = 1;
    resolvidoRef.current = false;
    setSequencia((valor) => valor + 1);
    setFaseJogo("jogando");
  };

  const resolverAlvo = (ganho: number, texto: string, tom: "ok" | "erro", foiNaMosca = false) => {
    if (resolvidoRef.current) return;
    resolvidoRef.current = true;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    alvoRef.current = null;
    setAlvoVisual(null);
    setMensagem({ texto, tom });
    if (ganho > 0) {
      setPontos((valor) => valor + ganho);
      setAcertos((valor) => valor + 1);
      if (foiNaMosca) setNaMosca((valor) => valor + 1);
    } else {
      const restantes = vidasRef.current - 1;
      vidasRef.current = restantes;
      setVidas(restantes);
    }
    const atual = rodadaRef.current;
    const vidasRestantes = vidasRef.current;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (vidasRestantes <= 0 || atual >= MOSCA_ALVOS) {
        setFaseJogo("fim");
        return;
      }
      const proxima = atual + 1;
      rodadaRef.current = proxima;
      setRodada(proxima);
      resolvidoRef.current = false;
      setSequencia((valor) => valor + 1);
    }, 480);
  };

  useEffect(() => {
    if (fase !== "jogando") return;
    const arena = arenaRef.current;
    if (!arena) return;
    const largura = arena.clientWidth;
    const altura = arena.clientHeight;
    const indiceRodada = rodadaRef.current;
    const raioBase = Math.max(30, 58 - indiceRodada * 2);
    const margem = raioBase + 6;
    const angulo = Math.random() * Math.PI * 2;
    const velocidade = (46 + indiceRodada * 11) * (0.75 + Math.random() * 0.5);
    const alvo: AlvoMosca = {
      x: margem + Math.random() * Math.max(1, largura - margem * 2),
      y: margem + Math.random() * Math.max(1, altura - margem * 2),
      vx: Math.cos(angulo) * velocidade,
      vy: Math.sin(angulo) * velocidade,
      raioBase,
      raio: raioBase,
      progresso: 0,
      chave: indiceRodada,
    };
    alvoRef.current = alvo;
    setAlvoVisual(alvo);
    resolvidoRef.current = false;
    const duracao = duracaoAlvo(indiceRodada);
    const inicio = performance.now();
    let anterior = inicio;
    const passo = (agora: number) => {
      const atual = alvoRef.current;
      if (!atual || resolvidoRef.current) return;
      const dt = Math.min(48, agora - anterior) / 1000;
      anterior = agora;
      atual.x += atual.vx * dt;
      atual.y += atual.vy * dt;
      if (atual.x < atual.raioBase && atual.vx < 0) atual.vx *= -1;
      if (atual.x > largura - atual.raioBase && atual.vx > 0) atual.vx *= -1;
      if (atual.y < atual.raioBase && atual.vy < 0) atual.vy *= -1;
      if (atual.y > altura - atual.raioBase && atual.vy > 0) atual.vy *= -1;
      atual.x = Math.max(atual.raioBase, Math.min(largura - atual.raioBase, atual.x));
      atual.y = Math.max(atual.raioBase, Math.min(altura - atual.raioBase, atual.y));
      atual.progresso = Math.min(1, (agora - inicio) / duracao);
      atual.raio = atual.raioBase * (1 - 0.42 * atual.progresso);
      setAlvoVisual({ ...atual });
      if (atual.progresso >= 1) {
        resolverAlvo(0, "O alvo escapou! −1 vida", "erro");
        return;
      }
      rafRef.current = window.requestAnimationFrame(passo);
    };
    rafRef.current = window.requestAnimationFrame(passo);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [fase, sequencia]);

  const clicar = (event: React.MouseEvent<HTMLDivElement>) => {
    if (fase !== "jogando") return;
    const arena = arenaRef.current;
    const alvo = alvoRef.current;
    if (!arena || !alvo || resolvidoRef.current) return;
    const rect = arena.getBoundingClientRect();
    const dx = event.clientX - rect.left - alvo.x;
    const dy = event.clientY - rect.top - alvo.y;
    const distancia = Math.hypot(dx, dy);
    if (distancia > alvo.raio) {
      resolverAlvo(0, "Errou o alvo! −1 vida", "erro");
      return;
    }
    const resultado = pontuacaoNaMosca(distancia / alvo.raio);
    resolverAlvo(
      resultado.pontos,
      `${resultado.rotulo} +${resultado.pontos}`,
      "ok",
      resultado.pontos === 100,
    );
  };

  const venceu = vidas > 0 && rodada >= MOSCA_ALVOS && pontos > 0;

  return (
    <GameFrame
      title="Na Mosca"
      tagline="Alvos que encolhem e fogem"
      icon={Target}
      accent="from-sky-500/20 via-transparent to-cyan-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Alvo" value={`${rodada}/${MOSCA_ALVOS}`} icon={Crosshair} />
            <StatChip label="Pontos" value={pontos} tone="accent" />

            <div className="flex items-center gap-2 rounded-2xl border border-border-soft bg-surface-2/80 px-3 py-1.5">
              <span className="text-xs text-text-subtle">Vidas</span>

              <Lives total={MOSCA_VIDAS} current={vidas} />
            </div>
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="mosca"
          emoji="🎯"
          objective={`Acerte ${MOSCA_ALVOS} alvos antes que fujam; você tem ${MOSCA_VIDAS} vidas.`}
          rules={[
            "O alvo aparece, se move e encolhe: clique ou toque nele antes do tempo acabar.",
            "Centro vale 100, boa pontaria 70 e raspão 40. Clique fora do alvo custa 1 vida.",
            "Se o tempo acabar, o alvo escapa e também custa 1 vida.",
            "A partir do 5º alvo eles ficam menores, mais rápidos e mais ariscos.",
          ]}
          onStart={iniciar}
          startLabel="Mirar"
        />
      ) : fase === "jogando" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-subtle">
            <span>
              Alvo {rodada} de {MOSCA_ALVOS} · acertos {acertos} · na mosca {naMosca}
            </span>

            <span>Tempo do alvo</span>
          </div>

          <div
            ref={arenaRef}
            onClick={clicar}
            role="application"
            aria-label="Arena de alvos: clique no alvo para acertar"
            className="relative h-[340px] w-full cursor-crosshair touch-none select-none overflow-hidden rounded-3xl border border-border-soft bg-[radial-gradient(circle_at_50%_25%,rgba(56,189,248,0.2),transparent_60%),linear-gradient(180deg,rgb(11,18,32),rgb(17,24,39))] sm:h-[420px]"
          >
            <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.15)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.15)_1px,transparent_1px)] [background-size:40px_40px]" />
            {alvoVisual ? (
              <div
                key={alvoVisual.chave}
                className="pointer-events-none absolute"
                style={{
                  left: alvoVisual.x,
                  top: alvoVisual.y,
                  width: alvoVisual.raio * 2,
                  height: alvoVisual.raio * 2,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <div className="absolute inset-0 rounded-full border-2 border-rose-400 bg-rose-500/25 shadow-[0_0_30px_rgba(244,63,94,0.55)]" />
                <div className="absolute inset-[18%] rounded-full border-2 border-white/80 bg-rose-500/40" />
                <div className="absolute inset-[36%] rounded-full border-2 border-amber-300 bg-amber-400/80" />
                <div className="absolute inset-[52%] rounded-full bg-white" />

                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-lg">
                  🎯
                </span>
              </div>
            ) : null}
            {mensagem ? (
              <div
                role="status"
                className={cn(
                  "exp-pop pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-bold shadow-lg",
                  mensagem.tom === "ok" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white",
                )}
              >
                {mensagem.texto}
              </div>
            ) : null}
            {!alvoVisual && !mensagem ? (
              <div className="absolute inset-0 grid place-items-center text-sm text-white/70">
                Preparando o próximo alvo...
              </div>
            ) : null}
          </div>

          <Meter
            value={alvoVisual ? 1 - alvoVisual.progresso : 0}
            max={1}
            tone={alvoVisual && alvoVisual.progresso > 0.7 ? "danger" : "primary"}
          />

          <p className="text-center text-xs text-text-subtle">
            Clique no alvo. Fora dele custa vida. {naMosca >= 3 ? "🔥 Mira calibrada!" : ""}
          </p>
        </div>
      ) : (
        <ResultPanel
          gameId="mosca"
          title="Na Mosca"
          emoji={venceu ? "🏹" : "💨"}
          score={pontos}
          won={venceu}
          headline={venceu ? "Pontaria de atirador!" : "Os alvos levaram a melhor"}
          detail={`Acertou ${acertos} de ${MOSCA_ALVOS} alvos, ${naMosca} na mosca, e terminou com ${Math.max(0, vidas)} vida(s).`}
          breakdown={[
            { label: "Alvos acertados", value: `${acertos}` },
            { label: "Na mosca (100 pts)", value: `${naMosca}` },
            { label: "Vidas restantes", value: `${Math.max(0, vidas)}` },
          ]}
          shareText={`Na Mosca: ${pontos} pontos, ${acertos} alvos acertados e ${naMosca} na mosca no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
