import { useState } from "react";

import { texts } from "@/texts";
import type { CoinEntry } from "@/types/application/wallet/coin-entry";
import type { EntryFilter } from "@/types/application/wallet/entry-filter";
import type { WalletTransferFee } from "@rede-enois/design-system/domain";
import { Button, Input, LoadingState, Textarea } from "@rede-enois/design-system/ui";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Zap,
} from "lucide-react";

import { dataHora } from "@/lib/date/format";
import { formatFaisca } from "@/lib/faisca";
import { cn } from "@/lib/utils";
import { filterWalletEntries, walletSummary } from "@/lib/wallet-summary";

import { EconomiaTaxaPreview } from "@/components/design-system/economia-section";
import { UserPicker } from "@/components/user-picker";

/**
 * As views da carteira. Vivem aqui, e não em src/components/wallet, porque o design system não
 * pode ser importado para dentro dele mesmo: este arquivo desenha as telas e a rota só liga as
 * buscas, os eventos e os textos.
 */

/** Saldo em destaque + resumo das movimentações reais (entradas, saídas, recompensas, compras). */
export function CarteiraSaldoCard(props: {
  balance: number | null;
  chave: string | undefined;
  loading: boolean;
  error: boolean;
  entries?: CoinEntry[];
  onRetry: () => void;
  onPay: () => void;
  onBuy: () => void;
}) {
  const summary = walletSummary(props.entries ?? []);
  const stats = [
    {
      key: "credits",
      label: texts.frameShop.walletSummary.credits,
      value: formatFaisca(summary.credits),
      icon: ArrowDownLeft,
      tone: "text-emerald-600 dark:text-emerald-400",
    },
    {
      key: "debits",
      label: texts.frameShop.walletSummary.debits,
      value: formatFaisca(summary.debits),
      icon: ArrowUpRight,
      tone: "text-destructive",
    },
    {
      key: "rewards",
      label: texts.frameShop.walletSummary.rewards,
      value: formatFaisca(summary.rewards),
      icon: Gift,
      tone: "text-primary",
    },
    {
      key: "purchases",
      label: texts.frameShop.walletSummary.purchases,
      value: formatFaisca(summary.purchases),
      meta: texts.frameShop.walletSummary.purchasedCount(summary.purchasesCount),
      icon: ShoppingBag,
      tone: "text-text-strong",
    },
  ];

  return (
    <div className="surface-card space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-text-subtle">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />

            <span className="text-xs font-medium uppercase tracking-widest">
              {texts.wallet.title}
            </span>
          </div>

          {props.loading ? (
            <LoadingState />
          ) : props.error ? (
            <div className="rounded-xl border border-border-soft p-4 text-sm text-text-subtle">
              Não foi possível carregar a carteira agora.
              <Button
                size="sm"
                variant="outline"
                className="ml-2 rounded-full"
                onClick={props.onRetry}
              >
                Tentar de novo
              </Button>
            </div>
          ) : (
            <>
              <p className="text-4xl font-semibold tracking-tight text-text-strong">
                {formatFaisca(props.balance ?? 0)}
              </p>

              <p className="max-w-md text-xs leading-relaxed text-text-subtle">
                {texts.wallet.fagulhasExplained}{" "}
                <span className="text-text-strong">{texts.wallet.fagulhasExample}</span>
              </p>
            </>
          )}
        </div>

        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
          <Button
            variant="outline"
            className="w-full rounded-full gap-2 sm:w-auto"
            onClick={props.onBuy}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            Comprar faíscas
          </Button>

          <Button className="w-full rounded-full gap-2 sm:w-auto" onClick={props.onPay}>
            <Send className="h-4 w-4" aria-hidden />
            {texts.wallet.pay}
          </Button>
        </div>
      </div>

      {!props.loading && !props.error ? (
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.key}
                className="min-w-0 rounded-2xl border border-border-soft bg-surface-1 p-3"
              >
                <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-text-subtle">
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", stat.tone)} aria-hidden />

                  <span className="truncate">{stat.label}</span>
                </dt>

                <dd className={cn("mt-1 break-words text-sm font-semibold", stat.tone)}>
                  {stat.value}
                </dd>
                {stat.meta ? (
                  <dd className="mt-0.5 text-[11px] text-text-subtle">{stat.meta}</dd>
                ) : null}
              </div>
            );
          })}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-subtle">
        {props.chave ? (
          <span>
            {texts.wallet.chaveLabel}:{" "}
            <span className="font-mono text-text-strong">{props.chave}</span>
          </span>
        ) : null}
        <span>{texts.wallet.notice}</span>
      </div>
    </div>
  );
}

/** O extrato: filtros por tipo de movimentação, valor, motivo, data e contestação de saídas. */
export function CarteiraExtrato(props: {
  entries: CoinEntry[];
  onContestar: (refId: string) => void;
}) {
  const [filter, setFilter] = useState<EntryFilter>("ALL");
  const filters: EntryFilter[] = ["ALL", "IN", "OUT", "REWARDS", "PURCHASES"];
  const shown = filterWalletEntries(props.entries, filter);

  const entryIcon = (entry: CoinEntry) => {
    if (entry.kind === "REWARD" || entry.kind === "AIRDROP") return Gift;
    if (entry.kind === "PURCHASE" || entry.kind === "ESCROW_OUT") return ShoppingBag;
    return entry.amount >= 0 ? ArrowDownLeft : ArrowUpRight;
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
          {texts.wallet.history}
        </h2>

        <div
          role="group"
          aria-label={texts.frameShop.walletSummary.filterLabel}
          className="flex flex-wrap gap-1.5"
        >
          {filters.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-soft bg-surface-card text-text-subtle hover:border-primary/50 hover:text-text-strong",
              )}
            >
              {texts.frameShop.walletSummary.filters[value]}
            </button>
          ))}
        </div>
      </div>

      {props.entries.length === 0 ? (
        <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
          <Zap className="mb-2 h-4 w-4 text-primary" aria-hidden />
          {texts.wallet.historyEmpty}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-text-subtle">
          {texts.frameShop.walletSummary.filteredEmpty}
        </div>
      ) : (
        <ul className="divide-y divide-border-soft overflow-hidden rounded-2xl border border-border-soft bg-surface-card">
          {shown.map((entry, index) => {
            const Icon = entryIcon(entry);
            return (
              <li
                key={`${entry.refId ?? entry.kind}-${index}`}
                className="flex items-start gap-3 p-4"
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                    entry.amount >= 0
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-destructive/10 text-destructive",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="break-words text-sm font-medium text-text-strong">
                    {entry.message || (texts.wallet.kind[entry.kind] ?? entry.kind)}
                  </p>

                  <p className="text-xs text-text-subtle">
                    {texts.wallet.kind[entry.kind] ?? entry.kind} · {dataHora(entry.createdAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      entry.amount >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-destructive",
                    )}
                  >
                    {entry.amount >= 0 ? "+" : ""}
                    {formatFaisca(entry.amount)}
                  </span>
                  {entry.kind === "TRANSFER_OUT" && entry.refId ? (
                    <button
                      type="button"
                      className="rounded-full border border-border-soft px-2 py-1 text-xs text-text-subtle transition hover:border-destructive hover:text-destructive"
                      onClick={() => props.onContestar(entry.refId!)}
                    >
                      Contestar
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** O formulário de envio: destino, valor (com a estimativa em BRL), mensagem e a prévia da taxa. */
export function CarteiraPagamentoDialog(props: {
  toUsername: string;
  amount: string;
  message: string;
  onChange: (field: "toUsername" | "amount" | "message", value: string) => void;
  /** A estimativa em BRL do valor digitado; `null` sem cotação ou sem valor válido. */
  brlEstimado: string | null;
  fee: { fee: WalletTransferFee | null; loading: boolean; error: boolean };
  pending: boolean;
  canConfirm: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border-soft bg-surface-card p-5">
        <h3 className="text-base font-semibold">{texts.wallet.payTitle}</h3>

        <div className="mt-3 space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs text-text-subtle">{texts.wallet.toLabel}</span>

            <UserPicker
              value={props.toUsername}
              onChange={(username) => props.onChange("toUsername", username)}
              placeholder={texts.wallet.toPlaceholder}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-text-subtle">{texts.wallet.amountLabel}</span>

            <Input
              inputMode="decimal"
              value={props.amount}
              onChange={(event) => props.onChange("amount", event.target.value)}
              placeholder="0,00"
            />
            {props.brlEstimado && (
              <span className="block text-xs text-text-subtle">
                Valor ≈ {props.brlEstimado} na cotação de referência
              </span>
            )}
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-text-subtle">{texts.wallet.messageLabel}</span>

            <Textarea
              value={props.message}
              onChange={(event) => props.onChange("message", event.target.value)}
              rows={2}
              placeholder={texts.wallet.messagePlaceholder}
            />
          </label>

          <p className="text-xs leading-relaxed text-text-subtle">{texts.wallet.irreversible}</p>

          <EconomiaTaxaPreview
            fee={props.fee.fee}
            loading={props.fee.loading}
            error={props.fee.error}
          />
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" className="rounded-full" onClick={props.onCancel}>
            {texts.common.cancel}
          </Button>

          <Button
            className="rounded-full"
            disabled={props.pending || !props.canConfirm}
            onClick={props.onConfirm}
          >
            {props.pending ? texts.common.saving : texts.wallet.confirm}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** O motivo de contestar uma transferência que caiu em golpe, com a descrição do caso. */
export function CarteiraContestacaoDialog(props: {
  motivo: string;
  descricao: string;
  onChange: (field: "motivo" | "descricao", value: string) => void;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border-soft bg-surface-card p-5">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <ShieldAlert className="h-4 w-4 text-destructive" />
          Contestar transferência
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-text-subtle">
          Caiu num golpe? A contestação vai para a moderação, que analisa os dois lados: se
          proceder, a transferência é{" "}
          <span className="font-semibold text-text-strong">revertida</span> e o valor volta para
          você; se não proceder, quem contestou é penalizado.
        </p>

        <div className="mt-3 space-y-3 text-sm">
          <label className="block space-y-1">
            <span className="text-xs text-text-subtle">Motivo</span>

            <select
              className="h-10 w-full rounded-lg border border-border-soft bg-transparent px-3 text-sm text-text-strong"
              value={props.motivo}
              onChange={(event) => props.onChange("motivo", event.target.value)}
            >
              <option value="golpe">Golpe / fraude</option>

              <option value="nao-entregue">Não recebi o combinado</option>

              <option value="conta-comprometida">Minha conta foi comprometida</option>

              <option value="outro">Outro</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-text-subtle">O que aconteceu (mín. 20 caracteres)</span>

            <Textarea
              rows={4}
              value={props.descricao}
              maxLength={1000}
              onChange={(event) => props.onChange("descricao", event.target.value)}
            />
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" className="rounded-full" onClick={props.onCancel}>
            {texts.common.cancel}
          </Button>

          <Button
            className="rounded-full"
            disabled={props.pending || props.descricao.trim().length < 20}
            onClick={props.onConfirm}
          >
            {props.pending ? texts.common.saving : "Enviar contestação"}
          </Button>
        </div>
      </div>
    </div>
  );
}
