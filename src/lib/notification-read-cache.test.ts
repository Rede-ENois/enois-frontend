import { QueryClient } from "@tanstack/react-query";

import type { Notification } from "@/types/application/notification/notification";
import { describe, expect, it } from "vitest";

import {
  holdRead,
  markReadInCache,
  mergeWithPendingReads,
  pendingReadIds,
  settleRead,
} from "./notification-read-cache";

const notification = (id: string): Notification =>
  ({ id, kind: "NEW_REACTION", read: false }) as Notification;

describe("markReadInCache", () => {
  it("dims the opened notification in the bell list and in the full page at once", () => {
    const client = new QueryClient();
    client.setQueryData(["notifications", "SOCIAL"], {
      items: [notification("a"), notification("b")],
      nextCursor: null,
    });
    client.setQueryData(["notifications", "page", "SOCIAL"], {
      pages: [{ items: [notification("a")], nextCursor: null }],
      pageParams: [null],
    });
    client.setQueryData(["notifications", "summary", "SOCIAL"], { total: 2, byModule: {} });

    markReadInCache(client, "a");

    const bell = client.getQueryData<{ items: Notification[] }>(["notifications", "SOCIAL"]);
    const page = client.getQueryData<{ pages: { items: Notification[] }[] }>([
      "notifications",
      "page",
      "SOCIAL",
    ]);
    expect(bell?.items.map((item) => item.read)).toEqual([true, false]);
    expect(page?.pages[0].items[0].read).toBe(true);
    expect(client.getQueryData(["notifications", "summary", "SOCIAL"])).toEqual({
      total: 2,
      byModule: {},
    });
  });

  it("marks everything for read-all", () => {
    const client = new QueryClient();
    client.setQueryData(["notifications", "SOCIAL"], {
      items: [notification("a"), notification("b")],
      nextCursor: null,
    });

    markReadInCache(client, "all");

    const bell = client.getQueryData<{ items: Notification[] }>(["notifications", "SOCIAL"]);
    expect(bell?.items.every((item) => item.read)).toBe(true);
  });

  /**
   * O contador do sino e do menu vem do RESUMO (byModule), não das linhas: "limpar" zerava as
   * linhas e deixava o contador no ar até alguma outra invalidação — o relato do bug. Ler tudo
   * zera o resumo na hora; ler UMA linha não o mexe (a contagem das outras continua).
   */
  it("zerar tudo zera o resumo do contador; ler uma não o mexe", () => {
    const client = new QueryClient();
    client.setQueryData(["notifications", "SOCIAL"], {
      items: [notification("a"), notification("b")],
      nextCursor: null,
    });
    client.setQueryData(["notifications", "summary", "SOCIAL"], {
      total: 2,
      byModule: { NEW_REACTION: 1, MENTION: 1 },
    });

    markReadInCache(client, "all");

    const summary = client.getQueryData<{ total: number; byModule: Record<string, number> }>([
      "notifications",
      "summary",
      "SOCIAL",
    ]);
    expect(summary?.total).toBe(0);
    expect(summary?.byModule).toEqual({});

    // Ler UMA linha: o resumo fica como está (as outras contagens continuam valendo) —
    // o refetch do servidor resolve o valor exato logo depois.
    client.setQueryData(["notifications", "summary", "SOCIAL"], {
      total: 2,
      byModule: { NEW_REACTION: 1, MENTION: 1 },
    });
    markReadInCache(client, "a");
    expect(
      client.getQueryData<{ total: number; byModule: Record<string, number> }>([
        "notifications",
        "summary",
        "SOCIAL",
      ]),
    ).toEqual({ total: 2, byModule: { NEW_REACTION: 1, MENTION: 1 } });
  });

  /** Um "ler tudo" que falha restaura o resumo anterior junto das linhas. */
  it("a reversão restaura o resumo anterior", () => {
    const client = new QueryClient();
    client.setQueryData(["notifications", "SOCIAL"], {
      items: [notification("a")],
      nextCursor: null,
    });
    const summaryAnterior = { total: 1, byModule: { NEW_REACTION: 1 } };
    client.setQueryData(["notifications", "summary", "SOCIAL"], summaryAnterior);

    const rollback = markReadInCache(client, "all");
    expect(client.getQueryData(["notifications", "summary", "SOCIAL"])).toEqual({
      total: 0,
      byModule: {},
    });

    rollback();
    expect(client.getQueryData(["notifications", "summary", "SOCIAL"])).toEqual(summaryAnterior);
  });

  it("restaura só a leitura afetada sem perder conteúdo, cursores ou linhas novas", () => {
    const client = new QueryClient();
    const key = ["notifications", "page", "SOCIAL"];
    client.setQueryData(key, {
      pages: [
        { items: [notification("a")], nextCursor: "older" },
        { items: [notification("b")], nextCursor: null },
      ],
      pageParams: [null, "older"],
    });

    const rollback = markReadInCache(client, "b");

    client.setQueryData(key, {
      pages: [
        { items: [{ ...notification("a"), read: true }], nextCursor: "older" },
        {
          items: [
            { ...notification("b"), read: true, body: "Conteúdo atualizado" },
            notification("c"),
          ],
          nextCursor: "next",
        },
      ],
      pageParams: [null, "older"],
    });
    rollback?.();

    expect(client.getQueryData(key)).toMatchObject({
      pages: [
        { items: [{ id: "a", read: true }], nextCursor: "older" },
        {
          items: [
            { id: "b", read: false, body: "Conteúdo atualizado" },
            { id: "c", read: false },
          ],
          nextCursor: "next",
        },
      ],
      pageParams: [null, "older"],
    });
    client.clear();
  });
});

describe("leitura que volta na renovação (#1470)", () => {
  /**
   * O relato: ler a 2 logo depois da 1, e a renovação disparada pela 1 termina antes de o servidor
   * processar a leitura da 2 — a resposta velha traz a 2 não lida e ela reaparecia na tela.
   */
  it("a renovação não desfaz a leitura que ainda não chegou ao servidor", () => {
    const client = new QueryClient();
    const list = ["notifications", "SOCIAL", "unread"];
    client.setQueryData(list, {
      pages: [{ items: [notification("1"), notification("2")], nextCursor: null }],
      pageParams: [null],
    });

    markReadInCache(client, "1");
    markReadInCache(client, "2");

    // Resposta servida antes de o servidor aplicar a leitura da 2.
    const fresh = [notification("1"), notification("2")];
    const current = client.getQueryData<{ pages: { items: Notification[] }[] }>(list);
    const merged = mergeWithPendingReads(fresh, current!.pages[0].items);

    expect(merged.map((item) => [item.id, item.read])).toEqual([
      ["1", true],
      ["2", true],
    ]);
  });

  it("quando o servidor confirma a leitura, a linha sai da janela e a resposta manda", () => {
    settleRead("all");
    holdRead("9");
    expect(pendingReadIds()).toContain("9");

    const confirmed = mergeWithPendingReads([{ id: "9", read: true }], []);

    expect(confirmed).toEqual([{ id: "9", read: true }]);
    expect(pendingReadIds()).not.toContain("9");
    settleRead("all");
  });

  it("leitura desfeita (falha) não fica na janela", () => {
    settleRead("all");
    const client = new QueryClient();
    client.setQueryData(["notifications", "SOCIAL", "unread"], {
      pages: [{ items: [notification("x")], nextCursor: null }],
      pageParams: [null],
    });
    const rollback = markReadInCache(client, "x");
    expect(pendingReadIds()).toContain("x");

    rollback();

    expect(pendingReadIds()).not.toContain("x");
  });

  it("o 'ler tudo' põe os ids lidos na janela, e não a palavra all", () => {
    settleRead("all");
    const client = new QueryClient();
    const list = ["notifications", "SOCIAL", "unread"];
    client.setQueryData(list, {
      pages: [{ items: [notification("1"), notification("2")], nextCursor: null }],
      pageParams: [null],
    });

    markReadInCache(client, "all");
    expect(pendingReadIds()).not.toContain("all");
    expect(pendingReadIds()).toEqual(expect.arrayContaining(["1", "2"]));

    const fresh = [notification("1"), notification("2")];
    const merged = mergeWithPendingReads(fresh, []);
    expect(merged.map((item) => [item.id, item.read])).toEqual([
      ["1", true],
      ["2", true],
    ]);
    settleRead("all");
  });

  it("o 'ler tudo' que falha tira da janela os ids que ele marcou", () => {
    settleRead("all");
    const client = new QueryClient();
    const list = ["notifications", "SOCIAL", "unread"];
    client.setQueryData(list, {
      pages: [{ items: [notification("1"), notification("2")], nextCursor: null }],
      pageParams: [null],
    });

    const rollback = markReadInCache(client, "all");
    rollback();

    expect(pendingReadIds()).toEqual([]);
  });
});
