import { useEffect, useRef, useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { Receita } from "@/types/experiencias/receita";
import { Button } from "@rede-enois/design-system/ui";
import { Check, ChefHat, Flame, Timer } from "lucide-react";

import {
  DEURUIM_PEDIDOS,
  DEURUIM_TEMPO,
  DEURUIM_VIDAS,
  embaralhar,
  pedidosDeuRuim,
  pontuacaoDeuRuim,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Lives, Meter, ResultPanel, StatChip } from "./ui";

function estadoPedidos() {
  const pedidos = pedidosDeuRuim();
  const ordens = pedidos.map((pedido) => embaralhar(pedido.passos.map((_, indice) => indice)));
  return { pedidos, ordens };
}

export function DeuRuim({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [pedidos, setPedidos] = useState<Receita[]>(() => estadoPedidos().pedidos);
  const [ordens, setOrdens] = useState<number[][]>([]);
  const [pedidoAtual, setPedidoAtual] = useState(0);
  const [passoAtual, setPassoAtual] = useState(0);
  const [passosFeitos, setPassosFeitos] = useState(0);
  const [receitasCompletas, setReceitasCompletas] = useState(0);
  const [vidas, setVidas] = useState(DEURUIM_VIDAS);
  const [tempo, setTempo] = useState(DEURUIM_TEMPO);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  const [abalando, setAbalando] = useState(0);
  const [concluido, setConcluido] = useState(false);
  const prazoRef = useRef(0);

  const pontuacao = pontuacaoDeuRuim(passosFeitos, receitasCompletas);
  const pedido = pedidos[Math.min(pedidoAtual, DEURUIM_PEDIDOS - 1)]!;
  const ordemBotoes = ordens[Math.min(pedidoAtual, DEURUIM_PEDIDOS - 1)] ?? [];

  const iniciar = () => {
    const novo = estadoPedidos();
    setPedidos(novo.pedidos);
    setOrdens(novo.ordens);
    setPedidoAtual(0);
    setPassoAtual(0);
    setPassosFeitos(0);
    setReceitasCompletas(0);
    setVidas(DEURUIM_VIDAS);
    setTempo(DEURUIM_TEMPO);
    setMensagem(null);
    setAbalando(0);
    setConcluido(false);
    prazoRef.current = Date.now() + DEURUIM_TEMPO * 1000;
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
        setFaseJogo("fim");
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [fase]);

  const clicarPasso = (passo: number) => {
    if (fase !== "jogando") return;
    if (passo !== passoAtual) {
      const restantes = vidas - 1;
      setVidas(restantes);
      prazoRef.current -= 3000;
      setTempo((valor) => Math.max(0, valor - 3));
      setAbalando((valor) => valor + 1);
      setMensagem({
        texto: "Deu ruim! Esse não é o próximo passo. −3 segundos e −1 vida.",
        tom: "erro",
      });
      if (restantes <= 0) {
        setConcluido(false);
        setFaseJogo("fim");
      }
      return;
    }
    const proximoPasso = passoAtual + 1;
    setPassosFeitos((valor) => valor + 1);
    if (proximoPasso >= pedido.passos.length) {
      const completo = receitasCompletas + 1;
      setReceitasCompletas(completo);
      if (pedidoAtual + 1 >= DEURUIM_PEDIDOS) {
        setMensagem({
          texto: `Pedido de ${pedido.nome} pronto! Todos os pedidos saíram!`,
          tom: "ok",
        });
        setConcluido(true);
        setFaseJogo("fim");
        return;
      }
      setMensagem({
        texto: `Pedido de ${pedido.nome} pronto! +100 de bônus. Chegou ${pedidos[pedidoAtual + 1]!.nome}.`,
        tom: "ok",
      });
      setPedidoAtual((valor) => valor + 1);
      setPassoAtual(0);
      return;
    }
    setPassoAtual(proximoPasso);
    setMensagem({ texto: `Mandou bem: ${pedido.passos[passo]!.texto}.`, tom: "ok" });
  };

  return (
    <GameFrame
      title="Deu Ruim"
      tagline="Cozinha de boteco sob pressão"
      icon={Flame}
      accent="from-red-500/20 via-transparent to-orange-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip
              label="Tempo"
              value={`${tempo}s`}
              icon={Timer}
              tone={tempo <= 12 ? "danger" : "default"}
            />
            <StatChip label="Pontos" value={pontuacao} icon={ChefHat} tone="accent" />

            <div className="flex items-center gap-2 rounded-2xl border border-border-soft bg-surface-2/80 px-3 py-1.5">
              <span className="text-xs text-text-subtle">Vidas</span>

              <Lives total={DEURUIM_VIDAS} current={vidas} />
            </div>
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="deuruim"
          emoji="🍳"
          objective={`Monte ${DEURUIM_PEDIDOS} receitas na ordem certa em ${DEURUIM_TEMPO}s, com ${DEURUIM_VIDAS} vidas.`}
          rules={[
            "Cada pedido mostra os ingredientes e etapas embaralhados: clique na ordem certa da receita.",
            "Cada passo certo vale 20 pontos; completar a receita dá +100.",
            "Passo errado custa 1 vida e 3 segundos do relógio.",
            "A receita pode ser qualquer uma do cardápio: leia com calma antes de clicar.",
          ]}
          onStart={iniciar}
          startLabel="Acender o fogão"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[.8fr_1.2fr]">
          <div className="space-y-3">
            <div className="rounded-3xl border border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-surface-2 p-4">
              <div className="flex items-center justify-between text-xs text-text-subtle">
                <span>
                  Pedido {Math.min(pedidoAtual + 1, DEURUIM_PEDIDOS)} de {DEURUIM_PEDIDOS}
                </span>

                <span>{pedidoAtual} pronto(s)</span>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-surface-card text-4xl shadow-inner">
                  {pedido.emoji}
                </span>

                <div>
                  <p className="text-xs uppercase tracking-wide text-text-subtle">Preparando</p>

                  <p className="text-xl font-black text-text-strong">{pedido.nome}</p>

                  <p className="text-xs text-text-subtle">
                    Passo {Math.min(passoAtual + 1, pedido.passos.length)} de {pedido.passos.length}
                  </p>
                </div>
              </div>

              <Meter
                value={passoAtual}
                max={pedido.passos.length}
                tone="warning"
                className="mt-3"
              />

              <div className="mt-3 flex flex-wrap gap-1.5">
                {pedido.passos.map((item, indice) => (
                  <span
                    key={item.texto}
                    className={cn(
                      "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]",
                      indice < passoAtual
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-dashed border-border-soft text-text-subtle",
                    )}
                  >
                    {indice < passoAtual ? <Check className="h-3 w-3" /> : null}
                    {indice < passoAtual ? item.texto : `passo ${indice + 1}`}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border-soft bg-surface-2/60 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Fila de pedidos
              </p>

              <ul className="mt-2 space-y-1.5">
                {pedidos.map((item, indice) => (
                  <li key={item.nome} className="flex items-center justify-between text-xs">
                    <span
                      className={cn(
                        "flex items-center gap-1.5",
                        indice < pedidoAtual
                          ? "text-emerald-600 line-through dark:text-emerald-400"
                          : indice === pedidoAtual
                            ? "font-bold text-text-strong"
                            : "text-text-subtle",
                      )}
                    >
                      <span>{item.emoji}</span> {item.nome}
                    </span>

                    <span className="text-text-subtle">
                      {indice < pedidoAtual
                        ? "saiu"
                        : indice === pedidoAtual
                          ? "no fogo"
                          : "na fila"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <Meter value={tempo} max={DEURUIM_TEMPO} tone={tempo <= 12 ? "danger" : "primary"} />
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
              Qual é o próximo passo de {pedido.nome}?
            </p>

            <div
              key={abalando}
              className={cn("grid gap-2 sm:grid-cols-2", abalando > 0 && "exp-shake")}
            >
              {ordemBotoes.map((indicePasso) => {
                const item = pedido.passos[indicePasso]!;
                const jaFeito = indicePasso < passoAtual;
                return (
                  <Button
                    key={item.texto}
                    type="button"
                    variant="outline"
                    disabled={jaFeito}
                    onClick={() => clicarPasso(indicePasso)}
                    className={cn(
                      "h-auto min-h-14 w-full justify-start whitespace-normal rounded-2xl border-border-soft bg-surface-card px-4 py-3 text-left text-sm font-semibold",
                      jaFeito && "opacity-35",
                    )}
                  >
                    <span className="mr-2 text-xl">{item.emoji}</span>

                    <span className="flex-1">{item.texto}</span>
                  </Button>
                );
              })}
            </div>
            {mensagem ? (
              <p
                role="status"
                className={cn(
                  "rounded-xl px-3 py-2 text-sm font-medium",
                  mensagem.tom === "ok"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/10 text-rose-500",
                )}
              >
                {mensagem.texto}
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <ResultPanel
          gameId="deuruim"
          title="Deu Ruim"
          emoji={concluido ? "👨‍🍳" : "🔥"}
          score={pontuacao}
          won={concluido}
          headline={concluido ? "Cozinha impecável!" : "A cozinha pegou fogo"}
          detail={`${receitasCompletas} de ${DEURUIM_PEDIDOS} pedidos completos · ${passosFeitos} passo(s) certos.`}
          breakdown={[
            { label: `Passos certos (${passosFeitos} × 20)`, value: `${passosFeitos * 20}` },
            {
              label: `Receitas completas (${receitasCompletas} × 100)`,
              value: `${receitasCompletas * 100}`,
            },
          ]}
          shareText={`Deu Ruim: ${receitasCompletas}/${DEURUIM_PEDIDOS} pedidos completos e ${pontuacao} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
