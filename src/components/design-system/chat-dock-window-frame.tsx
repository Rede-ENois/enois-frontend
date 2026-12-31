import type { ReactNode } from "react";

import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import { ChevronDown, ChevronUp, X } from "lucide-react";

/**
 * Moldura da mini-janela do dock com minimizar e fechar.
 *
 * O `ChatDockWindow` publicado só tem o X; aqui a janela ganha o botão de recolher para uma barra
 * compacta (como no Facebook/LinkedIn), preservando a conversa aberta no estado do dock para
 * voltar com um clique. Minimizada, a barra mostra o nome de quem se conversa e o X.
 */
export function ChatDockWindowFrame({
  loading,
  minimized,
  title,
  onMinimize,
  onRestore,
  onClose,
  children,
}: {
  loading: boolean;
  minimized: boolean;
  title: string;
  onMinimize: () => void;
  onRestore: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const messages = useMessages().chatDock;

  if (minimized) {
    return (
      <div className="flex h-11 w-[22rem] items-center gap-1 rounded-t-2xl border border-border-soft bg-surface-card px-2 shadow-xl">
        <button
          type="button"
          onClick={onRestore}
          aria-label={texts.messages.chatRestore}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-surface-2"
        >
          <ChevronUp className="h-4 w-4 shrink-0 text-text-subtle" />

          <span className="truncate text-sm font-medium text-text-strong">{title}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label={messages.close}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-text-subtle transition hover:bg-surface-2 hover:text-text-strong"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex h-[32rem] w-[22rem] flex-col overflow-hidden rounded-t-2xl border border-border-soft bg-surface-card shadow-xl">
      <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={onMinimize}
          aria-label={texts.messages.chatMinimize}
          className="grid h-7 w-7 place-items-center rounded-full bg-surface-card/80 text-text-subtle shadow-sm transition hover:bg-surface-2 hover:text-text-strong"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label={messages.close}
          className="grid h-7 w-7 place-items-center rounded-full bg-surface-card/80 text-text-subtle shadow-sm transition hover:bg-surface-2 hover:text-text-strong"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <>
          <div className="flex items-center border-b border-border-soft px-4 py-3 pr-20">
            <span className="h-4 w-24 animate-pulse rounded bg-surface-2" />
          </div>

          <div className="flex flex-1 items-center justify-center">
            <span className="text-xs text-text-subtle">{messages.loading}</span>
          </div>
        </>
      ) : (
        children
      )}
    </div>
  );
}
