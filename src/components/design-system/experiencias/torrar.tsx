import { useState } from "react";

import type { FaseJogo } from "@/types/components/experiencias/fase-jogo";
import type { JogoTorrar } from "@/types/components/experiencias/jogo-torrar";
import type { Produto } from "@/types/experiencias/produto";
import { Button } from "@rede-enois/design-system/ui";
import { Receipt, ShoppingBag, Wallet } from "lucide-react";

import {
  CONTAS_TORRAR,
  ORCAMENTO_INICIAL,
  TORRAR_RODADAS,
  ofertasTorrar,
  pontuacaoTorrada,
} from "@/lib/experiencias/regras";
import { cn } from "@/lib/utils";

import { GameFrame, IntroPanel, Meter, ResultPanel, StatChip } from "./ui";

function estadoInicial(): JogoTorrar {
  return {
    rodada: 1,
    orcamento: ORCAMENTO_INICIAL,
    felicidade: 0,
    gasto: 0,
    ofertas: ofertasTorrar(),
    historico: [],
    contasPagas: true,
  };
}

export function TorrarTudo({ onExit }: { onExit: () => void }) {
  const [fase, setFaseJogo] = useState<FaseJogo>("intro");
  const [jogo, setJogo] = useState(estadoInicial);
  const [fim, setFim] = useState<{ contasPagas: boolean; motivo: string }>({
    contasPagas: true,
    motivo: "",
  });

  const pontuacao = pontuacaoTorrada(jogo.felicidade, jogo.orcamento, jogo.contasPagas);
  const pontuacaoFinal = pontuacaoTorrada(jogo.felicidade, jogo.orcamento, fim.contasPagas);
  const conta = CONTAS_TORRAR[jogo.rodada];
  const ofertasRodada = jogo.ofertas[jogo.rodada - 1] ?? [];

  const iniciar = () => {
    setJogo(estadoInicial());
    setFim({ contasPagas: true, motivo: "" });
    setFaseJogo("jogando");
  };

  const avancar = (
    base: JogoTorrar,
    compra: { texto: string; valor: number; emoji: string } | null,
  ) => {
    const historico = compra ? [...base.historico, compra] : base.historico;
    const novaConta = CONTAS_TORRAR[base.rodada];
    let orcamento = base.orcamento;
    if (novaConta) {
      if (orcamento < novaConta.valor) {
        setJogo({ ...base, historico, contasPagas: false });
        setFim({
          contasPagas: false,
          motivo: `Faltou dinheiro para pagar a ${novaConta.nome} de R$ ${novaConta.valor}.`,
        });
        setFaseJogo("fim");
        return;
      }
      orcamento -= novaConta.valor;
      historico.push({
        texto: `${novaConta.nome} paga`,
        valor: -novaConta.valor,
        emoji: novaConta.emoji,
      });
    }
    if (base.rodada >= TORRAR_RODADAS) {
      setJogo({ ...base, orcamento, historico, contasPagas: true });
      setFim({ contasPagas: true, motivo: "" });
      setFaseJogo("fim");
      return;
    }
    setJogo({ ...base, orcamento, historico, rodada: base.rodada + 1, contasPagas: true });
  };

  const comprar = (produto: Produto) => {
    if (fase !== "jogando" || produto.preco > jogo.orcamento) return;
    avancar(
      {
        ...jogo,
        orcamento: jogo.orcamento - produto.preco,
        felicidade: jogo.felicidade + produto.felicidade,
        gasto: jogo.gasto + produto.preco,
      },
      { texto: produto.nome, valor: -produto.preco, emoji: produto.emoji },
    );
  };

  const poupar = () => avancar(jogo, null);

  return (
    <GameFrame
      title="Torrar Tudo"
      tagline="Orçamento de R$ 100, contas chegando"
      icon={Wallet}
      accent="from-emerald-500/20 via-transparent to-lime-500/10"
      onExit={onExit}
      stats={
        fase === "jogando" ? (
          <>
            <StatChip label="Rodada" value={`${jogo.rodada}/${TORRAR_RODADAS}`} />
            <StatChip
              label="Saldo"
              value={`R$ ${jogo.orcamento}`}
              icon={Wallet}
              tone={jogo.orcamento < 35 ? "danger" : "default"}
            />
            <StatChip label="Felicidade" value={jogo.felicidade} icon={ShoppingBag} tone="accent" />
          </>
        ) : undefined
      }
    >
      {fase === "intro" ? (
        <IntroPanel
          gameId="torrar"
          emoji="🛒"
          objective={`Gaste bem R$ ${ORCAMENTO_INICIAL} em ${TORRAR_RODADAS} rodadas sem deixar as contas atrasarem.`}
          rules={[
            `Cada rodada oferece 3 produtos diferentes: escolha um para comprar ou poupe para segurar o dinheiro.`,
            "Cada produto dá felicidade e custa um preço; no fim, 10 pontos por felicidade + 1 ponto a cada R$ 5 de sobra.",
            "Nas rodadas 3 e 6 chega uma conta (luz e água) que sai do saldo no fim da rodada.",
            "Se o saldo não cobrir a conta, você quebra e pontua só metade da felicidade.",
          ]}
          onStart={iniciar}
          startLabel="Abrir a carteira"
        />
      ) : fase === "jogando" ? (
        <div className="grid gap-4 md:grid-cols-[1.3fr_.7fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-soft bg-surface-2/60 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">
                  Rodada {jogo.rodada} de {TORRAR_RODADAS}
                </p>

                <p className="text-sm text-text-strong">
                  Felicidade acumulada: <strong>{jogo.felicidade}</strong> · Projeção:{" "}
                  <strong>{pontuacao} pts</strong>
                </p>
              </div>

              <div className="w-40">
                <p className="mb-1 text-right text-xs text-text-subtle">
                  Saldo R$ {jogo.orcamento}
                </p>

                <Meter
                  value={jogo.orcamento}
                  max={ORCAMENTO_INICIAL}
                  tone={jogo.orcamento < 35 ? "danger" : "success"}
                />
              </div>
            </div>

            {conta ? (
              <div className="exp-pop flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
                <span className="text-2xl">{conta.emoji}</span>

                <div>
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
                    {conta.nome} de R$ {conta.valor} vence no fim desta rodada!
                  </p>

                  <p className="text-xs text-text-subtle">Separe o dinheiro antes de gastar.</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-text-subtle">
                Sem contas nesta rodada. Aproveite as ofertas — as próximas mudam.
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              {ofertasRodada.map((produto) => {
                const naoDa = produto.preco > jogo.orcamento;
                return (
                  <button
                    key={produto.id}
                    type="button"
                    disabled={naoDa}
                    onClick={() => comprar(produto)}
                    className={cn(
                      "group relative flex flex-col items-start rounded-2xl border border-border-soft bg-surface-card p-4 text-left transition-all",
                      naoDa
                        ? "cursor-not-allowed opacity-40"
                        : "hover:-translate-y-1 hover:border-primary/60 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    <span className="text-3xl transition-transform group-hover:scale-110">
                      {produto.emoji}
                    </span>

                    <span className="mt-2 text-sm font-bold text-text-strong">{produto.nome}</span>

                    <span className="mt-1 text-lg font-black text-text-strong">
                      R$ {produto.preco}
                    </span>

                    <span className="mt-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary-text">
                      +{produto.felicidade} felicidade
                    </span>
                    {naoDa ? (
                      <span className="mt-1 text-[11px] text-rose-500">Saldo insuficiente</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-text-subtle">
                Uma compra por rodada. O que não for comprado sai da vitrine.
              </p>

              <Button variant="outline" className="w-auto rounded-full" onClick={poupar}>
                Poupar nesta rodada
              </Button>
            </div>
          </div>

          <aside className="rounded-3xl border border-border-soft bg-surface-2/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-subtle">
              <Receipt className="h-4 w-4" /> Extrato da rodada
            </p>
            {jogo.historico.length === 0 ? (
              <p className="mt-3 text-xs text-text-subtle">
                Nada comprado ainda. O saldo está intacto.
              </p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {jogo.historico.map((item, indice) => (
                  <li
                    key={`${item.texto}-${indice}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-text-strong">
                      {item.emoji} {item.texto}
                    </span>

                    <span
                      className={cn(
                        "font-bold tabular-nums",
                        item.valor < 0 ? "text-rose-500" : "text-emerald-500",
                      )}
                    >
                      R$ {item.valor}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 rounded-2xl border border-border-soft bg-surface-card p-3 text-xs text-text-subtle">
              <p className="font-semibold text-text-strong">Como pontua</p>

              <p className="mt-1">
                Felicidade × 10 + R$ 5 de sobra = 1 ponto. Conta atrasada: metade da felicidade.
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <ResultPanel
          gameId="torrar"
          title="Torrar Tudo"
          emoji={fim.contasPagas ? "💸" : "🧾"}
          score={pontuacaoFinal}
          won={fim.contasPagas}
          headline={
            fim.contasPagas ? "Contas pagas e felicidade comprada!" : "As contas não fecharam"
          }
          detail={
            fim.contasPagas
              ? `Felicidade ${jogo.felicidade} em ${TORRAR_RODADAS} rodadas, com R$ ${jogo.orcamento} de sobra.`
              : `${fim.motivo} Felicidade: ${jogo.felicidade}; sobrou R$ ${jogo.orcamento}.`
          }
          breakdown={
            fim.contasPagas
              ? [
                  {
                    label: `Felicidade (${jogo.felicidade} × 10)`,
                    value: `${jogo.felicidade * 10}`,
                  },
                  {
                    label: `Sobra (R$ ${jogo.orcamento} ÷ 5)`,
                    value: `${Math.floor(jogo.orcamento / 5)}`,
                  },
                ]
              : [
                  {
                    label: `Felicidade sem bônus (${jogo.felicidade} × 5)`,
                    value: `${jogo.felicidade * 5}`,
                  },
                ]
          }
          shareText={`Torrar Tudo: felicidade ${jogo.felicidade}, R$ ${jogo.orcamento} de sobra e ${pontuacaoFinal} pontos no Énóis!`}
          onReplay={iniciar}
          onExit={onExit}
        >
          <div className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-1.5">
            {jogo.historico.map((item, indice) => (
              <span
                key={`${item.texto}-${indice}`}
                className="rounded-full bg-surface-card/80 px-2 py-0.5 text-[11px] text-text-subtle"
              >
                {item.emoji} {item.texto}
              </span>
            ))}
          </div>
        </ResultPanel>
      )}
    </GameFrame>
  );
}
