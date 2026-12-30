import { useRef } from "react";

import type { DoacaoPixPessoalCardProps } from "@/types/components/doacoes/doacao-pix-pessoal-card-props";
import { Button, Input, Label, Pill, PillRow, Textarea } from "@rede-enois/design-system/ui";
import { Copy, HeartHandshake, Loader2, Paperclip, QrCode, X } from "lucide-react";

import { formatBrlCents } from "@/lib/faisca";

const VALORES = [500, 1000, 2000, 5000];

/**
 * O QR Code pessoal do Pix: a pessoa escolhe o valor, paga e envia o print do comprovante ao
 * suporte. O time confere o print e aprova; a aprovação libera o selo de apoiador.
 *
 * A view mora aqui (design-system) porque o app não escreve markup fora do DS; o container
 * `doacao-pix-pessoal.tsx` cuida das requisições, upload e estado.
 */
export function DoacaoPixPessoalCard({
  apoiador,
  codigo,
  qrCodeDataUrl,
  valorCents,
  observacao,
  imageUrl,
  uploading,
  ticketId,
  erro,
  erroEnvio,
  abrindo,
  enviando,
  copiado,
  onValorChange,
  onAbrir,
  onObservacaoChange,
  onEscolherImagem,
  onRemoverImagem,
  onEnviarSuporte,
  onCopiar,
  onMudarValor,
}: DoacaoPixPessoalCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const valorEscolhido = valorCents !== null && VALORES.includes(valorCents) ? valorCents : null;

  const lerOutroValor = (event: React.ChangeEvent<HTMLInputElement>) => {
    const digitos = event.target.value.replace(/\D/g, "");
    if (!digitos) {
      onValorChange(null);
      return;
    }
    onValorChange(Math.min(Number(digitos), 1_000_000));
  };

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border-soft bg-surface-card p-4">
      <header className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-text-subtle">
          <HeartHandshake aria-hidden className="size-4" />
        </span>

        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text-strong">Apoie com o seu QR Code</h2>

          <p className="text-xs leading-snug text-text-subtle">
            {apoiador
              ? "Você já é apoiador. Se quiser doar de novo, escolha o valor, pague e envie o print do comprovante ao suporte."
              : "Com a sua conta, o QR Code é só seu: escolha o valor, pague e envie o print do comprovante para o time liberar o selo de apoiador."}
          </p>
        </div>
      </header>

      {apoiador ? <p className="text-sm font-medium text-primary">Selo de apoiador ativo</p> : null}

      {codigo ? (
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-sm font-medium text-text-strong">
            {formatBrlCents(codigo.amountCents)}
          </p>

          {qrCodeDataUrl ? (
            <img
              src={qrCodeDataUrl}
              alt=""
              className="size-48 self-center rounded-xl bg-surface-2 p-2"
            />
          ) : null}

          <code className="block min-w-0 break-all rounded-lg bg-surface-2 px-2 py-1.5 text-xs text-text-strong">
            {codigo.pixCopyAndPaste}
          </code>

          <p className="text-xs leading-snug text-text-subtle">
            Pague exatamente esse valor. O comprovante é conferido pelo time para liberar o selo de
            apoiador.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              disabled={enviando}
              onClick={onCopiar}
            >
              <Copy aria-hidden className="size-3.5" />
              Copiar Pix copia e cola
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={enviando}
              onClick={onMudarValor}
            >
              Mudar valor
            </Button>

            {copiado ? (
              <span role="status" className="text-xs text-text-subtle">
                Copiado!
              </span>
            ) : null}
          </div>

          {ticketId ? (
            <div
              role="status"
              className="space-y-1 rounded-xl border border-primary/30 bg-primary-soft p-3 text-sm text-primary-text"
            >
              <p className="font-medium">Chamado aberto no suporte</p>

              <p className="break-all text-xs">
                Protocolo <span className="font-mono">{ticketId}</span>
              </p>

              <p className="text-xs leading-snug">
                O time confere o print do comprovante e libera o selo de apoiador. Você recebe um
                aviso quando a doação for aprovada.
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border-soft p-3">
              <p className="text-sm font-medium text-text-strong">
                Já pagou? Envie o print do comprovante
              </p>

              <p className="text-xs leading-snug text-text-subtle">
                Anexe o print do comprovante Pix do app do banco, com o valor e o identificador da
                transação. O time confere e libera o selo de apoiador.
              </p>

              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onEscolherImagem(file);
                  event.target.value = "";
                }}
              />

              {imageUrl ? (
                <div className="relative w-fit">
                  <img
                    src={imageUrl}
                    alt="Print do comprovante anexado"
                    className="max-h-48 rounded-lg border border-border-soft object-contain"
                  />

                  <button
                    type="button"
                    aria-label="Remover print do comprovante"
                    title="Remover print do comprovante"
                    onClick={onRemoverImagem}
                    className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-surface-card text-muted-foreground shadow-md transition hover:text-destructive"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-fit rounded-full"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}

                  {uploading ? "Enviando print…" : "Anexar print do comprovante"}
                </Button>
              )}

              <Textarea
                value={observacao}
                maxLength={2000}
                rows={2}
                placeholder="Observação (opcional): banco, horário ou algum detalhe do Pix"
                aria-label="Observação sobre o comprovante Pix"
                onChange={(event) => onObservacaoChange(event.target.value)}
              />

              {erroEnvio ? (
                <p role="alert" className="text-sm text-destructive">
                  {erroEnvio}
                </p>
              ) : null}

              <div className="flex justify-start">
                <Button
                  type="button"
                  size="sm"
                  className="rounded-full"
                  disabled={enviando || uploading || !imageUrl}
                  onClick={onEnviarSuporte}
                >
                  {enviando ? "Enviando ao suporte…" : "Enviar comprovante ao suporte"}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <PillRow label="Valor da doação">
            {VALORES.map((centavos) => (
              <Pill
                key={centavos}
                size="sm"
                active={valorCents === centavos}
                onClick={() => onValorChange(valorCents === centavos ? null : centavos)}
              >
                {formatBrlCents(centavos)}
              </Pill>
            ))}
          </PillRow>

          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="doacao-outro-valor">Ou digite outro valor</Label>

            <Input
              id="doacao-outro-valor"
              inputMode="numeric"
              maxLength={9}
              value={valorEscolhido === null && valorCents !== null ? valorCents : ""}
              onChange={lerOutroValor}
            />
          </div>

          <p className="text-xs leading-snug text-text-subtle">
            O selo não é assinatura: você doa quando quiser e o código vale 36 horas.
          </p>

          {erro ? (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          ) : null}

          <div className="flex justify-start">
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              disabled={abrindo || !valorCents}
              onClick={onAbrir}
            >
              <QrCode aria-hidden className="size-3.5" />
              {abrindo ? "Gerando o código…" : "Gerar QR Code"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
