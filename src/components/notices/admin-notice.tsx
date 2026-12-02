import { useEffect, useState } from "react";

import { texts } from "@/texts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rede-enois/design-system/ui";
import { X } from "lucide-react";

import {
  dismissNotice,
  isNoticeDismissed,
  noticeShowsBanner,
  noticeShowsModal,
} from "@/lib/notice-dismissal";

import { SandboxedHtmlFrame } from "@/components/post/sandboxed-html-frame";

import { useAdminNotice } from "./use-admin-notice";

/** Faixa: aparece em toda tela ate a pessoa fechar, porque quem nao rola a pagina nao ve o popup. */
export function AdminNoticeBanner() {
  const notice = useAdminNotice();
  const [closed, setClosed] = useState(false);

  if (
    !notice ||
    !noticeShowsBanner(notice.surface) ||
    closed ||
    isNoticeDismissed("banner", notice)
  ) {
    return null;
  }

  const fechar = () => {
    dismissNotice("banner", notice);
    setClosed(true);
  };

  return (
    <div className="border-b border-border-soft bg-primary-soft">
      <div className="mx-auto flex max-w-7xl items-center gap-2 pl-1.5 sm:pl-3">
        {/* O HTML do aviso ocupa a faixa inteira: o rotulo "Aviso" ao lado espremia o conteudo e o
            cortava na altura do recorte, com o titulo e o subtitulo do autor quebrados. Sem
            recorte, a faixa cresce ate o HTML que o admin publicou — um aviso longo demais e o
            admin quem reduz, ou publica como MODAL. O quadro não estica o primeiro filho: o fundo
            do autor, esticado, é medido de volta e a faixa cresce sem parar. */}
        <div className="min-w-0 flex-1 py-1.5">
          <SandboxedHtmlFrame html={notice.bodyHtml} title={notice.title} innerPadding={false} />
        </div>

        <button
          type="button"
          onClick={fechar}
          aria-label={texts.notices.close}
          className="mr-1.5 shrink-0 rounded-full p-1.5 text-primary-text transition hover:bg-primary/10 sm:mr-3"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Popup: abre uma vez por versao do aviso (fechar vale ate a proxima edicao). */
export function AdminNoticeDialog() {
  const notice = useAdminNotice();
  // Já nasce sabendo se abre: decidir dentro de um efeito chamava `setOpen` a cada render, e o
  // popup abria de novo depois de fechado enquanto o aviso estivesse no cache.
  const [open, setOpen] = useState(() =>
    Boolean(notice && noticeShowsModal(notice.surface) && !isNoticeDismissed("modal", notice)),
  );

  useEffect(() => {
    setOpen(
      Boolean(notice && noticeShowsModal(notice.surface) && !isNoticeDismissed("modal", notice)),
    );
  }, [notice]);

  const fechar = () => {
    if (notice) dismissNotice("modal", notice);
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) fechar();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">{notice?.title}</DialogTitle>

          <DialogDescription className="sr-only">
            {texts.notices.dialogDescription}
          </DialogDescription>
        </DialogHeader>

        {notice && (
          <SandboxedHtmlFrame
            html={notice.bodyHtml}
            title={notice.title}
            maxHeight={480}
            className="rounded-xl border border-border-soft"
          />
        )}

        <p className="text-xs text-text-subtle">{texts.notices.publishedOn(notice?.publishedAt)}</p>

        <button
          type="button"
          onClick={fechar}
          className="self-start rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
        >
          {texts.notices.closeButton}
        </button>
      </DialogContent>
    </Dialog>
  );
}
