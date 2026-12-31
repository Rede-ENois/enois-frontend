import { useState } from "react";

import type { ArremateLeilao } from "@/types/components/experiencias/arremate-leilao";
import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { LoteLeilao } from "@/types/experiencias/lote-leilao";
import { Button } from "@rede-enois/design-system/ui";
import { Gavel, HandCoins, TrendingDown, TrendingUp, Wallet } from "lucide-react";

import {
  LEILAO_INCREMENTO,
  LEILAO_LOTES,
  LEILAO_ORCAMENTO,
  criarLotesLeilao,
  proximoLance,
  responderLance,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

const NOMES_BOTS = { bot1: "Seu Martelo", bot2: "Dona Cida" } as const;

export function Leilao({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [lotes, setLotes] = useState<LoteLeilao[]>(() => criarLotesLeilao());
  const [indice, setIndice] = useState(0);
  const [orcamento, setOrcamento] = useState(LEILAO_ORCAMENTO);
  const [lanceAtual, setLanceAtual] = useState(0);
  const [lider, setLider] = useState<"jogador" | "bot1" | "bot2" | null>(null);
  const [historico, setHistorico] = useState<ArremateLeilao[]>([]);
  const [mensagem, setMensagem] = useState<{ texto: string; tom: "ok" | "erro" | "neutro" } | null>(
    null,
  );
  const [revelando, setRevelando] = useState(false);

  const loteAtual = lotes[Math.min(indice, LEILAO_LOTES - 1)];
  const lote = loteAtual!;
  const oferta = lote ? proximoLance(lote, lanceAtual) : 0;
  const podeOfertar = oferta <= orcamento && !revelando;

  const iniciar = () => {
    setLotes(criarLotesLeilao());
    setIndice(0);
    setOrcamento(LEILAO_ORCAMENTO);
    setLanceAtual(0);
    setLider(null);
    setHistorico([]);
    setMensagem(null);
    setRevelando(false);
    setFaseJogo("jogando");
  };

  const avancar = (novoOrcamento: number, registro: ArremateLeilao | null) => {
    const proximoIndice = indice + 1;
    window.setTimeout(() => {
      if (proximoIndice >= LEILAO_LOTES) {
        setFaseJogo("fim");
        return;
      }
      setIndice(proximoIndice);
      setLanceAtual(0);
      setLider(null);
      setMensagem(null);
      setRevelando(false);
      setOrcamento(novoOrcamento);
    }, 1500);
  };

  const ofertar = () => {
    if (fase !== "jogando" || revelando || !lote) return;
    const valorOferta = proximoLance(lote, lanceAtual);
    if (valorOferta > orcamento) return;
    const resposta = responderLance(lote, valorOferta);
    if (resposta.arrematado) {
      const lucro = lote.valor - valorOferta;
      const novoOrcamento = orcamento - valorOferta + lote.valor;
      const registro: ArremateLeilao = {
        nome: lote.item.nome,
        emoji: lote.item.emoji,
        valor: lote.valor,
        pago: valorOferta,
        lucro,
        dono: "jogador",
      };
      setHistorico((lista) => [...lista, registro]);
      setOrcamento(novoOrcamento);
      setLanceAtual(valorOferta);
      setLider("jogador");
      setRevelando(true);
      setMensagem({
        texto:
          lucro >= 0
            ? `Arrematou ${lote.item.nome} por R$ ${valorOferta}. Valia R$ ${lote.valor}: lucro de R$ ${lucro}!`
            : `Arrematou ${lote.item.nome} por R$ ${valorOferta}, mas valia só R$ ${lote.valor}: prejuízo de R$ ${Math.abs(lucro)}.`,
        tom: lucro >= 0 ? "ok" : "erro",
      });
      avancar(novoOrcamento, registro);
      return;
    }
    const bot = resposta.bot === 1 ? "bot1" : "bot2";
    setLanceAtual(resposta.lanceAtual);
    setLider(bot);
    setMensagem({
      texto: `${NOMES_BOTS[bot]} cobriu com R$ ${resposta.lanceAtual}. Aumente ou deixe passar.`,
      tom: "neutro",
    });
  };

  const passar = () => {
    if (fase !== "jogando" || revelando || !lote) return;
    const dono = lider === "bot1" || lider === "bot2" ? lider : "ninguem";
    const registro: ArremateLeilao = {
      nome: lote.item.nome,
      emoji: lote.item.emoji,
      valor: lote.valor,
      pago: lanceAtual,
      lucro: 0,
      dono,
    };
    setHistorico((lista) => [...lista, registro]);
    setRevelando(true);
    if (dono === "ninguem") {
      setMensagem({
        texto: `Você passou. O lote ficou sem dono (valia R$ ${lote.valor}).`,
        tom: "neutro",
      });
    } else {
      setMensagem({
        texto: `${NOMES_BOTS[dono]} levou ${lote.item.nome} por R$ ${lanceAtual} (valia R$ ${lote.valor}).`,
        tom: "neutro",
      });
    }
    avancar(orcamento, registro);
  };

  const venceu = orcamento > LEILAO_ORCAMENTO;

  return (
    <GameFrame
      title="Leilão"
      tagline="Avalie o lote, dê o lance, não pague caro"
      icon={Gavel}
      accent="from-amber-600/20 via-transparent to-rose-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip
              label="Lote"
              value={`${Math.min(indice + 1, LEILAO_LOTES)}/${LEILAO_LOTES}`}
              icon={Gavel}
            />
            <StatChip
              label="Carteira"
              value={`R$ ${orcamento}`}
              icon={Wallet}
              tone={orcamento < 80 ? "danger" : "accent"}
            />
            <StatChip label="Lance" value={lanceAtual > 0 ? `R$ ${lanceAtual}` : "—"} />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="leilao"
          emoji="🔨"
          objective={`Comece com R$ ${LEILAO_ORCAMENTO} e arremate ${LEILAO_LOTES} lotes por um preço menor do que eles realmente valem.`}
          rules={[
            "Cada lote mostra o item e uma faixa estimada de valor, mas o valor real só é revelado depois do martelo.",
            "Você oferta o lance mínimo e os dois apostadores rivais cobrem +R$ 10 enquanto o limite deles permitir.",
            "Se ninguém cobrir, você paga o lance e revende o item pelo valor real: a diferença entra na sua carteira.",
            "Pode desistir de qualquer lote. No fim, sua pontuação é a carteira que sobrou — lucro é vitória.",
          ]}
          onStart={iniciar}
          startLabel="Bater o martelo"
        />
      ) : fase === "jogando" && lote ? (
        <div className="grid gap-4 md:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-surface-2 to-surface-2 p-4">
              <div className="flex items-center justify-between text-xs text-text-subtle">
                <span className="font-semibold uppercase tracking-wide">
                  Lote {indice + 1} de {LEILAO_LOTES}
                </span>

                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                  valor estimado R$ {lote.item.minimo}–{lote.item.maximo}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <span className="exp-float grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-surface-card text-6xl shadow-inner">
                  {lote.item.emoji}
                </span>

                <div>
                  <h3 className="text-xl font-black text-text-strong">{lote.item.nome}</h3>

                  <p className="mt-1 text-sm text-text-subtle">
                    Pista do leiloeiro: {lote.item.pista}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-soft bg-surface-card/80 px-4 py-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-text-subtle">
                    Lance atual
                  </p>

                  <p className="text-2xl font-black tabular-nums text-text-strong">
                    {lanceAtual > 0 ? `R$ ${lanceAtual}` : `mínimo R$ ${lote.lanceInicial}`}
                  </p>
                  {lider ? (
                    <p className="text-xs text-text-subtle">
                      {lider === "jogador" ? "Seu lance" : NOMES_BOTS[lider]} lidera
                    </p>
                  ) : (
                    <p className="text-xs text-text-subtle">Ninguém abriu o lote ainda</p>
                  )}
                </div>

                <div className="max-w-xs rounded-xl bg-surface-2 px-3 py-2 text-xs">
                  <p className="font-semibold text-text-strong">Próximo lance seu: R$ {oferta}</p>

                  <p className="text-text-subtle">
                    Se vencer, seu saldo depois será R$ {orcamento - oferta} + valor real do item.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  size="lg"
                  className="w-auto flex-1 rounded-full"
                  disabled={!podeOfertar}
                  onClick={ofertar}
                >
                  <HandCoins className="h-4 w-4" />{" "}
                  {lanceAtual === 0 ? `Abrir por R$ ${oferta}` : `Cobrir com R$ ${oferta}`}
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  className="w-auto rounded-full"
                  disabled={revelando}
                  onClick={passar}
                >
                  Passar
                </Button>
              </div>
              {oferta > orcamento ? (
                <p className="mt-2 text-center text-xs font-semibold text-rose-500">
                  Sua carteira (R$ {orcamento}) não cobre o próximo lance. Só resta passar.
                </p>
              ) : null}
              {mensagem ? (
                <p
                  role="status"
                  className={cn(
                    "exp-pop mt-3 rounded-2xl px-4 py-3 text-sm font-semibold",
                    mensagem.tom === "ok"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : mensagem.tom === "erro"
                        ? "bg-rose-500/15 text-rose-500"
                        : "bg-surface-2 text-text-strong",
                  )}
                >
                  {mensagem.texto}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(["bot1", "bot2"] as const).map((bot) => (
                <div
                  key={bot}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-2 text-sm transition-all",
                    lider === bot
                      ? "exp-pop border-amber-500/60 bg-amber-500/10"
                      : "border-border-soft bg-surface-2/60",
                  )}
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-surface-card text-lg shadow">
                    {bot === "bot1" ? "🧔" : "👵"}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate font-bold text-text-strong">{NOMES_BOTS[bot]}</p>

                    <p className="text-xs text-text-subtle">
                      {lider === bot ? "Maior lance agora" : "Observando"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="space-y-3">
            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wide text-text-subtle">
                  Sua carteira
                </span>

                <span className="font-black text-text-strong">R$ {orcamento}</span>
              </div>

              <Meter
                value={Math.min(orcamento, 600)}
                max={600}
                tone={orcamento >= LEILAO_ORCAMENTO ? "success" : "warning"}
                className="mt-2"
              />

              <p className="mt-1 text-[11px] text-text-subtle">
                Começou com R$ {LEILAO_ORCAMENTO}. Cada bom negócio aumenta a carteira.
              </p>
            </div>

            <div className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-text-subtle">
                Lotes fechados ({historico.length})
              </p>
              {historico.length === 0 ? (
                <p className="mt-2 text-xs text-text-subtle">Nenhum martelo batido ainda.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {historico.map((item, posicao) => (
                    <li
                      key={`${item.nome}-${posicao}`}
                      className="exp-slide rounded-2xl border border-border-soft bg-surface-card p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-bold text-text-strong">
                          <span className="text-base">{item.emoji}</span> {item.nome}
                        </span>
                        {item.dono === "jogador" ? (
                          <span
                            className={cn(
                              "flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold",
                              item.lucro >= 0
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-rose-500/15 text-rose-500",
                            )}
                          >
                            {item.lucro >= 0 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : (
                              <TrendingDown className="h-3 w-3" />
                            )}
                            {item.lucro >= 0 ? `+R$ ${item.lucro}` : `−R$ ${Math.abs(item.lucro)}`}
                          </span>
                        ) : (
                          <span className="text-text-subtle">
                            {item.dono === "ninguem" ? "sem dono" : NOMES_BOTS[item.dono]}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-text-subtle">
                        Pago R$ {item.pago} · valia R$ {item.valor}
                        {item.dono !== "jogador" ? ` · próximo lance +R$ ${LEILAO_INCREMENTO}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="leilao"
          title="Leilão"
          emoji={venceu ? "🤑" : "🔨"}
          score={orcamento}
          won={venceu}
          headline={venceu ? "Faro para bons negócios!" : "Saiu no zero a zero (ou no prejuízo)"}
          detail={`Carteira final de R$ ${orcamento} (começou com R$ ${LEILAO_ORCAMENTO}).`}
          breakdown={[
            {
              label: "Lotes arrematados por você",
              value: `${historico.filter((item) => item.dono === "jogador").length}/${LEILAO_LOTES}`,
            },
            {
              label: "Lucro total",
              value: `${orcamento - LEILAO_ORCAMENTO >= 0 ? "+" : "−"}R$ ${Math.abs(orcamento - LEILAO_ORCAMENTO)}`,
            },
            {
              label: "Maior lucro em um lote",
              value: `R$ ${Math.max(0, ...historico.filter((item) => item.dono === "jogador").map((item) => item.lucro))}`,
            },
          ]}
          shareText={`Leilão: terminei com R$ ${orcamento} na carteira (${orcamento - LEILAO_ORCAMENTO >= 0 ? "lucro" : "prejuízo"} de R$ ${Math.abs(orcamento - LEILAO_ORCAMENTO)}) no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        />
      )}
    </GameFrame>
  );
}
