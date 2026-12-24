import type { QueryClient } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { PostView } from "@/types/application/feed/post-view";
import type { SavedPostsCache } from "@/types/application/feed/saved-posts-cache";
import type { ActionResponse } from "@/types/application/reaction/action-response";

import { feedApi } from "@/lib/api";

/**
 * `/salvos` e o botão de salvar leem esta mesma consulta. O app a trata como
 * fresca por 30s (`router.tsx`), então a mutação precisa escrever aqui: esperar
 * expirar deixa a tela e os outros cards com a coleção anterior.
 *
 * É paginada por cursor (`useInfiniteQuery`): `listSaved` sempre aceitou cursor, mas a
 * consulta chamava sem nenhum, e quem salva mais de 20 posts não enxergava o resto (§7).
 *
 * Sem coleção carregada devolvemos `undefined` de propósito. O `setQueryData`
 * não cria a query nesse caso — uma lista de um post só esconderia o resto
 * até o próximo refetch.
 * https://tanstack.com/query/v5/docs/reference/QueryClient#queryclientsetquerydata
 */
const SAVED_POSTS_STALE_MS = 30_000;
const SAVED_POSTS_PAGE_SIZE = 20;

/**
 * Opções para `useInfiniteQuery`. `queryOptions()` só cobre queries de página única
 * (rejeita `initialPageParam`), então o contrato sai daqui como objeto tipado.
 */
export function savedPostsQueryOptions() {
  return {
    queryKey: ["saved-posts"] as const,
    queryFn: ({ pageParam }: { pageParam: string | null }) =>
      feedApi.listSaved(pageParam, SAVED_POSTS_PAGE_SIZE),
    initialPageParam: null as string | null,
    // Tolerante a página ausente: quem escreve a chave no formato antigo não pode derrubar a leitura.
    getNextPageParam: (last: PageResponse<PostView> | undefined) => last?.nextCursor ?? undefined,
    staleTime: SAVED_POSTS_STALE_MS,
  };
}

const SAVED_STATUSES = new Set(["SAVED", "ALREADY_SAVED"]);
const UNSAVED_STATUSES = new Set(["SAVE_REMOVED", "SAVE_NOT_FOUND"]);

/** `null` quando o status não decide o botão — a tela não deve inverter no escuro. */
export function savedStateFromAction(status: string): boolean | null {
  if (SAVED_STATUSES.has(status)) return true;
  if (UNSAVED_STATUSES.has(status)) return false;
  return null;
}

export function applySaveToSavedFeed(
  current: SavedPostsCache | undefined,
  post: PostView,
  result: ActionResponse,
): SavedPostsCache | undefined {
  if (!current || post.id !== result.postId) return current;
  if (!SAVED_STATUSES.has(result.status) && !UNSAVED_STATUSES.has(result.status)) return current;

  // Quem salva desmarca em qualquer página: a busca e a remoção varrem todas as carregadas.
  const pageIndex = current.pages.findIndex((page) =>
    page.items.some((item) => item.id === result.postId),
  );

  if (UNSAVED_STATUSES.has(result.status)) {
    if (pageIndex < 0) return current;
    return {
      ...current,
      pages: current.pages.map((page) => ({
        ...page,
        items: page.items.filter((item) => item.id !== result.postId),
      })),
    };
  }

  if (pageIndex >= 0) {
    return {
      ...current,
      pages: current.pages.map((page, i) =>
        i === pageIndex
          ? {
              ...page,
              items: page.items.map((item) =>
                item.id === result.postId ? { ...item, counters: result.counters } : item,
              ),
            }
          : page,
      ),
    };
  }

  // O backend lista por createdAt desc. Save novo é o mais recente e vai na frente da
  // primeira página. ALREADY_SAVED ausente do cache não traz a data original; a frente
  // evita que /salvos esconda o post até os 30s de frescor acabarem.
  const first = current.pages[0];
  if (!first) return current;
  return {
    ...current,
    pages: [
      { ...first, items: [{ ...post, counters: result.counters }, ...first.items] },
      // As páginas mais antigas já roladas continuam no cache: salvar não joga a pessoa
      // de volta pro topo da lista nem faz o resto desaparecer até o próximo refetch.
      ...current.pages.slice(1),
    ],
  };
}

export function syncSavedPostsCache(
  queryClient: QueryClient,
  post: PostView,
  result: ActionResponse,
) {
  queryClient.setQueryData<SavedPostsCache>(savedPostsQueryOptions().queryKey, (current) =>
    applySaveToSavedFeed(current, post, result),
  );
}
