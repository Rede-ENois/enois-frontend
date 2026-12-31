import { useCallback, useEffect, useRef, useState } from "react";

import type { CapturaPesca } from "@/types/components/experiencias/captura-pesca";
import type { EtapaPesca } from "@/types/components/experiencias/etapa-pesca";
import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { Peixe } from "@/types/experiencias/peixe";
import { Button } from "@rede-enois/design-system/ui";
import { Anchor, Fish, Sparkles, Timer } from "lucide-react";

import {
  PEIXES,
  PESCA_ISCAS,
  PESCA_JANELA,
  pontuacaoPeixe,
  sortearPeixe,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

export function Pescaria({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [etapa, setEtapa] = useState<EtapaPesca>("pronto");
  const [iscas, setIscas] = useState(PESCA_ISCAS);
  const [pontos, setPontos] = useState(0);
  const [peixeAtual, setPeixeAtual] = useState<Peixe | null>(null);
  const [tensao, setTensao] = useState(0);
  const [progresso, setProgresso] = useState(0);
  const [capturas, setCapturas] = useState<CapturaPesca[]>([]);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" | "neutro" } | null>(
    null,
  );
  const [tensaoMaxima, setTensaoMaxima] = useState(0);
  const [aguentando, setAguentando] = useState(false);

  const segurandoRef = useRef(false);
  const tensaoRef = useRef(0);
  const progressoRef = useRef(0);
  const peixeRef = useRef<Peixe | null>(null);
  const tensaoMaxRef = useRef(0);
  const finalizadoRef = useRef(false);

  const limparPesca = () => {
    segurandoRef.current = false;
    tensaoRef.current = 0;
    progressoRef.current = 0;
    tensaoMaxRef.current = 0;
    peixeRef.current = null;
    finalizadoRef.current = false;
    setAguentando(false);
  };

  const iniciar = () => {
    limparPesca();
    setIscas(PESCA_ISCAS);
    setPontos(0);
    setCapturas([]);
    setPeixeAtual(null);
    setTensao(0);
    setProgresso(0);
    setMensagem(null);
    setEtapa("pronto");
    setFaseJogo("jogando");
  };

  // Espera o peixe morder.
  useEffect(() => {
    if (fase !== "jogando" || etapa !== "esperando") return;
    const timer = window.setTimeout(
      () => {
        setEtapa("fisgando");
      },
      650 + Math.random() * 1700,
    );
    return () => window.clearTimeout(timer);
  }, [etapa, fase]);

  // Janela para puxar a vara; se passar, o peixe escapa.
  useEffect(() => {
    if (fase !== "jogando" || etapa !== "fisgando") return;
    const timer = window.setTimeout(() => {
      finalizadoRef.current = true;
      setCapturas((lista) => [
        ...lista,
        { peixe: null, pontos: 0, tensaoMaxima: 0, sucesso: false },
      ]);
      setMensagem({ texto: "O peixe escapou! A isca foi embora.", tom: "erro" });
      setEtapa("resultado");
    }, PESCA_JANELA);
    return () => window.clearTimeout(timer);
  }, [etapa, fase]);

  // FaseJogo de recolhimento: segurar puxa e aumenta a tensão; soltar alivia.
  useEffect(() => {
    if (fase !== "jogando" || etapa !== "puxando") return;
    const timer = window.setInterval(() => {
      if (finalizadoRef.current) return;
      const peixe = peixeRef.current;
      if (!peixe) return;
      let proximaTensao = tensaoRef.current;
      let proximoProgresso = progressoRef.current;
      if (segurandoRef.current) {
        proximoProgresso = Math.min(100, proximoProgresso + 1.05 * peixe.forca);
        proximaTensao = Math.min(100, proximaTensao + 2.35 * peixe.forca);
      } else {
        proximaTensao = Math.max(0, proximaTensao - 3.1);
        proximoProgresso = Math.max(0, proximoProgresso - 0.35);
      }
      tensaoRef.current = proximaTensao;
      progressoRef.current = proximoProgresso;
      tensaoMaxRef.current = Math.max(tensaoMaxRef.current, proximaTensao);
      setTensao(proximaTensao);
      setProgresso(proximoProgresso);
      setTensaoMaxima(tensaoMaxRef.current);

      if (proximaTensao >= 100) {
        finalizadoRef.current = true;
        const ganho = 0;
        setCapturas((lista) => [
          ...lista,
          { peixe, pontos: ganho, tensaoMaxima: Math.round(tensaoMaxRef.current), sucesso: false },
        ]);
        setMensagem({ texto: `A linha arrebentou! O ${peixe.nome} levou a isca.`, tom: "erro" });
        segurandoRef.current = false;
        setAguentando(false);
        setEtapa("resultado");
        setTensao(100);
        return;
      }
      if (proximoProgresso >= 100) {
        finalizadoRef.current = true;
        const maximo = Math.round(tensaoMaxRef.current);
        const ganho = pontuacaoPeixe(peixe.pontos, maximo);
        setPontos((valor) => valor + ganho);
        setCapturas((lista) => [
          ...lista,
          { peixe, pontos: ganho, tensaoMaxima: maximo, sucesso: true },
        ]);
        setMensagem({
          texto:
            maximo <= 65
              ? `${peixe.nome} fisgado com linha tranquila! +${ganho} pts (bônus de 50%)`
              : `${peixe.nome} fisgado! +${ganho} pts`,
          tom: "ok",
        });
        setEtapa("resultado");
        segurandoRef.current = false;
        setAguentando(false);
        setTensao(maximo);
        setProgresso(100);
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [etapa, fase]);

  // Controles de segurar: ponteiro e espaço.
  useEffect(() => {
    if (fase !== "jogando" || etapa !== "puxando") return;
    const soltar = () => {
      segurandoRef.current = false;
      setAguentando(false);
    };
    const aoTeclar = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") {
        event.preventDefault();
        if (!event.repeat) {
          segurandoRef.current = true;
          setAguentando(true);
        }
      }
    };
    const aoSoltarTecla = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") soltar();
    };
    window.addEventListener("keyup", aoSoltarTecla);
    window.addEventListener("keydown", aoTeclar);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => {
      window.removeEventListener("keyup", aoSoltarTecla);
      window.removeEventListener("keydown", aoTeclar);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
      soltar();
    };
  }, [etapa, fase]);

  const lancar = () => {
    if (fase !== "jogando" || iscas <= 0) return;
    limparPesca();
    setIscas((valor) => valor - 1);
    setMensagem(null);
    setPeixeAtual(null);
    setTensao(0);
    setProgresso(0);
    setTensaoMaxima(0);
    setEtapa("esperando");
  };

  const puxar = () => {
    if (etapa !== "fisgando") return;
    const peixe = sortearPeixe();
    peixeRef.current = peixe;
    setPeixeAtual(peixe);
    tensaoRef.current = 0;
    progressoRef.current = 0;
    tensaoMaxRef.current = 0;
    finalizadoRef.current = false;
    setTensao(0);
    setProgresso(0);
    setTensaoMaxima(0);
    setMensagem({
      texto:
        peixe.forca >= 1.35
          ? "Parece pesado! Segure e solte para não arrebentar a linha."
          : "Peixe na linha! Segure para recolher, solte para aliviar a tensão.",
      tom: "neutro",
    });
    setEtapa("puxando");
  };

  const continuar = () => {
    if (iscas <= 0) {
      setFaseJogo("fim");
      return;
    }
    setMensagem(null);
    setPeixeAtual(null);
    setTensao(0);
    setProgresso(0);
    setTensaoMaxima(0);
    setEtapa("pronto");
  };

  const totalCapturado = capturas.filter((item) => item.sucesso).length;
  const venceu = totalCapturado >= 3;

  return (
    <GameFrame
      title="Pescaria"
      tagline="Paciência, reflexo e tensão na linha"
      icon={Fish}
      accent="from-blue-500/20 via-transparent to-teal-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Pontos" value={pontos} icon={Sparkles} tone="accent" />
            <StatChip
              label="Iscas"
              value={iscas}
              icon={Anchor}
              tone={iscas <= 2 ? "danger" : "default"}
            />
            <StatChip label="Peixes" value={`${totalCapturado}/${PESCA_ISCAS}`} icon={Fish} />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="pesca"
          emoji="🎣"
          objective={`Use ${PESCA_ISCAS} iscas para fisgar o máximo de peixes — cada um tem força e valor diferentes.`}
          rules={[
            "Lance a isca e espere o peixe morder: quando aparecer PUXA!, toque no botão dentro da janela.",
            "Na hora de recolher, segure (botão ou Espaço) para puxar e solte para aliviar a tensão.",
            "Se a tensão chegar a 100, a linha arrebenta e o peixe leva a isca.",
            "Peixe recolhido com tensão máxima até 65 rende 50% de bônus. Raro vale mais pontos.",
          ]}
          onStart={iniciar}
          startLabel="Pegar a vara"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-3">
            <div className="relative h-64 overflow-hidden rounded-3xl border border-blue-500/25 bg-[linear-gradient(180deg,#0b2a4a_0%,#0e4a73_45%,#0a3350_100%)] sm:h-72">
              <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 py-2 text-[11px] text-sky-100/70">
                <span>Rio do Énóis</span>

                <span>
                  {etapa === "esperando"
                    ? "Aguardando..."
                    : etapa === "fisgando"
                      ? "Mordeu!"
                      : etapa === "puxando"
                        ? "Recolhendo!"
                        : ""}
                </span>
              </div>

              <div className="absolute inset-x-0 bottom-0 h-24 bg-[radial-gradient(ellipse_at_top,rgba(125,211,252,.22),transparent_65%)]" />

              {etapa === "esperando" || etapa === "fisgando" ? (
                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                  <div className="h-16 w-px bg-white/30" />

                  <div
                    className={cn(
                      "relative grid h-12 w-12 place-items-center rounded-full bg-rose-500 text-lg shadow-lg",
                      etapa === "esperando" ? "exp-float" : "exp-shake",
                    )}
                  >
                    🎣
                    <span className="absolute -bottom-1.5 h-2 w-2 rounded-full bg-white/70" />
                  </div>
                  {etapa === "fisgando" ? (
                    <span className="exp-pop mt-3 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950">
                      PUXA! Toque agora!
                    </span>
                  ) : (
                    <span className="mt-3 text-xs text-sky-100/70">Linha na água...</span>
                  )}
                </div>
              ) : null}

              {peixeAtual && (etapa === "puxando" || etapa === "resultado") ? (
                <div className="absolute inset-0 grid place-items-center">
                  <div
                    className={cn("flex flex-col items-center", etapa === "puxando" && "exp-pulse")}
                  >
                    <span className="text-6xl drop-shadow">{peixeAtual.emoji}</span>

                    <span className="mt-1 rounded-full bg-black/30 px-3 py-0.5 text-xs font-bold text-white">
                      {peixeAtual.nome} · força {peixeAtual.forca.toFixed(2)}
                    </span>
                  </div>
                </div>
              ) : null}

              {etapa === "pronto" ? (
                <div className="absolute inset-0 grid place-items-center text-center">
                  <div>
                    <span className="text-5xl">🌊</span>

                    <p className="mt-2 text-sm text-sky-100/80">
                      {iscas > 0
                        ? "Tudo calmo. Lance a isca e tente a sorte."
                        : "As iscas acabaram."}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {etapa === "puxando" ? (
              <div className="space-y-2 rounded-2xl border border-border-soft bg-surface-2/70 p-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1 text-text-strong">
                    <Timer className="h-3.5 w-3.5" /> Recolhimento
                  </span>

                  <span className="text-text-strong">{Math.round(progresso)}%</span>
                </div>

                <Meter value={progresso} max={100} tone="success" />

                <div className="flex items-center justify-between text-xs font-semibold">
                  <span
                    className={cn(
                      "flex items-center gap-1",
                      tensao > 75 ? "text-rose-500" : "text-text-strong",
                    )}
                  >
                    Tensão da linha
                  </span>

                  <span
                    className={cn(
                      "tabular-nums",
                      tensao > 75 ? "text-rose-500" : "text-text-strong",
                    )}
                  >
                    {Math.round(tensao)}/100
                  </span>
                </div>

                <Meter
                  value={tensao}
                  max={100}
                  tone={tensao > 75 ? "danger" : tensao > 55 ? "warning" : "primary"}
                />

                <p className="text-center text-[11px] text-text-subtle">
                  Tensão máxima: {Math.round(tensaoMaxima)} · até 65 garante bônus de 50%
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {etapa === "pronto" ? (
                <Button
                  size="lg"
                  className="w-auto rounded-full px-8"
                  disabled={iscas <= 0}
                  onClick={lancar}
                >
                  <Anchor className="h-4 w-4" /> Lançar isca ({iscas} restante
                  {iscas === 1 ? "" : "s"})
                </Button>
              ) : null}
              {etapa === "esperando" ? (
                <Button size="lg" className="w-auto rounded-full px-8" disabled>
                  Aguardando o peixe...
                </Button>
              ) : null}
              {etapa === "fisgando" ? (
                <Button
                  size="lg"
                  className="exp-glow w-auto rounded-full bg-amber-500 px-10 text-base text-amber-950 hover:bg-amber-400"
                  onClick={puxar}
                >
                  PUXA! Puxar a vara
                </Button>
              ) : null}
              {etapa === "puxando" ? (
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    segurandoRef.current = true;
                    setAguentando(true);
                  }}
                  onPointerUp={() => {
                    segurandoRef.current = false;
                    setAguentando(false);
                  }}
                  onPointerLeave={() => {
                    segurandoRef.current = false;
                    setAguentando(false);
                  }}
                  className={cn(
                    "h-20 w-full max-w-sm touch-none rounded-2xl border-2 border-blue-400/60 text-center text-base font-black text-white shadow-lg transition-all select-none",
                    aguentando
                      ? "scale-[.98] bg-blue-600 shadow-inner"
                      : "bg-gradient-to-b from-blue-500 to-blue-700 hover:from-blue-400",
                  )}
                >
                  {aguentando
                    ? "🔒 Segurando — solte para aliviar!"
                    : "🖐️ Segure aqui para puxar (ou Espaço)"}
                </button>
              ) : null}
              {etapa === "resultado" ? (
                <Button size="lg" className="w-auto rounded-full px-8" onClick={continuar}>
                  {iscas > 0 ? "Próximo lançamento" : "Ver resultado"}
                </Button>
              ) : null}
            </div>
          </div>

          <aside className="space-y-3">
            {mensagem ? (
              <p
                role="status"
                className={cn(
                  "rounded-2xl px-3 py-2 text-sm font-medium",
                  mensagem.tom === "ok"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : mensagem.tom === "erro"
                      ? "bg-rose-500/10 text-rose-500"
                      : "bg-surface-2 text-text-strong",
                )}
              >
                {mensagem.texto}
              </p>
            ) : null}

            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Balde de peixes ({totalCapturado})
              </p>
              {capturas.length === 0 ? (
                <p className="mt-2 text-xs text-text-subtle">
                  Nada fisgado ainda. O rio está esperando.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {capturas.map((item, indice) => (
                    <li
                      key={`${item.peixe?.nome ?? "peixe"}-${indice}`}
                      className={cn(
                        "exp-slide flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs",
                        item.sucesso
                          ? "border-emerald-500/30 bg-emerald-500/10"
                          : "border-border-soft bg-surface-card text-text-subtle",
                      )}
                    >
                      <span className="text-xl">
                        {item.sucesso && item.peixe ? item.peixe.emoji : "🪝"}
                      </span>

                      <span className="flex-1 font-semibold text-text-strong">
                        {item.sucesso && item.peixe ? item.peixe.nome : "Escapou"}
                      </span>

                      <span className="font-bold text-text-strong">
                        {item.sucesso ? `+${item.pontos}` : "0"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-border-soft bg-surface-2/60 p-3 text-[11px] text-text-subtle">
              <p className="font-bold uppercase tracking-wide">Tabela de peixes</p>

              <ul className="mt-2 space-y-1">
                {PEIXES.map((peixe) => (
                  <li key={peixe.nome} className="flex items-center justify-between gap-2">
                    <span>
                      {peixe.emoji} {peixe.nome}
                    </span>

                    <span>
                      {peixe.pontos} pts · força {peixe.forca.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="pesca"
          title="Pescaria"
          emoji={venceu ? "🐟" : "🪝"}
          score={pontos}
          won={venceu}
          headline={venceu ? "Cesta cheia de peixe!" : "O rio levou quase tudo"}
          detail={`${totalCapturado} peixe(s) fisgado(s) em ${PESCA_ISCAS} isca(s).`}
          breakdown={capturas.map((item, indice) => ({
            label:
              item.sucesso && item.peixe
                ? `${indice + 1}. ${item.peixe.nome} (tensão ${item.tensaoMaxima})`
                : `${indice + 1}. ${item.peixe?.nome ?? "Peixe"} — escapou`,
            value: item.sucesso ? `+${item.pontos}` : "0",
          }))}
          shareText={`Pescaria: fisguei ${totalCapturado} peixes e fiz ${pontos} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
