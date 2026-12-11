import { texts } from "@/texts";
import type { CoinEntry } from "@/types/application/wallet/coin-entry";
import type { WalletTransferFee } from "@rede-enois/design-system/domain";
import { Button, Input, LoadingState, Textarea } from "@rede-enois/design-system/ui";
import { Send, ShieldAlert, Sparkles, Zap } from "lucide-react";

import { dataHora } from "@/lib/date/format";
import { formatFaisca } from "@/lib/faisca";

import { EconomiaTaxaPreview } from "@/components/design-system/economia-section";
import { UserPicker } from "@/components/user-picker";

/**
 * As views da aba carteira. Vivem aqui, e não em src/components/wallet, porque o design system não
 * pode ser importado para dentro dele mesmo: este arquivo desenha as telas e a rota só liga as
 * buscas, os eventos e os textos.
 */

/** Saldo, chave, botão de pagar e o aviso: pedindo ou com erro, o cartão continua na tela. */
export function CarteiraSaldoCard(props: {
  balance: number | null;
  chave: string | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onPay: () => void;
}) {
  return (
    <div className="surface-card space-y-4 p-6">
      <div className="flex items-center gap-2 text-text-subtle">
        <Sparkles className="h-4 w-4 text-primary" />

        <span className="text-xs font-medium uppercase tracking-widest">{texts.wallet.title}</span>
      </div>

      {props.loading ? (
        <LoadingState />
      ) : props.error ? (
        <div className="rounded-xl border border-border-soft p-4 text-sm text-text-subtle">
          Não foi possível carregar a carteira agora.
          <Button size="sm" variant="outline" className="ml-2 rounded-full" onClick={props.onRetry}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <>
          <p className="text-4xl font-semibold tracking-tight text-text-strong">
            {formatFaisca(props.balance ?? 0)}
          </p>

          <p className="text-xs leading-relaxed text-text-subtle">
            {texts.wallet.fagulhasExplained}{" "}
            <span className="text-text-strong">{texts.wallet.fagulhasExample}</span>
          </p>
        </>
      )}

      {props.chave && (
        <p className="text-xs text-text-subtle">
          {texts.wallet.chaveLabel}:{" "}
          <span className="font-mono text-text-strong">{props.chave}</span>
        </p>
      )}

      <Button className="rounded-full gap-2" onClick={props.onPay}>
        <Send className="h-4 w-4" />
        {texts.wallet.pay}
      </Button>

      <p className="text-xs leading-relaxed text-text-subtle">{texts.wallet.notice}</p>
    </div>
  );
}

/** O extrato da carteira: cada lançamento com o valor, o motivo e a data; a saída se contesta. */
export function CarteiraExtrato(props: {
  entries: CoinEntry[];
  onContestar: (refId: string) => void;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
        {texts.wallet.history}
      </h2>

      {props.entries.length === 0 ? (
        <div className="rounded-2xl border border-border-soft bg-surface-card p-6 text-sm text-muted-foreground">
          <Zap className="mb-2 h-4 w-4 text-primary" />
          {texts.wallet.historyEmpty}
        </div>
      ) : (
        <ul className="divide-y divide-border-soft overflow-hidden rounded-2xl border border-border-soft bg-surface-card">
          {props.entries.map((entry, index) => (
            <li key={index} className="flex items-center gap-3 p-4">
              <span
                className={`text-sm font-semibold ${entry.amount >= 0 ? "text-green-600 dark:text-green-400" : "text-destructive"}`}
              >
                {entry.amount >= 0 ? "+" : ""}
                {formatFaisca(entry.amount)}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-text-strong">
                  {entry.message || (texts.wallet.kind[entry.kind] ?? entry.kind)}
                </span>

                <span className="block text-xs text-text-subtle">{dataHora(entry.createdAt)}</span>
              </span>

              {entry.kind === "TRANSFER_OUT" && entry.refId && (
                <button
                  type="button"
                  className="shrink-0 rounded-full border border-border-soft px-2 py-1 text-xs text-text-subtle transition hover:border-destructive hover:text-destructive"
                  onClick={() => props.onContestar(entry.refId!)}
                >
                  Contestar
                </button>
              )}
            </li>
          ))}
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
