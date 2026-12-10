// Views da economia na carteira e no painel (renda básica, títulos do RPA, extrato dos
// recebimentos e os comandos do ciclo). Vivem aqui, e não em src/components/wallet, porque o design
// system não pode ser importado para dentro dele mesmo: este arquivo desenha as telas e as rotas só
// ligam as buscas e os eventos.
import type { EconomiaLinha } from "@/types/components/wallet/economia-linha";
import type { EconomiaTituloView } from "@/types/components/wallet/economia-titulo-view";
import type {
  AdminEconomyRow,
  AdminRpaCycle,
  AdminRpaDomainBudget,
  EconomyReward,
  EconomySummary,
} from "@rede-enois/design-system/domain";
import {
  AdminEconomyPanel,
  EconomyRewardsList,
  EconomySummaryCard,
} from "@rede-enois/design-system/domain";
import { Button } from "@rede-enois/design-system/ui";

import { RbuDetalhe, RpaCriterios } from "@/components/design-system/economia-detalhe";

/** Teto de linhas renderizadas no extrato por tipo de recebimento (a pessoa não precisa rolar um ano). */
const ECONOMY_REWARD_LIMIT = 40;

/** Renda básica (RBU) e contribuições (RPA): quanto a pessoa recebe e por que cada crédito existe. */
export function EconomiaSection(props: {
  summary: EconomySummary | null;
  summaryLoading: boolean;
  summaryError: boolean;
  onRetrySummary: () => void;
  titlesHeading: string;
  titlesValues: string;
  titles: EconomiaTituloView[];
  rewards: EconomyReward[];
  entriesLoading: boolean;
  entriesError: boolean;
  onRetryEntries: () => void;
  /** O título da lista de critérios. */
  criteriosTitle: string;
  /** O valor do dia e a conta que o produziu (cofre, base, cotação). */
  rbu: {
    valorLabel: string;
    proximoPagamentoLabel: string;
    origem: "dinamico" | "manual";
    origemLabel: string;
    avisoManual: string;
    comoEChamado: string;
    calculoTitle: string;
    calculo: EconomiaLinha[];
    nota: string | null;
  } | null;
  /** Como cada domínio do RPA decide o título. */
  criterios: EconomiaLinha[];
}) {
  return (
    <div className="space-y-6">
      <EconomySummaryCard
        loading={props.summaryLoading}
        error={props.summaryError}
        onRetry={props.onRetrySummary}
        summary={props.summary}
      />

      {props.rbu && <RbuDetalhe {...props.rbu} />}

      {props.titles.length > 0 && (
        <section className="surface-card space-y-3 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            {props.titlesHeading}
          </h2>

          <div className="space-y-3">
            <ul className="divide-y divide-border-soft">
              {props.titles.map((title) => (
                <li key={title.key} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-text-strong">{title.label}</div>

                    <div className="text-xs text-text-subtle">{title.detail}</div>
                  </div>

                  <div
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      title.paid ? "text-growth" : "text-text-subtle"
                    }`}
                  >
                    {title.valueLabel}
                  </div>
                </li>
              ))}
            </ul>

            <div className="text-xs leading-relaxed text-text-subtle">{props.titlesValues}</div>
          </div>
        </section>
      )}

      <RpaCriterios title={props.criteriosTitle} linhas={props.criterios} />
      <EconomyRewardsList
        rewards={props.rewards}
        limit={ECONOMY_REWARD_LIMIT}
        loading={props.entriesLoading}
        error={props.entriesError}
        onRetry={props.onRetryEntries}
      />
    </div>
  );
}

/** O painel da economia no administrador e, quando há ciclo do RPA, os comandos de calcular e fechar. */
export function EconomiaAdmin(props: {
  status: AdminEconomyRow[];
  rpaBudgetLabel: string;
  rpaBaseTitleLabel: string;
  currentCycle: AdminRpaCycle | null;
  domainBudgets: AdminRpaDomainBudget[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  commands: {
    cycle: string;
    state: string;
    settleLabel: string;
    closeLabel: string;
    pendingLabel: string;
    settling: boolean;
    closing: boolean;
    onSettle: () => void;
    onClose: () => void;
  } | null;
}) {
  return (
    <div className="space-y-4">
      <AdminEconomyPanel
        status={props.status}
        rpaBudgetLabel={props.rpaBudgetLabel}
        rpaBaseTitleLabel={props.rpaBaseTitleLabel}
        currentCycle={props.currentCycle}
        domainBudgets={props.domainBudgets}
        loading={props.loading}
        error={props.error}
        onRetry={props.onRetry}
      />

      {props.commands && <EconomiaComandos {...props.commands} />}
    </div>
  );
}

/** Calcular (pagar os títulos do ciclo aberto) e fechar (devolver a sobra) um ciclo do RPA. */
function EconomiaComandos(props: {
  cycle: string;
  state: string;
  settleLabel: string;
  closeLabel: string;
  pendingLabel: string;
  settling: boolean;
  closing: boolean;
  onSettle: () => void;
  onClose: () => void;
}) {
  return (
    <section className="surface-card space-y-3 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
        {props.cycle}
      </h2>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="rounded-full"
          disabled={props.settling}
          onClick={props.onSettle}
        >
          {props.settling ? props.pendingLabel : props.settleLabel}
        </Button>

        {props.state !== "CLOSED" && (
          <Button
            variant="outline"
            className="rounded-full"
            disabled={props.closing || props.state !== "SETTLED"}
            onClick={props.onClose}
          >
            {props.closing ? props.pendingLabel : props.closeLabel}
          </Button>
        )}
      </div>
    </section>
  );
}
