import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ScheduledPostView } from "@/types/application/feed/scheduled-post-view";
import type { ScheduledDetailsView } from "@/types/components/feed/scheduled-details-view";
import { useToast } from "@rede-enois/design-system/ui";

import { feedApi } from "@/lib/api/feed";

import { ScheduledPostList } from "@/components/design-system/scheduled-post-detail";
import { scheduledListPresenter } from "@/components/feed/scheduled-post-presenter";

/** O blog agendado mora na mesma fila do feed, só com o tipo `BLOG`. */
const TIPO_BLOG = "BLOG";

/** A mesma consulta que o feed usa: a fila é uma só, e cancelar daqui limpa as duas telas. */
const FILA = ["feed", "scheduled"] as const;

/**
 * Os posts do blog que ainda vão ao ar, na tela em que foram agendados (/blog/post/new). Sem isso,
 * desmarcar exigiria procurar o agendado no feed. Cancelar é o da fila (o servidor confere o dono);
 * "Trazer para o editor" devolve o texto ao botão devolvido e tira o agendado da fila.
 */
export function ScheduledBlogPosts({
  onBringBack,
}: {
  onBringBack?: (agendado: { title: string; body: string; format: string }) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: fila, isSuccess } = useQuery({
    queryKey: FILA,
    queryFn: () => feedApi.scheduled(),
    staleTime: 60_000,
  });

  const saiuDaFila = (id: string) => {
    const semOCancelado = (atual: ScheduledPostView[] | undefined) =>
      (atual ?? []).filter((agendado) => agendado.id !== id);
    // A lista do feed pode não estar aberta nesta aba: o que estiver em cache também perde a linha.
    queryClient.setQueriesData({ queryKey: FILA }, semOCancelado);
  };

  const cancelar = useMutation({
    mutationFn: (id: string) => feedApi.cancelScheduled(id),
    onSuccess: (resultado) => {
      saiuDaFila(resultado.id);
      toast(texts.blog.editor.scheduleCancelled, "success");
    },
    onError: (error) => toast(error.message, "error"),
  });

  // Trazer de volta é só sair da fila: o texto volta ao editor, que o salva de novo se a pessoa
  // quiser (não passa por rascunho do feed, que é outro tipo de escrita).
  const trazer = useMutation({
    mutationFn: (id: string) => feedApi.cancelScheduled(id),
    onSuccess: (resultado) => {
      saiuDaFila(resultado.id);
      toast(texts.blog.editor.scheduleBroughtBack, "success");
    },
    onError: (error) => toast(error.message, "error"),
  });

  // Enquanto a fila não chegou não há nada a mostrar — e nada a dizer sobre ela.
  const agendados = isSuccess ? fila.filter((agendado) => agendado.type === TIPO_BLOG) : [];
  if (agendados.length === 0) return null;

  const views = scheduledListPresenter(agendados, (pagina) => pagina);
  const buscar = (id: string) => agendados.find((agendado) => agendado.id === id) ?? null;

  const trazerParaOEditor = (view: ScheduledDetailsView) => {
    const agendado = buscar(view.key);
    if (!agendado) return;
    onBringBack?.({
      title: agendado.content ?? "",
      body: agendado.articleBody ?? "",
      // O formato desceu junto: o corpo de um post em HTML marcado como markdown iria como texto.
      format: agendado.bodyFormat === "HTML" ? "HTML" : "MARKDOWN",
    });
    trazer.mutate(view.key);
  };

  return (
    <ScheduledPostList
      views={views}
      openId={openId}
      canceling={cancelar.isPending || trazer.isPending}
      onToggle={(id) => setOpenId((atual) => (atual === id ? null : id))}
      onCancel={(id) => cancelar.mutate(id)}
      onEdit={onBringBack ? trazerParaOEditor : undefined}
    />
  );
}
