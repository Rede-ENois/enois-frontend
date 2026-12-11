import { useEffect, useState } from "react";

import { texts } from "@/texts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@rede-enois/design-system/ui";

import {
  dismissNotice,
  isNoticeDismissed,
  noticeShowsBanner,
  noticeShowsModal,
} from "@/lib/notice-dismissal";

import { SandboxedHtmlFrame } from "@/components/post/sandboxed-html-frame";

import { useAdminNotice } from "./use-admin-notice";

/**
 * Faixa: ocupa a largura livre da casca, logo abaixo do cabeçalho, e cresce até o HTML que o admin
 * publicou. Ela não cobra um clique para fechar — o aviso ao lado do conteúdo já é dispensável com
 * um X — e não tem moldura: o fundo e a forma são do HTML do autor. Quem quer um aviso que some é
 * o MODAL.
 */
export function AdminNoticeBanner() {
  const notice = useAdminNotice();

  if (!notice || !noticeShowsBanner(notice.surface)) return null;

  return (
    <div>
      {/* O quadro não estica o primeiro filho: o fundo do autor, esticado, é medido de volta e a
          faixa cresceria sem parar. */}
      <SandboxedHtmlFrame html={notice.bodyHtml} title={notice.title} innerPadding={false} />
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
