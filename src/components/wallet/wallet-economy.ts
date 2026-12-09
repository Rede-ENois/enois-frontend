import type { CoinEntry } from "@/types/application/wallet/coin-entry";
import type { TransferQuote } from "@/types/application/wallet/transfer-quote";
import type { EconomiaTituloView } from "@/types/components/wallet/economia-titulo-view";
import type {
  AdminRpaDomainBudget,
  EconomyReward,
  EconomyRewardKind,
  WalletTransferFee,
} from "@rede-enois/design-system/domain";

import { formatFaisca } from "@/lib/faisca";

/** De onde sai um recebimento no RPA (o ref do título começa com "rpa:"). */
const RPA_REF_PREFIX = "rpa:";

/** O RPA só paga título pago; recusado aparece com o motivo da recusa. */
const RPA_PAID = "PAID";

/**
 * A renda básica é o crédito diário de todo mundo elegível, independente de presença: o ref do
 * servidor é "rbu:<pessoa>:<dia>". A presença ("presenca:<dia>") é outra coisa e não se mistura.
 */
const RBU_REF_PREFIX = "rbu:";

export function isRpaTitle(ref: string): boolean {
  return ref.startsWith(RPA_REF_PREFIX);
}

/**
 * O motivo de um lançamento do extrato, na linguagem de quem recebe: a renda básica é de todos os
 * dias; o título do RPA diz o tipo de contribuição e o ciclo. Os demais usam a mensagem gravada.
 */
export function economyReason(
  entry: Pick<CoinEntry, "kind" | "refId" | "message">,
): EconomyRewardKind | null {
  if (entry.kind !== "REWARD") return null;
  if (entry.refId?.startsWith(RBU_REF_PREFIX)) return "rbu";
  if (entry.refId && isRpaTitle(entry.refId)) return "rpa";
  return null;
}

/** Os recebimentos da economia no extrato, na forma que a lista do design system desenha. */
export function economyRewards(
  entries: CoinEntry[],
  labels: {
    rbu: string;
    contribution: (domain: string) => string;
    fallback: (kind: string) => string;
  },
  date: (iso: string) => string,
): EconomyReward[] {
  const rewards: EconomyReward[] = [];
  for (const entry of entries) {
    const kind = economyReason(entry);
    if (!kind) continue;
    const domain = entry.refId ? rpaRefLabel(entry.refId) : null;
    rewards.push({
      kind,
      title: kind === "rbu" ? labels.rbu : labels.contribution(domain ?? "atividade"),
      reason: entry.message ?? labels.fallback(entry.kind),
      amountLabel: formatFaisca(entry.amount),
      dateLabel: date(entry.createdAt),
    });
  }
  return rewards;
}

/** O título de uma contribuição: `rpa:<ciclo>:<domínio>:<origem>` → "publications". */
export function rpaRefLabel(ref: string): string | null {
  const [, , domain] = ref.split(":");
  return domain ? domain.replace(/_/g, " ") : null;
}

/**
 * A prévia do envio na forma do design system: valor, taxa, total que sai e o que quem recebe
 * ganha. O servidor manda milésimos; a tela fala faíscas e fagulhas.
 */
/** Por que a transferência está isenta, na linguagem de quem envia. */
function exemptionReason(reason: string): string {
  if (reason === "TIP") return "Gorjeta pequena: isenta de taxa.";
  if (reason === "FRANCHISE") return "Cabe na franquia do mês: isenta de taxa.";
  return "Isenta de taxa.";
}

export function transferFeeView(quote: TransferQuote): WalletTransferFee {
  return {
    amountLabel: formatFaisca(quote.valor),
    feeLabel: formatFaisca(quote.taxa),
    totalLabel: formatFaisca(quote.totalDebitado),
    receivedLabel: formatFaisca(quote.valorRecebido),
    exempt: quote.isenta,
    exemptReason: quote.isenta ? exemptionReason(quote.motivo) : null,
    franchiseLeftLabel: quote.isenta ? null : formatFaisca(quote.franquiaRestante),
  };
}

/** Os títulos recusados também viram registro informativo, com o motivo da recusa. */
export function rejectedTitleReward(
  title: { ref: string; status: string; justificativa: string | null; decididoEm: string | null },
  date: (iso: string) => string,
): EconomyReward | null {
  if (title.status === RPA_PAID) return null;
  if (!title.decididoEm) return null;
  const domain = rpaRefLabel(title.ref);
  return {
    kind: "rpa",
    title: domain ? `Contribuição não paga · ${domain}` : "Contribuição não paga",
    reason: title.justificativa ?? "Sem justificativa registrada.",
    amountLabel: "0",
    dateLabel: date(title.decididoEm),
  };
}

/**
 * O título do RPA como a linha da view desenha: ciclo e tipo de contribuição, o porquê do valor
 * (ou da recusa) e o "+N" de quem recebeu.
 */
export function rpaTituloView(
  title: {
    ciclo: string;
    dominio: string;
    ref: string;
    valorMf: number;
    status: string;
    justificativa: string | null;
  },
  labels: { rejected: string },
): EconomiaTituloView {
  const paid = title.status === RPA_PAID;
  return {
    key: title.ref,
    label: `${title.ciclo} · ${rpaRefLabel(title.ref) ?? title.dominio}`,
    detail: title.justificativa ?? "",
    valueLabel: paid ? `+${formatFaisca(title.valorMf)}` : labels.rejected,
    paid,
  };
}

/** Linhas do orçamento por domínio do RPA no painel de administração. */
export function adminDomainBudgets(
  rows: { domain: string; budgetMf: number; spentMf: number; unusedMf: number }[] | undefined,
): AdminRpaDomainBudget[] {
  return (rows ?? []).map((row) => ({
    domain: row.domain,
    budgetLabel: formatFaisca(row.budgetMf),
    spentLabel: formatFaisca(row.spentMf),
    unusedLabel: formatFaisca(row.unusedMf),
  }));
}
