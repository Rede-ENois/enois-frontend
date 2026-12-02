import { useCallback } from "react";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { Notification } from "@/types/application/notification/notification";
import type { InterfaceContext, NotificationTab } from "@rede-enois/design-system/domain";

import { notificationsApi } from "@/lib/api";
import { useInboxPollInterval } from "@/lib/message-stream";
import { useLiteMode } from "@/lib/use-lite-mode";

/**
 * The notices behind the bell and the full page come from two lists, one per tab of the panel:
 * - "Novas" is fed by the unread-first list (`unreadFirst=true`), so an unread notice is never
 *   stuck on a page nobody loads because newer read notices filled the first one (issue #1147);
 * - "Histórico" is fed by the recent list (arrival order), so someone with ten or more unread
 *   notices still sees the read ones.
 * The panel receives the union of both and splits the tabs by `read` itself. Each list has a
 * single query key, so whoever arrives second (the bell on desktop, the whole page on the phone)
 * reuses the cache instead of asking the server again. Both keys sit under ["notifications"], so
 * reading a row and the summary behind the menu signals invalidate together.
 */
export const PAGE_SIZE = 10;

/**
 * No modo econômico a página é maior: a lista é lida com os NÃO LIDOS primeiro (issue #1147), e
 * um aviso não lido fora da primeira página é justamente o que deixava a aba "Novas" vazia com o
 * sino contando.
 */
export const LITE_PAGE_SIZE = 30;

/**
 * How many rows of each list the bell previews, sliced from the page it already has so the bell
 * costs no extra request. The slice is per list, so the bell can show up to twice this many.
 */
export const PREVIEW_SIZE = 10;

/**
 * Recarga de segurança enquanto o stream estiver fora. Com ele aberto o valor é `false`: o aviso
 * chega por evento, não por consulta periódica.
 */
export const NOTIFICATIONS_POLL_MS = 60_000;

export function useNotificationsList(context: InterfaceContext, enabled = true) {
  const lite = useLiteMode();
  // Com o stream aberto o aviso chega sozinho (`event: notification`) e não há o que consultar;
  // sem ele (offline, proxy que corta a conexão, sessão expirada) esta recarga é a rede de
  // segurança para o sino não ficar parado até a pessoa recarregar a página.
  const pollMs = useInboxPollInterval(NOTIFICATIONS_POLL_MS, lite);

  const pageSize = lite ? LITE_PAGE_SIZE : PAGE_SIZE;

  const shared = {
    initialPageParam: null as string | null,
    getNextPageParam: (last: PageResponse<Notification>) => last.nextCursor ?? undefined,
    enabled,
    staleTime: 30_000,
    refetchInterval: pollMs,
    // Voltar à aba pelo dock mostra a lista na hora: o que já veio fica na tela enquanto a
    // revalidação corre, em vez de piscar vazia como uma recarga.
    placeholderData: keepPreviousData,
  };

  const recent = useInfiniteQuery({
    ...shared,
    queryKey: ["notifications", context, "recent", lite],
    queryFn: ({ pageParam }) => notificationsApi.list(pageParam, pageSize, context),
  });

  const unreadFirst = useInfiniteQuery({
    ...shared,
    queryKey: ["notifications", context, "unread-first", lite],
    queryFn: ({ pageParam }) => notificationsApi.list(pageParam, pageSize, context, true),
    // O backend pagina esta lista por posição: ler um aviso já carregado faz os seguintes subirem
    // uma posição, e o cursor guardado pularia um não lido. Até o backend paginar por chave, a
    // renovação (`inbox-sync`) refaz todas as páginas desta lista.
    meta: { refreshAllPages: true },
  });

  const lists = [recent, unreadFirst];

  // Estável entre renders, como o `refetch` de cada query: a página usa esta função como
  // dependência do gesto de puxar para renovar, e uma função nova a cada render refazia os
  // listeners do gesto a cada toque.
  const { refetch: refetchRecent } = recent;
  const { refetch: refetchUnreadFirst } = unreadFirst;
  const refetch = useCallback(
    () => Promise.all([refetchRecent(), refetchUnreadFirst()]),
    [refetchRecent, refetchUnreadFirst],
  );

  return {
    /**
     * Every page fetched so far from both lists, merged: the full page lists all of them,
     * including what "Carregar mais" already brought.
     */
    items: mergeNotices(lists.flatMap((list) => list.data?.pages.map((page) => page.items) ?? [])),
    /**
     * Only the first page of each list: what the bell previews. The bell and the full page share
     * the same query, so when the full page loads further, the bell keeps only the first rows.
     */
    latest: mergeNotices(
      lists.map((list) => list.data?.pages[0]?.items.slice(0, PREVIEW_SIZE) ?? []),
    ),
    hasMoreByTab: {
      novas: unreadFirst.hasNextPage && endsInUnread(unreadFirst.data?.pages),
      historico: recent.hasNextPage,
    },
    isFetching: lists.some((list) => list.isFetching),
    // Cada clique avança uma lista só, então a união já é a lista da aba clicada. O painel tem um
    // único `loadingMore` e não conta qual aba está aberta.
    isFetchingNextPage: lists.some((list) => list.isFetchingNextPage),
    fetchNextPageOf: (tab: Exclude<NotificationTab, "solicitacoes">) =>
      (tab === "novas" ? unreadFirst : recent).fetchNextPage(),
    refetch,
  };
}

/**
 * União das páginas das duas listas, do aviso mais novo ao mais velho, para o agrupamento por dia
 * do painel:
 * - uma linha por id: um aviso agrupado muda de `createdAt` no servidor e pode voltar numa página
 *   seguinte, e o mesmo aviso pode estar nas duas listas;
 * - o lido vence: o mesmo id lido numa lista e não lido na outra foi lido (ler é irreversível; a
 *   única volta é o rollback em `markReadInCache`, que restaura as duas).
 */
function mergeNotices(pages: Notification[][]): Notification[] {
  const byId = new Map<string, Notification>();
  for (const notice of pages.flat()) {
    if (isFirstOrReadVersion(notice, byId.get(notice.id))) byId.set(notice.id, notice);
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Se o último aviso carregado da lista de não lidos primeiro ainda é não lido. O servidor manda os
 * não lidos antes dos lidos, então um lido no fim do que já veio quer dizer que não sobrou não lido
 * nas páginas seguintes. Sem páginas, ou com a última vazia, não há o que oferecer.
 */
function endsInUnread(pages: PageResponse<Notification>[] | undefined): boolean {
  return pages?.at(-1)?.items.at(-1)?.read === false;
}

function isFirstOrReadVersion(notice: Notification, known: Notification | undefined): boolean {
  return !known || (notice.read && !known.read);
}
