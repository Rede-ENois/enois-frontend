// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { Notification } from "@/types/application/notification/notification";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notificationsApi } from "@/lib/api";
import { refreshNotifications } from "@/lib/inbox-sync";
import { litePageSize } from "@/lib/lite-mode";
import { markReadInCache, settleRead } from "@/lib/notification-read-cache";

import { PAGE_SIZE, useNotificationsList } from "./use-notifications-list";

const lite = vi.hoisted(() => ({ on: false }));

// Como o hook real: `false` no primeiro render (igual ao HTML do servidor) e o valor do aparelho
// logo depois da montagem. Um mock que já começasse `true` esconderia a busca dobrada da carga.
vi.mock("@/lib/use-lite-mode", async () => {
  const { useEffect, useState } = await import("react");
  function useLiteMode() {
    const [on, setOn] = useState(false);
    useEffect(() => setOn(lite.on), []);
    return on;
  }
  return { useLiteMode };
});

const mocks = vi.hoisted(() => ({ list: vi.fn(), live: vi.fn() }));

/** Intervalo curto de verdade: o teste espera a recarga acontecer, sem relógio falso. */
const POLL_MS = 20;

vi.mock("@/lib/api", () => ({ notificationsApi: { list: mocks.list } }));
vi.mock("@/lib/api/notifications", () => ({ notificationsApi: { list: mocks.list } }));

// O intervalo vem do stream: com o stream aberto ele é `false` (o aviso chega por evento), sem
// ele é a recarga de segurança. Aqui o stream é controlado pelo teste.
vi.mock("@/lib/message-stream", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/message-stream")>()),
  useInboxPollInterval: () => (mocks.live() ? false : POLL_MS),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PAGE = {
  items: [
    { id: "n1", read: false, kind: "support_ticket_closed", createdAt: "2026-11-01T10:00:00Z" },
  ],
  nextCursor: null,
};

// O que cada aba pede. Por extenso, para o teste não repetir um erro da lista de produção.
const HIDDEN_KINDS = ["CONNECTION_REQUEST", "NEW_MESSAGE", "NEW_WORK_MESSAGE"];
const NOVAS_FILTERS = { read: false, excludeKind: HIDDEN_KINDS };
const HISTORICO_FILTERS = { read: true, excludeKind: HIDDEN_KINDS };

function notice(id: string, read: boolean, createdAt: string): Notification {
  return {
    id,
    kind: "reaction",
    read,
    createdAt,
    actorId: null,
    actorName: null,
    actorUsername: null,
    actorAvatar: null,
    title: "Aviso",
    body: "Aviso de teste",
    href: "/notificacoes",
    ctaLabel: "Ver",
  };
}

/**
 * Responde cada lista pelo 4º argumento, uma página por chamada, na ordem dada. A última página se
 * repete: uma chamada a mais (renovação, polling) recebe uma página em vez de `undefined`, que o
 * React Query rejeita.
 */
function serveLists(pages: {
  unread: PageResponse<Notification>[];
  read: PageResponse<Notification>[];
}) {
  const queues = { unread: [...pages.unread], read: [...pages.read] };
  vi.mocked(notificationsApi.list).mockImplementation(
    async (_cursor, _limit, _context, filters) => {
      const queue = filters?.read === false ? queues.unread : queues.read;
      const page = queue.length > 1 ? queue.shift() : queue[0];
      if (!page) throw new Error("serveLists: lista sem página");
      return page;
    },
  );
}

/**
 * Servidor de não lidos com páginas de dois: `read=false` devolve só o que ainda não foi lido, e o
 * cursor é a posição do próximo aviso. O Histórico vem vazio. `readOnServer` é a leitura que o
 * servidor confirma.
 */
function serveUnreadPages(count: number) {
  const unread = Array.from({ length: count }, (_, i) =>
    notice(`u${i + 1}`, false, `2026-11-${String(20 - i).padStart(2, "0")}T10:00:00Z`),
  );
  const readIds = new Set<string>();
  vi.mocked(notificationsApi.list).mockImplementation(async (cursor, _limit, _context, filters) => {
    if (filters?.read !== false) return { items: [], nextCursor: null };
    const pending = unread.filter((item) => !readIds.has(item.id));
    const start = cursor ? Number(cursor) : 0;
    const end = start + 2;
    return {
      items: pending.slice(start, end),
      nextCursor: end < pending.length ? String(end) : null,
    };
  });
  return { readOnServer: (id: string) => readIds.add(id) };
}

/** The bell (in the header) and the whole page (the dock's Avisos) mount side by side. */
function Bell({ onList }: { onList: (state: ReturnType<typeof useNotificationsList>) => void }) {
  onList(useNotificationsList("SOCIAL"));
  return null;
}

function Page({ onList }: { onList: (state: ReturnType<typeof useNotificationsList>) => void }) {
  onList(useNotificationsList("SOCIAL"));
  return null;
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("lista de avisos compartilhada", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;
  let page: ReturnType<typeof useNotificationsList>;

  beforeEach(() => {
    settleRead("all");
    mocks.list.mockReset().mockResolvedValue(PAGE);
    mocks.live.mockReset().mockReturnValue(false);
    host = document.createElement("div");
    document.body.appendChild(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(host);
    page = undefined as unknown as ReturnType<typeof useNotificationsList>;
  });

  afterEach(() => {
    act(() => root.unmount());
    client.clear();
    host.remove();
  });

  const render = async () => {
    await act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <Bell onList={() => {}} />
          <Page
            onList={(state) => {
              page = state;
            }}
          />
        </QueryClientProvider>,
      ),
    );
    await flush();
  };

  it("o sino e a página dividem um único fetch de cada lista", async () => {
    // Antes: o sino usava ["notifications", ctx] com limit=20 e a página
    // ["notifications","page",ctx] com limit=30 — duas chaves, duas chamadas na mesma carga, e a
    // página nunca aproveitava o cache do sino. Agora as duas montagens resolvem as MESMAS
    // consultas: uma chamada da lista que alimenta o Histórico e uma da que alimenta Novas,
    // nada mais.
    // O stream fica aberto para a recarga periódica não entrar na contagem: o que este teste prende
    // é a deduplicação das duas montagens, não o polling (que tem teste próprio).
    mocks.live.mockReturnValue(true);
    await render();

    expect(mocks.list).toHaveBeenCalledTimes(2);
    // Dez por página: a lista carrega aos poucos, como o feed e as mensagens. Cada aba pede ao
    // servidor só o que mostra (Novas, os não lidos; Histórico, os lidos) e já sem os tipos que
    // o painel esconde, para "Carregar mais" não trazer página sem nada visível.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", HISTORICO_FILTERS);
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", NOVAS_FILTERS);
    expect(page.items).toHaveLength(1);
    expect(page.items[0].id).toBe("n1");
  });

  it("no modo econômico cada lista busca uma vez na carga e as páginas seguintes vêm maiores", async () => {
    lite.on = true;
    mocks.live.mockReturnValue(true);
    serveLists({
      unread: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
      ],
      read: [
        { items: [notice("r1", true, "2026-11-02T10:00:00Z")], nextCursor: "proxima-do-historico" },
      ],
    });
    try {
      await render();

      expect(mocks.list).toHaveBeenCalledTimes(2);
      expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", HISTORICO_FILTERS);
      expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", NOVAS_FILTERS);

      mocks.list.mockClear();
      await act(async () => {
        await page.fetchNextPageOf("novas");
      });
      await act(async () => {
        await page.fetchNextPageOf("historico");
      });
      await flush();

      expect(mocks.list).toHaveBeenCalledTimes(2);
      expect(mocks.list).toHaveBeenCalledWith(
        "proxima-de-novas",
        litePageSize(PAGE_SIZE, true),
        "SOCIAL",
        NOVAS_FILTERS,
      );
      expect(mocks.list).toHaveBeenCalledWith(
        "proxima-do-historico",
        litePageSize(PAGE_SIZE, true),
        "SOCIAL",
        HISTORICO_FILTERS,
      );
    } finally {
      lite.on = false;
    }
  });

  it("não repete a mesma notificação quando ela aparece em duas páginas", async () => {
    // O servidor reescreve `createdAt` ao agrupar avisos: a mesma linha pode voltar na página
    // seguinte já carregada. Sem dedupe por id, ela aparecia duas vezes na lista.
    mocks.live.mockReturnValue(true);
    mocks.list.mockResolvedValueOnce({
      items: [
        { id: "n1", read: false, kind: "support_ticket_closed", createdAt: "2026-11-01T10:00:00Z" },
      ],
      nextCursor: "c1",
    });
    await render();
    expect(page.items).toHaveLength(1);

    mocks.list.mockResolvedValueOnce({
      items: [
        { id: "n1", read: false, kind: "support_ticket_closed", createdAt: "2026-11-01T10:00:00Z" },
        { id: "n0", read: true, kind: "support_ticket_closed", createdAt: "2026-10-31T10:00:00Z" },
      ],
      nextCursor: null,
    });
    await act(async () => {
      await page.fetchNextPageOf("historico");
    });
    await flush();

    expect(page.items.map((item) => item.id)).toEqual(["n1", "n0"]);
  });

  it("ao voltar para a aba, a lista anterior fica na tela durante a revalidação", async () => {
    await render();
    expect(page.items).toHaveLength(1);

    // Revalidação (volta ao dock depois do staleTime): a resposta demora e os itens continuam na
    // tela, em vez de a aba piscar vazia como faria uma recarga.
    let release: (value: typeof PAGE) => void = () => {};
    mocks.list.mockImplementation(
      () =>
        new Promise<typeof PAGE>((resolve) => {
          release = resolve;
        }),
    );
    // `refetch()` fica pendente até `release()`; sem await nele, o act não trava esperando a resposta.
    act(() => {
      void page.refetch();
    });
    await flush();
    expect(page.items).toHaveLength(1);

    await act(async () => release(PAGE));
    await flush();
    expect(page.items).toHaveLength(1);
  });

  it("renovar pede de novo as duas listas", async () => {
    await render();
    vi.mocked(notificationsApi.list).mockClear();

    await act(async () => {
      await page.refetch();
    });

    const readFilters = vi
      .mocked(notificationsApi.list)
      .mock.calls.map((call) => call[3]?.read)
      .sort();
    expect(readFilters).toEqual([false, true]);
  });

  it("a ação de renovar não muda entre renders, para o gesto de puxar não refazer os listeners a cada toque", async () => {
    await render();
    const renew = page.refetch;

    await render();

    expect(page.refetch).toBe(renew);
  });

  it("recarrega sozinha quando o stream está fora", async () => {
    // Antes não havia recarga nenhuma: sem stream, o aviso só aparecia ao carregar a página de novo.
    await render();
    // A contagem inicial não é o que importa (o intervalo curto pode já ter disparado durante a
    // montagem); o que este teste prende é que a recarga acontece sozinha depois.
    const afterRender = mocks.list.mock.calls.length;

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS * 3));
    });
    await flush();

    // O que importa é que a recarga aconteceu sozinha, sem ninguém pedir.
    expect(mocks.list.mock.calls.length).toBeGreaterThan(afterRender);
  });

  it("com o stream fora, Novas e Histórico recarregam sozinhas", async () => {
    await render();
    // Esquece as buscas da montagem, em que as duas listas sempre buscam: daqui para frente, só
    // conta o que a recarga automática pedir.
    mocks.list.mockClear();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS * 3));
    });
    await flush();

    // A recarga de Novas pede só os não lidos.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", NOVAS_FILTERS);
    // A recarga do Histórico pede só os lidos.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", HISTORICO_FILTERS);
  });

  it("traz o aviso não lido mesmo com dez avisos lidos mais novos que ele", async () => {
    // Issue #1147: com uma lista só, em ordem de chegada, dez avisos lidos mais novos enchiam a
    // página 1 e a reação não lida ficava na página 2, nunca carregada: o sino contava 1 e "Novas"
    // ficava vazia.
    mocks.live.mockReturnValue(true);
    const readNotices = Array.from({ length: 10 }, (_, i) =>
      notice(`m${i}`, true, `2026-11-02T10:${String(10 + i).padStart(2, "0")}:00Z`),
    );
    const reaction = notice("r1", false, "2026-11-02T09:00:00Z");
    vi.mocked(notificationsApi.list).mockImplementation(
      async (_cursor, _limit, _context, filters) =>
        filters?.read === false
          ? { items: [reaction], nextCursor: null }
          : { items: readNotices, nextCursor: "2026-11-02T10:10:00Z" },
    );

    await render();

    expect(page.items).toContainEqual(reaction);
  });

  it("com dez ou mais não lidos, o Histórico continua recebendo os lidos recentes", async () => {
    // Com uma lista só, os não lidos encheriam a página 1: o Histórico ficaria vazio
    // e, sem linhas, o painel nem mostra "Carregar mais".
    mocks.live.mockReturnValue(true);
    const unread = Array.from({ length: 10 }, (_, i) =>
      notice(`u${i}`, false, `2026-11-03T10:${10 + i}:00Z`),
    );
    const read = Array.from({ length: 10 }, (_, i) =>
      notice(`h${i}`, true, `2026-11-02T10:${10 + i}:00Z`),
    );
    serveLists({
      unread: [{ items: unread, nextCursor: "proxima-de-novas" }],
      read: [{ items: read, nextCursor: "2026-11-02T10:10:00Z" }],
    });

    await render();

    expect(page.items.filter((item) => !item.read)).toHaveLength(10);
    expect(page.items.filter((item) => item.read)).toHaveLength(10);
  });

  it("une as duas listas: um aviso por id, lido vence, do mais novo ao mais velho", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unread: [
        {
          items: [
            notice("a", false, "2026-11-02T12:00:00Z"),
            notice("same", false, "2026-11-02T11:00:00Z"),
            notice("c", false, "2026-11-02T09:00:00Z"),
          ],
          nextCursor: null,
        },
      ],
      read: [
        {
          items: [
            notice("same", true, "2026-11-02T11:00:00Z"),
            notice("b", true, "2026-11-02T10:00:00Z"),
          ],
          nextCursor: null,
        },
      ],
    });

    await render();

    expect(page.items.map((item) => [item.id, item.read])).toEqual([
      ["a", false],
      ["same", true],
      ["b", true],
      ["c", false],
    ]);
    expect(page.latest.map((item) => item.id)).toEqual(["a", "same", "b", "c"]);
  });

  it("um aviso lido em outro aparelho sai de Novas quando o Histórico o traz lido", async () => {
    // A renovação da primeira página guarda as linhas que não vieram na resposta, então Novas
    // continua com a versão não lida. O Histórico traz a lida, e é ela que a pessoa deve ver.
    mocks.live.mockReturnValue(true);
    const unreadNotice = notice("X", false, "2026-11-02T10:00:00Z");
    let readElsewhere = false;
    vi.mocked(notificationsApi.list).mockImplementation(
      async (_cursor, _limit, _context, filters) => {
        if (filters?.read === false) {
          return { items: readElsewhere ? [] : [unreadNotice], nextCursor: null };
        }
        return {
          items: readElsewhere ? [{ ...unreadNotice, read: true }] : [],
          nextCursor: null,
        };
      },
    );
    await render();
    expect(page.items.map((item) => [item.id, item.read])).toEqual([["X", false]]);

    readElsewhere = true;
    await act(async () => {
      await refreshNotifications(client);
    });
    await flush();

    expect(page.items.map((item) => [item.id, item.read])).toEqual([["X", true]]);
  });

  it("carregar mais em Novas pede só a lista de não lidos, pelo cursor dela", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unread: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
        { items: [notice("u2", false, "2026-11-01T09:00:00Z")], nextCursor: null },
      ],
      read: [
        { items: [notice("r1", true, "2026-11-02T10:00:00Z")], nextCursor: "proxima-do-historico" },
      ],
    });
    await render();
    expect(page.hasMoreByTab.novas).toBe(true);
    // Esquece as buscas da montagem: daqui para frente, só conta o que "Carregar mais" pedir.
    mocks.list.mockClear();

    await act(async () => {
      await page.fetchNextPageOf("novas");
    });
    await flush();

    expect(mocks.list).toHaveBeenCalledExactlyOnceWith(
      "proxima-de-novas",
      10,
      "SOCIAL",
      NOVAS_FILTERS,
    );
    expect(page.items.map((item) => item.id)).toEqual(["r1", "u1", "u2"]);
    expect(page.hasMoreByTab).toEqual({ novas: false, historico: true });
  });

  it("carregar mais no Histórico pede só a lista que o alimenta, pelo cursor dela", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unread: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
      ],
      read: [
        { items: [notice("r1", true, "2026-11-02T10:00:00Z")], nextCursor: "proxima-do-historico" },
        { items: [notice("r0", true, "2026-11-01T10:00:00Z")], nextCursor: null },
      ],
    });
    await render();
    // Esquece as buscas da montagem: daqui para frente, só conta o que "Carregar mais" pedir.
    mocks.list.mockClear();

    await act(async () => {
      await page.fetchNextPageOf("historico");
    });
    await flush();

    expect(mocks.list).toHaveBeenCalledExactlyOnceWith(
      "proxima-do-historico",
      10,
      "SOCIAL",
      HISTORICO_FILTERS,
    );
    expect(page.items.map((item) => item.id)).toEqual(["r1", "u1", "r0"]);
    expect(page.hasMoreByTab.historico).toBe(false);
  });

  it.each(["u1", "u2"])(
    "ler %s com só a primeira página de Novas carregada não tira o Carregar mais",
    async (id) => {
      mocks.live.mockReturnValue(true);
      const server = serveUnreadPages(6);
      await render();
      expect(page.items.map((item) => item.id)).toEqual(["u1", "u2"]);
      expect(page.hasMoreByTab.novas).toBe(true);

      server.readOnServer(id);
      await act(async () => {
        markReadInCache(client, id);
        await refreshNotifications(client);
      });
      await flush();

      expect(page.items.some((item) => !item.read)).toBe(true);
      expect(page.hasMoreByTab.novas).toBe(true);
    },
  );

  it("ler o último aviso com duas páginas de Novas carregadas não tira o Carregar mais", async () => {
    mocks.live.mockReturnValue(true);
    const server = serveUnreadPages(6);
    await render();
    await act(async () => {
      await page.fetchNextPageOf("novas");
    });
    await flush();
    expect(page.items.map((item) => item.id)).toEqual(["u1", "u2", "u3", "u4"]);
    expect(page.hasMoreByTab.novas).toBe(true);

    server.readOnServer("u4");
    await act(async () => {
      markReadInCache(client, "u4");
      await refreshNotifications(client);
    });
    await flush();

    expect(page.items.some((item) => !item.read)).toBe(true);
    expect(page.hasMoreByTab.novas).toBe(true);
  });

  it("Novas oferece mais quando a lista dela tem próxima página", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unread: [
        {
          items: [
            notice("u1", false, "2026-11-02T09:00:00Z"),
            notice("u2", false, "2026-11-01T09:00:00Z"),
          ],
          nextCursor: "proxima-de-novas",
        },
      ],
      read: [{ items: [], nextCursor: null }],
    });
    await render();

    expect(page.hasMoreByTab.novas).toBe(true);
  });

  it("ler um aviso renova só a primeira página de Novas, e Carregar mais continua do cursor da última página carregada", async () => {
    // Não pular aviso é garantia do backend (#1215), provada lá; aqui se prova o que o front faz com
    // o cursor opaco: renovar pede só o topo e não mexe nas páginas de baixo, então a pessoa
    // continua de onde parou. O servidor é um roteiro: cada cursor devolve a página que o backend
    // mandaria pelo contrato dele, em que um aviso lido não volta para a lista de não lidos. A
    // união das listas e a regra do botão têm testes próprios.
    mocks.live.mockReturnValue(true);
    const [a, b, c, d, e] = ["A", "B", "C", "D", "E"].map((id, index) =>
      notice(id, false, `2026-11-0${9 - index}T10:00:00Z`),
    );
    const firstPages: PageResponse<Notification>[] = [
      { items: [a, b], nextCursor: "c1" },
      { items: [b, c], nextCursor: "c1-depois-da-leitura" },
    ];
    const pagesByCursor: Record<string, PageResponse<Notification>> = {
      c1: { items: [c, d], nextCursor: "c2" },
      c2: { items: [e], nextCursor: null },
    };
    vi.mocked(notificationsApi.list).mockImplementation(
      async (cursor, _limit, _context, filters) => {
        if (filters?.read !== false) return { items: [], nextCursor: null };
        const scripted = cursor ? pagesByCursor[cursor] : firstPages.shift();
        if (!scripted) throw new Error(`roteiro sem resposta para o cursor ${String(cursor)}`);
        return scripted;
      },
    );
    const novasCursors = () =>
      mocks.list.mock.calls.filter((call) => call[3]?.read === false).map((call) => call[0]);

    await render();
    await act(async () => {
      await page.fetchNextPageOf("novas");
    });
    await flush();

    mocks.list.mockClear();
    await act(async () => {
      markReadInCache(client, "A");
      await refreshNotifications(client);
    });
    await flush();
    expect(novasCursors()).toEqual([null]);

    mocks.list.mockClear();
    await act(async () => {
      await page.fetchNextPageOf("novas");
    });
    await flush();
    expect(novasCursors()).toEqual(["c2"]);
  });

  it("a notificação lida não reaparece quando a renovação traz a resposta velha (#1470)", async () => {
    // O relato: ler a 2 logo depois da 1; a renovação disparada pela 1 volta do servidor com a 2
    // ainda não lida e ela reaparecia na tela. O servidor aqui confirma só a leitura da 1.
    mocks.live.mockReturnValue(true);
    const serverRead = new Set<string>();
    vi.mocked(notificationsApi.list).mockImplementation(
      async (_cursor, _limit, _context, filters) => {
        if (filters?.read !== false) return { items: [], nextCursor: null };
        return {
          items: [
            notice("1", serverRead.has("1"), "2026-11-02T12:00:00Z"),
            notice("2", serverRead.has("2"), "2026-11-02T11:00:00Z"),
          ],
          nextCursor: null,
        };
      },
    );
    await render();
    expect(page.items.map((item) => [item.id, item.read])).toEqual([
      ["1", false],
      ["2", false],
    ]);

    await act(async () => {
      markReadInCache(client, "1");
      markReadInCache(client, "2");
      await refreshNotifications(client);
    });
    await flush();

    expect(page.items.map((item) => [item.id, item.read])).toEqual([
      ["1", true],
      ["2", true],
    ]);

    // O servidor processa depois: a próxima renovação já traz as duas lidas e a tela segue igual.
    serverRead.add("1");
    serverRead.add("2");
    await act(async () => {
      await refreshNotifications(client);
    });
    await flush();
    expect(page.items.map((item) => [item.id, item.read])).toEqual([
      ["1", true],
      ["2", true],
    ]);
    settleRead("all");
  });

  it("não consulta enquanto o stream entrega os avisos", async () => {
    mocks.live.mockReturnValue(true);
    await render();
    // Duas na montagem porque cada lista tem a sua chave; o que este teste prende é que o número
    // não cresce depois.
    expect(mocks.list).toHaveBeenCalledTimes(2);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS * 3));
    });
    await flush();

    expect(mocks.list).toHaveBeenCalledTimes(2);
  });
});
