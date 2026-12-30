import { Button } from "@rede-enois/design-system/ui";

import { resolveCdnUrl } from "@/lib/api/media";

/**
 * Print anexado ao chamado de suporte (comprovante Pix de faíscas, Booster ou doação). O arquivo
 * fica no CDN e abre em tamanho maior ao clicar — o time confere o valor antes de aprovar.
 */
export function SupportTicketAttachment({ imageUrl }: { imageUrl: string | null }) {
  if (!imageUrl) return null;
  const src = resolveCdnUrl(imageUrl) ?? imageUrl;
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-text-subtle">Print do comprovante</p>

      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block max-w-full overflow-hidden rounded-xl border border-border-soft"
      >
        <img
          src={src}
          alt="Print do comprovante anexado ao chamado"
          className="max-h-72 w-auto max-w-full object-contain"
        />
      </a>
    </div>
  );
}

/** Aviso do deep link da notificação: o painel mostra só o chamado que precisa ser aprovado. */
export function SupportFocusBanner({
  ticketId,
  found,
  onClear,
}: {
  ticketId: string;
  found: boolean;
  onClear?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-2.5 text-sm text-primary-text">
      <span>
        {found ? (
          <>
            Mostrando o chamado <span className="font-mono">{ticketId}</span> para aprovação.
          </>
        ) : (
          <>
            O chamado <span className="font-mono">{ticketId}</span> não aparece na fila atual.
          </>
        )}
      </span>

      {onClear ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-full"
          onClick={onClear}
        >
          Ver todos os chamados
        </Button>
      ) : null}
    </div>
  );
}
