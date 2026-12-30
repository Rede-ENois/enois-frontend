import { useRef, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";

import type { CoinPurchaseOrder } from "@/types/application/wallet/coin-purchase-order";
import { Button, Textarea, useToast } from "@rede-enois/design-system/ui";
import { Loader2, Paperclip, X } from "lucide-react";
import QRCode from "qrcode";

import { walletApi } from "@/lib/api";
import { ApiError, randomUUID } from "@/lib/api-client";
import { dataHora } from "@/lib/date/format";
import { formatBrlCents, formatBrlMicros, formatFaisca } from "@/lib/faisca";
import { useMediaUpload } from "@/lib/use-media-upload";

function statusLabel(status: string): string {
  if (status === "AWAITING_PAYMENT") return "Aguardando pagamento";
  if (status === "APPROVED") return "Pago e creditado";
  if (status === "EXPIRED") return "Expirado";
  return status;
}

/**
 * Compra de faíscas com Pix: valores fixos, taxa, cotação/impacto e acompanhamento das ordens.
 * Nunca há venda de faíscas de volta pela plataforma — o texto deixa isso explícito.
 */
export function ComprarFaiscasDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const upload = useMediaUpload();
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedCents, setSelectedCents] = useState<number | null>(null);
  const [order, setOrder] = useState<CoinPurchaseOrder | null>(null);
  const [pixQr, setPixQr] = useState<string | null>(null);
  const [proof, setProof] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const optionsQuery = useQuery({
    queryKey: ["carteira", "faiscas", "compra", "opcoes"],
    queryFn: walletApi.purchaseOptions,
    staleTime: 15_000,
  });
  const ordersQuery = useQuery({
    queryKey: ["carteira", "faiscas", "compras"],
    queryFn: walletApi.purchaseOrders,
    refetchInterval: order?.status === "AWAITING_PAYMENT" ? 15_000 : false,
  });

  const options = optionsQuery.data;
  const presets = options?.presets ?? [];
  const selectedQuote =
    presets.find((quote) => quote.amountCents === selectedCents) ??
    presets.find((quote) => quote.allowed) ??
    presets[0];
  const feePercent = ((options?.feeBps ?? 0) / 100).toLocaleString("pt-BR");

  async function showOrder(next: CoinPurchaseOrder) {
    setOrder(next);
    setProof("");
    setImageUrl(null);
    setUploadError(null);
    setCopied(false);
    setPixQr(null);
    openSupport.reset();
    try {
      const qr = await QRCode.toDataURL(next.pixCopyAndPaste, { width: 280, margin: 1 });
      setPixQr(qr);
    } catch {
      setPixQr(null);
    }
  }

  async function anexarPrint(file: File) {
    setUploadError(null);
    openSupport.reset();
    try {
      const uploaded = await upload.upload(file, "POST_IMAGE", randomUUID());
      setImageUrl(uploaded.cdnUrl);
    } catch (error) {
      const message =
        error instanceof ApiError && error.message
          ? error.message
          : "Não foi possível enviar o print do comprovante. Tente de novo.";
      setUploadError(message);
      toast(message, "error");
    }
  }

  const createPurchase = useMutation({
    mutationFn: (amountCents: number) => walletApi.createPurchase(amountCents),
    onSuccess: (created) => {
      void showOrder(created);
      void ordersQuery.refetch();
      toast(
        "Pix gerado. Pague e envie o comprovante se a confirmação não chegar sozinha.",
        "success",
      );
    },
    onError: (error: unknown) => {
      toast(
        error instanceof ApiError ? error.message : "Não foi possível gerar o Pix agora.",
        "error",
      );
    },
  });

  const openSupport = useMutation({
    mutationFn: () => {
      if (!order) throw new Error("Gere uma compra primeiro.");
      if (!imageUrl) throw new Error("Anexe o print do comprovante Pix.");
      return walletApi.openPurchaseSupport(order.id, proof.trim(), imageUrl);
    },
    onSuccess: (ticket) => {
      toast(
        ticket.alreadyOpened
          ? `O chamado ${ticket.ticketId} já estava aberto para esta compra.`
          : `Chamado ${ticket.ticketId} aberto no suporte. O time confere o Pix e libera as faíscas.`,
        "success",
      );
      setOrder((current) =>
        current && current.id === ticket.purchaseId
          ? { ...current, supportTicketId: ticket.ticketId }
          : current,
      );
      void ordersQuery.refetch();
    },
    onError: (error: unknown) => {
      toast(
        error instanceof ApiError ? error.message : "Não foi possível abrir o chamado agora.",
        "error",
      );
    },
  });

  async function copyPix() {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.pixCopyAndPaste);
      setCopied(true);
      toast("Código Pix copiado.", "success");
    } catch {
      toast("Não foi possível copiar. Selecione o código e copie à mão.", "error");
    }
  }

  const orders = ordersQuery.data ?? [];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Comprar faíscas com Pix"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-border-soft bg-surface-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-text-strong">Comprar faíscas com Pix</h3>

            <p className="mt-1 text-xs leading-relaxed text-text-subtle">
              Valores fixos de R$ 5, 10, 25, 50 ou 100. A taxa de {feePercent}% sai do pagamento e o
              líquido vira faíscas pela cotação vigente. Quanto maior a compra em relação ao cofre,
              maior o impacto no preço. A plataforma não compra faíscas de volta.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar compra de faíscas"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-soft text-text-subtle hover:bg-surface-2"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {optionsQuery.isLoading && (
          <p className="text-sm text-text-subtle">Carregando valores e cotação…</p>
        )}
        {optionsQuery.isError && (
          <p className="text-sm text-destructive" role="alert">
            Não foi possível carregar a compra de faíscas agora.
          </p>
        )}

        {options && !options.enabled && (
          <p className="rounded-xl border border-border-soft p-3 text-sm text-text-subtle">
            A compra de faíscas está desativada no momento.
          </p>
        )}

        {options?.enabled && presets.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {presets.map((quote) => {
                const active = selectedQuote?.amountCents === quote.amountCents;
                return (
                  <button
                    key={quote.amountCents}
                    type="button"
                    disabled={!quote.allowed}
                    aria-pressed={active}
                    onClick={() => setSelectedCents(quote.amountCents)}
                    className={`rounded-xl border px-2 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      active
                        ? "border-primary bg-primary-soft text-primary-text"
                        : "border-border-soft bg-surface-1 text-text-strong hover:bg-surface-2"
                    }`}
                  >
                    <span className="block text-sm font-semibold">
                      {formatBrlCents(quote.amountCents)}
                    </span>

                    <span className="mt-0.5 block text-[11px] leading-tight text-text-subtle">
                      {quote.allowed ? formatFaisca(quote.sparkAmountMf) : "Indisponível"}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedQuote && (
              <div className="space-y-2 rounded-2xl border border-border-soft bg-surface-1 p-3">
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <dt className="text-text-subtle">Valor pago</dt>

                    <dd className="font-semibold text-text-strong">
                      {formatBrlCents(selectedQuote.amountCents)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">Taxa ({feePercent}%)</dt>

                    <dd className="font-semibold text-text-strong">
                      − {formatBrlCents(selectedQuote.feeCents)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">Líquido para faíscas</dt>

                    <dd className="font-semibold text-text-strong">
                      {formatBrlCents(selectedQuote.netCents)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-text-subtle">Faíscas estimadas</dt>

                    <dd className="font-semibold text-primary">
                      {formatFaisca(selectedQuote.sparkAmountMf)}
                    </dd>
                  </div>
                </dl>

                <p className="text-[11px] leading-relaxed text-text-subtle">
                  Cotação vigente: {formatBrlMicros(selectedQuote.baseRateMicros)} por faísca ·
                  preço efetivo desta compra: {formatBrlMicros(selectedQuote.effectiveRateMicros)}
                  {selectedQuote.impactBps > 0
                    ? ` (impacto de ${(selectedQuote.impactBps / 100).toLocaleString("pt-BR")}%)`
                    : ""}
                  .
                </p>

                {!selectedQuote.allowed && (
                  <p className="text-xs text-destructive" role="alert">
                    Esse valor compraria faíscas demais do cofre agora. Escolha um valor menor.
                  </p>
                )}

                <Button
                  className="w-full rounded-full"
                  disabled={createPurchase.isPending || !selectedQuote.allowed}
                  onClick={() => createPurchase.mutate(selectedQuote.amountCents)}
                >
                  {createPurchase.isPending ? "Gerando Pix…" : "Gerar Pix"}
                </Button>
              </div>
            )}
          </>
        )}

        {order && (
          <div className="space-y-3 rounded-2xl border border-primary/30 bg-surface-1 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-text-strong">
                {formatBrlCents(order.amountCents)} → {formatFaisca(order.sparkAmountMf)}
              </div>

              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-strong">
                {statusLabel(order.status)}
              </span>
            </div>

            <p className="text-xs text-text-subtle">
              Taxa {formatBrlCents(order.feeCents)} · líquido {formatBrlCents(order.netCents)} ·
              expira em {dataHora(order.paymentExpiresAt)}
            </p>

            {order.status === "AWAITING_PAYMENT" && (
              <>
                {pixQr && (
                  <img
                    src={pixQr}
                    alt="QR Code Pix da compra de faíscas"
                    className="mx-auto h-44 w-44 rounded bg-white p-1"
                  />
                )}

                <p className="break-all rounded-lg bg-surface-card p-2 font-mono text-[10px] leading-relaxed text-text-strong">
                  {order.pixCopyAndPaste}
                </p>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full rounded-full"
                  onClick={() => void copyPix()}
                >
                  {copied ? "Código copiado" : "Copiar código Pix"}
                </Button>

                {order.supportTicketId ? (
                  <p className="rounded-xl bg-surface-2 p-2 text-xs text-text-subtle">
                    Chamado <span className="font-mono">{order.supportTicketId}</span> aberto. O
                    time confere o comprovante e libera as faíscas.
                  </p>
                ) : (
                  <div className="space-y-2 rounded-xl border border-border-soft p-3">
                    <p className="text-xs font-medium text-text-strong">
                      Envie o print do comprovante Pix para o suporte
                    </p>

                    <p className="text-[11px] leading-relaxed text-text-subtle">
                      Anexe o print do comprovante do app do banco, com valor e identificador. O
                      time confere e libera as faíscas.
                    </p>

                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void anexarPrint(file);
                        event.target.value = "";
                      }}
                    />

                    {imageUrl ? (
                      <div className="relative w-fit">
                        <img
                          src={imageUrl}
                          alt="Print do comprovante Pix da compra"
                          className="max-h-48 rounded-lg border border-border-soft object-contain"
                        />

                        <button
                          type="button"
                          aria-label="Remover print do comprovante"
                          title="Remover print do comprovante"
                          onClick={() => {
                            setImageUrl(null);
                            openSupport.reset();
                          }}
                          className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-surface-card text-muted-foreground shadow-md transition hover:text-destructive"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full rounded-full"
                        disabled={upload.status === "uploading"}
                        onClick={() => fileRef.current?.click()}
                      >
                        {upload.status === "uploading" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Paperclip className="h-4 w-4" />
                        )}

                        {upload.status === "uploading"
                          ? "Enviando print…"
                          : "Anexar print do comprovante"}
                      </Button>
                    )}

                    <Textarea
                      value={proof}
                      onChange={(event) => setProof(event.target.value)}
                      rows={2}
                      maxLength={2000}
                      placeholder="Observação (opcional): banco, horário ou detalhe do Pix"
                      aria-label="Observação sobre o comprovante Pix"
                    />

                    {uploadError ? (
                      <p role="alert" className="text-xs text-destructive">
                        {uploadError}
                      </p>
                    ) : null}

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full rounded-full"
                      disabled={openSupport.isPending || upload.status === "uploading" || !imageUrl}
                      onClick={() => openSupport.mutate()}
                    >
                      {openSupport.isPending ? "Abrindo chamado…" : "Enviar comprovante ao suporte"}
                    </Button>
                  </div>
                )}
              </>
            )}

            {order.status === "APPROVED" && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Pagamento confirmado: {formatFaisca(order.sparkAmountMf)} já estão na sua carteira.
              </p>
            )}
          </div>
        )}

        {orders.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-text-subtle">
              Minhas compras recentes
            </h4>

            <ul className="space-y-1 text-xs text-text-subtle">
              {orders.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft px-2.5 py-2"
                >
                  <span>
                    {formatBrlCents(item.amountCents)} · {formatFaisca(item.sparkAmountMf)} ·{" "}
                    {statusLabel(item.status)}
                  </span>
                  {item.status === "AWAITING_PAYMENT" && (
                    <button
                      type="button"
                      className="font-medium text-primary underline"
                      onClick={() => void showOrder(item)}
                    >
                      Abrir Pix
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
