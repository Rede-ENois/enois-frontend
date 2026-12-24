import { QueryClient } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { PostView } from "@/types/application/feed/post-view";
import type { SavedPostsCache } from "@/types/application/feed/saved-posts-cache";
import type { ActionResponse } from "@/types/application/reaction/action-response";
import { describe, expect, it } from "vitest";

import { applySaveToSavedFeed, savedPostsQueryOptions, syncSavedPostsCache } from "./saved-posts";

function post(id: string, saves: number): PostView {
  return {
    id,
    authorId: "author",
    authorUsername: "ana",
    authorName: "Ana",
    authorAvatar: null,
    type: "INSIGHT",
    content: "",
    tags: [],
    mediaIds: [],
    createdAt: "2026-10-23T00:00:00Z",
    visibility: "PUBLIC",
    counters: { reactions: 1, comments: 2, saves, shares: 3, reposts: 0 },
    status: "ACTIVE",
  };
}

function page(items: PostView[]): PageResponse<PostView> {
  return { items, nextCursor: null };
}

/** O cache real é infinito; uma página única é o caso do primeiro load. */
function cache(...pages: PageResponse<PostView>[]): SavedPostsCache {
  return { pages, pageParams: pages.map(() => null) };
}

function action(postId: string, status: string, saves: number): ActionResponse {
  return {
    postId,
    status,
    counters: { reactions: 1, comments: 2, saves, shares: 3, reposts: 0 },
  };
}

const ids = (data: SavedPostsCache | undefined) =>
  (data?.pages ?? []).flatMap((p) => p.items.map((i) => i.id));

describe("applySaveToSavedFeed", () => {
  it("coloca um post recém-salvo no início e usa o contador do servidor", () => {
    const current = cache(page([post("older", 4)]));
    const next = applySaveToSavedFeed(current, post("new", 0), action("new", "SAVED", 1));
    expect(ids(next)).toEqual(["new", "older"]);
    expect(next?.pages[0]?.items[0]?.counters.saves).toBe(1);
    // não muta a entrada
    expect(ids(current)).toEqual(["older"]);
  });

  it("não duplica um post que já estava salvo e atualiza o contador no lugar", () => {
    const current = cache(page([post("first", 2), post("target", 1)]));
    const next = applySaveToSavedFeed(
      current,
      post("target", 0),
      action("target", "ALREADY_SAVED", 4),
    );
    expect(ids(next)).toEqual(["first", "target"]);
    expect(next?.pages[0]?.items[1]?.counters.saves).toBe(4);
  });

  it("inclui um post que o servidor já considerava salvo e o cache não tinha", () => {
    const current = cache(page([post("older", 1)]));
    const next = applySaveToSavedFeed(
      current,
      post("missing", 0),
      action("missing", "ALREADY_SAVED", 2),
    );
    expect(ids(next)).toEqual(["missing", "older"]);
    expect(next?.pages[0]?.items[0]?.counters.saves).toBe(2);
  });

  it("tira o post da lista ao remover o save", () => {
    const current = cache(page([post("keep", 1), post("gone", 4), post("tail", 1)]));
    const next = applySaveToSavedFeed(current, post("gone", 4), action("gone", "SAVE_REMOVED", 3));
    expect(ids(next)).toEqual(["keep", "tail"]);
  });

  it("não inventa uma coleção quando a consulta ainda não foi carregada", () => {
    expect(
      applySaveToSavedFeed(undefined, post("new", 0), action("new", "SAVED", 1)),
    ).toBeUndefined();
  });

  it("ignora um status que não é de save", () => {
    const current = cache(page([post("keep", 1)]));
    expect(applySaveToSavedFeed(current, post("other", 0), action("other", "SHARED", 9))).toBe(
      current,
    );
  });

  // O cerne do cursor: um post rolado para a 2ª página continua "salvo" e é atualizado lá,
  // sem subir para a 1ª.
  it("atualiza no lugar um post salvo que estava em página mais antiga", () => {
    const current = cache(page([post("a", 1), post("b", 1)]), page([post("target", 2)]));
    const next = applySaveToSavedFeed(
      current,
      post("target", 0),
      action("target", "ALREADY_SAVED", 5),
    );
    expect(ids(next)).toEqual(["a", "b", "target"]);
    expect(next?.pages[1]?.items[0]?.counters.saves).toBe(5);
  });

  it("remove o post de QUALQUER página em que ele estava", () => {
    const current = cache(page([post("a", 1)]), page([post("b", 1), post("gone", 1)]));
    const next = applySaveToSavedFeed(current, post("gone", 1), action("gone", "SAVE_REMOVED", 0));
    expect(ids(next)).toEqual(["a", "b"]);
  });

  it("pré-carrega na 1ª página um save novo sem esvaziar as páginas roladas", () => {
    const current = cache(page([post("a", 1)]), page([post("old", 1)]));
    const next = applySaveToSavedFeed(current, post("novo", 0), action("novo", "SAVED", 1));
    expect(next?.pages).toHaveLength(2);
    expect(ids(next)).toEqual(["novo", "a", "old"]);
  });
});

describe("savedPostsQueryOptions", () => {
  it("é uma consulta paginada por cursor (não mais o teto silencioso de 20)", () => {
    const options = savedPostsQueryOptions();
    expect(options.queryKey).toEqual(["saved-posts"]);
    expect(options.initialPageParam).toBeNull();
    const getNext = options.getNextPageParam;
    expect(typeof getNext).toBe("function");
    // nextCursor vira o pageParam da próxima; null encerra a paginação.
    expect(getNext?.(page([]))).toBeUndefined();
    expect(getNext?.({ items: [post("x", 1)], nextCursor: "cur-2" })).toBe("cur-2");
  });
});

describe("syncSavedPostsCache", () => {
  it("atualiza a consulta compartilhada que a tela de salvos lê", () => {
    const client = new QueryClient();
    const key = savedPostsQueryOptions().queryKey;
    client.setQueryData<SavedPostsCache>(key, cache(page([post("older", 1)])));

    syncSavedPostsCache(client, post("new", 0), action("new", "SAVED", 1));

    const cached = client.getQueryData<SavedPostsCache>(key);
    expect(cached?.pages.flatMap((p) => p.items.map((i) => i.id))).toEqual(["new", "older"]);
  });

  it("não cria cache parcial quando ninguém carregou os salvos ainda", () => {
    const client = new QueryClient();
    syncSavedPostsCache(client, post("new", 0), action("new", "SAVED", 1));
    expect(client.getQueryData(savedPostsQueryOptions().queryKey)).toBeUndefined();
  });
});
