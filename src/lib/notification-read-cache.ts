import { useCallback } from "react";

import { type InfiniteData, type QueryClient, useQueryClient } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { Notification } from "@/types/application/notification/notification";
import type { UnreadSummary } from "@/types/application/notification/unread-summary";

import { notificationsApi } from "@/lib/api/notifications";
import { refreshNotifications } from "@/lib/inbox-sync";
import { mergeRows } from "@/lib/query-first-page";

function markPage(
  page: PageResponse<Notification>,
  isTarget: (n: Notification) => boolean,
  read = true,
) {
  return {
    ...page,
    items: page.items.map((item) => (isTarget(item) ? { ...item, read } : item)),
  };
}

/**
 * Leitura otimista confirmada localmente e ainda não confirmada pelo servidor. Uma renovação que
 * começou depois da leitura pode voltar com a linha ainda não lida (a resposta saiu antes de o
 * servidor processar o pedido de leitura da OUTRA linha), e a versão fresca não pode desfazer o que
 * a pessoa já viu sumir.
 *
 * As entradas saem na resposta da leitura (o servidor confirmou), no rollback, ou quando uma
 * renovação já traz a linha lida. O teto só guarda contra um crescimento sem fim; o mapa é uma
 * janela curta, não um histórico.
 */
const pendingReads = new Map<string, number>();

const PENDING_READ_LIMIT = 500;

/** A leitura entra na janela: qualquer renovação que comece agora pode voltar sem ela. */
export function holdRead(id: string): void {
  pendingReads.set(id, Date.now());
  if (pendingReads.size > PENDING_READ_LIMIT) {
    const oldest = [...pendingReads].sort((a, b) => a[1] - b[1]);
    for (const [entry] of oldest.slice(0, pendingReads.size - PENDING_READ_LIMIT)) {
      pendingReads.delete(entry);
    }
  }
}

/** O servidor confirmou (ou a leitura falhou e foi desfeita): a linha sai da janela. */
export function settleRead(id: string | "all"): void {
  if (id !== "all") {
    pendingReads.delete(id);
    return;
  }
  pendingReads.clear();
}

function pendingIds(): Set<string> {
  return new Set(pendingReads.keys());
}

/**
 * Junta a resposta fresca às linhas que estavam na primeira página. Um aviso lido na tela depois
 * que a renovação começou volta lido, porque o servidor ainda não sabia da leitura; quem vier da
 * resposta já lido confirma e sai da janela.
 */
export function mergeWithPendingReads<T extends { id: string }>(fresh: T[], kept: T[]): T[] {
  const pending = pendingIds();
  const read = (row: T): unknown => (row as { read?: unknown }).read;
  for (const row of fresh) if (read(row) === true) pendingReads.delete(row.id);
  return mergeRows(fresh, kept).map((row) =>
    pending.has(row.id) ? ({ ...row, read: true } as T) : row,
  );
}

/** Para o teste medir a janela (e o teste limpar o estado do módulo entre casos). */
export const pendingReadIds = (): readonly string[] => [...pendingReads.keys()];

function isSummary(data: unknown): data is UnreadSummary {
  return typeof data === "object" && data !== null && "byModule" in data;
}

/** O resumo zerado: é ele que alimenta o contador do sino e do menu. */
function emptySummary(): UnreadSummary {
  return { total: 0, byModule: {} } as unknown as UnreadSummary;
}

/**
 * Marca as linhas antes da resposta e põe a leitura na janela até o servidor confirmar. A
 * devolução restaura só quem estava não lido; a renovação da primeira página respeita a janela
 * (`mergeWithPendingReads`), e as páginas antigas ficam como estão.
 */
export function markReadInCache(queryClient: QueryClient, id: string | "all") {
  const isTarget = (notification: Notification) => id === "all" || notification.id === id;
  const previous = queryClient.getQueriesData<
    PageResponse<Notification> | InfiniteData<PageResponse<Notification>> | UnreadSummary
  >({ queryKey: ["notifications"] });

  // Quem entrou na janela: no "ler tudo" são os ids das linhas que o cache acabou de ler, não a
  // palavra "all" (que nunca casa com o id de uma linha).
  const marked = new Set<string>();
  const mark = (page: PageResponse<Notification>) => ({
    ...page,
    items: page.items.map((item) => {
      if (!isTarget(item)) return item;
      marked.add(item.id);
      return { ...item, read: true };
    }),
  });

  queryClient.setQueriesData<
    PageResponse<Notification> | InfiniteData<PageResponse<Notification>> | UnreadSummary
  >({ queryKey: ["notifications"] }, (data) => {
    if (!data) return data;
    // O RESUMO é a fonte do contador do sino e do menu: "ler tudo" zera ele na hora, senão o
    // contador fica no ar até alguma outra invalidação — exatamente o relato do bug.
    if (isSummary(data)) {
      return id === "all" ? emptySummary() : data;
    }
    if ("pages" in data) return { ...data, pages: data.pages.map(mark) };
    if ("items" in data) return mark(data);
    return data;
  });
  for (const markedId of marked) holdRead(markedId);

  return () => {
    for (const markedId of marked) settleRead(markedId);
    for (const [queryKey, data] of previous) {
      if (!data) continue;
      // O resumo anterior volta na reversão também: sem isto, um "ler tudo" que falha deixaria
      // o contador zerado com as notificações ainda não lidas no servidor.
      if (isSummary(data)) {
        queryClient.setQueryData(queryKey, data);
        continue;
      }
      const pages = "pages" in data ? data.pages : [data];
      const unreadIds = new Set(
        pages.flatMap((page) =>
          page.items.filter((item) => isTarget(item) && !item.read).map((item) => item.id),
        ),
      );
      if (unreadIds.size === 0) continue;
      queryClient.setQueryData<typeof data>(queryKey, (current) => {
        if (!current || isSummary(current)) return current;
        const isUnread = (item: Notification) => unreadIds.has(item.id);
        if ("pages" in current) {
          return {
            ...current,
            pages: current.pages.map((page) => markPage(page, isUnread, false)),
          };
        }
        return markPage(current, isUnread, false);
      });
    }
  };
}

/**
 * Marks read the notification a tapped push points at (the worker passes its id along). A failure
 * is left alone on purpose: the notice simply stays unread in the bell, nothing is lost.
 */
export function useMarkPushRead() {
  const queryClient = useQueryClient();

  return useCallback(
    (id: string | null) => {
      if (!id) return;
      const rollback = markReadInCache(queryClient, id);
      void notificationsApi
        .markAsRead(id)
        .then(
          () => settleRead(id),
          () => rollback(),
        )
        // Só a primeira página de cada lista na tela: invalidar o prefixo refazia todas as páginas
        // carregadas para marcar uma linha como lida.
        .finally(() => void refreshNotifications(queryClient));
    },
    [queryClient],
  );
}
