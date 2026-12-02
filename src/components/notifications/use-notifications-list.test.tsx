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
import { markReadInCache } from "@/lib/notification-read-cache";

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

function notice(id: string, read: boolean, createdAt: string, kind = "reaction"): Notification {
  return {
    id,
    kind,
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
  unreadFirst: PageResponse<Notification>[];
  recent: PageResponse<Notification>[];
}) {
  const queues = { unreadFirst: [...pages.unreadFirst], recent: [...pages.recent] };
  vi.mocked(notificationsApi.list).mockImplementation(
    async (_cursor, _limit, _context, unreadFirst) => {
      const queue = unreadFirst ? queues.unreadFirst : queues.recent;
      const page = queue.length > 1 ? queue.shift() : queue[0];
      if (!page) throw new Error("serveLists: lista sem página");
      return page;
    },
  );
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
    // Dez por página: a lista carrega aos poucos, como o feed e as mensagens. `unreadFirst` é o
    // que faz a aba "Novas" encontrar o aviso não lido que o sino conta (#1147). A lista que
    // alimenta o Histórico vai sem ele, exatamente como antes.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL");
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", true);
    expect(page.items).toHaveLength(1);
    expect(page.items[0].id).toBe("n1");
  });

  it("no modo econômico cada lista busca uma vez na carga e as páginas seguintes vêm maiores", async () => {
    lite.on = true;
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
      ],
      recent: [
        { items: [notice("r1", true, "2026-11-02T10:00:00Z")], nextCursor: "proxima-do-historico" },
      ],
    });
    try {
      await render();

      expect(mocks.list).toHaveBeenCalledTimes(2);
      expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL");
      expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", true);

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
        true,
      );
      expect(mocks.list).toHaveBeenCalledWith(
        "proxima-do-historico",
        litePageSize(PAGE_SIZE, true),
        "SOCIAL",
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

    const unreadFirstFlags = vi
      .mocked(notificationsApi.list)
      .mock.calls.map((call) => call[3] === true)
      .sort();
    expect(unreadFirstFlags).toEqual([false, true]);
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

    // A recarga de Novas pede os não lidos primeiro.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL", true);
    // A recarga do Histórico pede a lista em ordem de chegada, sem opção.
    expect(mocks.list).toHaveBeenCalledWith(null, 10, "SOCIAL");
  });

  it("traz o aviso não lido empurrado para a página seguinte pela lista que alimenta o Histórico", async () => {
    // Issue #1147: dez mensagens lidas mais novas enchiam a página 1 da lista, em ordem de chegada,
    // e a reação não lida ficava na página 2, nunca carregada: o sino contava 1 e "Novas" ficava
    // vazia.
    mocks.live.mockReturnValue(true);
    const readMessages = Array.from({ length: 10 }, (_, i) =>
      notice(`m${i}`, true, `2026-11-02T10:${String(10 + i).padStart(2, "0")}:00Z`, "new_message"),
    );
    const reaction = notice("r1", false, "2026-11-02T09:00:00Z");
    vi.mocked(notificationsApi.list).mockImplementation(
      async (_cursor, _limit, _context, unreadFirst) =>
        unreadFirst
          ? { items: [reaction], nextCursor: null }
          : { items: readMessages, nextCursor: "2026-11-02T10:10:00Z" },
    );

    await render();

    expect(page.items).toContainEqual(reaction);
  });

  it("com dez ou mais não lidos, o Histórico continua recebendo os lidos recentes", async () => {
    // Trocar a lista inteira para `unreadFirst=true` deixaria a página 1 só com não lidos: o
    // Histórico ficaria vazio e, sem linhas, o painel nem mostra "Carregar mais".
    mocks.live.mockReturnValue(true);
    const unread = Array.from({ length: 10 }, (_, i) =>
      notice(`u${i}`, false, `2026-11-03T10:${10 + i}:00Z`),
    );
    const read = Array.from({ length: 10 }, (_, i) =>
      notice(`h${i}`, true, `2026-11-02T10:${10 + i}:00Z`),
    );
    serveLists({
      unreadFirst: [{ items: unread, nextCursor: "proxima-de-novas" }],
      recent: [{ items: read, nextCursor: "2026-11-02T10:10:00Z" }],
    });

    await render();

    expect(page.items.filter((item) => !item.read)).toHaveLength(10);
    expect(page.items.filter((item) => item.read)).toHaveLength(10);
  });

  it("une as duas listas: um aviso por id, lido vence, do mais novo ao mais velho", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        {
          items: [
            notice("a", false, "2026-11-02T12:00:00Z"),
            notice("same", false, "2026-11-02T11:00:00Z"),
            notice("c", false, "2026-11-02T09:00:00Z"),
          ],
          nextCursor: null,
        },
      ],
      recent: [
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

  it("lido vence também quando a lista que alimenta o Histórico ainda traz a versão não lida", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [{ items: [notice("same", true, "2026-11-02T11:00:00Z")], nextCursor: null }],
      recent: [{ items: [notice("same", false, "2026-11-02T11:00:00Z")], nextCursor: null }],
    });

    await render();

    expect(page.items.map((item) => [item.id, item.read])).toEqual([["same", true]]);
  });

  it("carregar mais em Novas pede só a lista de não lidos primeiro, pelo cursor dela", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
        { items: [notice("u2", false, "2026-11-01T09:00:00Z")], nextCursor: null },
      ],
      recent: [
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

    expect(mocks.list).toHaveBeenCalledExactlyOnceWith("proxima-de-novas", 10, "SOCIAL", true);
    expect(page.items.map((item) => item.id)).toEqual(["r1", "u1", "u2"]);
    expect(page.hasMoreByTab).toEqual({ novas: false, historico: true });
  });

  it("carregar mais no Histórico pede só a lista que o alimenta, pelo cursor dela", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        { items: [notice("u1", false, "2026-11-02T09:00:00Z")], nextCursor: "proxima-de-novas" },
      ],
      recent: [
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

    expect(mocks.list).toHaveBeenCalledExactlyOnceWith("proxima-do-historico", 10, "SOCIAL");
    expect(page.items.map((item) => item.id)).toEqual(["r1", "u1", "r0"]);
  });

  it("Novas só oferece mais enquanto o último aviso carregado da lista dela está não lido", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        {
          items: [
            notice("u1", false, "2026-11-02T09:00:00Z"),
            notice("r1", true, "2026-11-02T10:00:00Z"),
          ],
          nextCursor: "proxima-de-novas",
        },
      ],
      recent: [{ items: [], nextCursor: null }],
    });
    await render();

    expect(page.hasMoreByTab.novas).toBe(false);
  });

  it("Novas oferece mais quando a lista dela termina num não lido e tem próxima página", async () => {
    mocks.live.mockReturnValue(true);
    serveLists({
      unreadFirst: [
        {
          items: [
            notice("u1", false, "2026-11-02T09:00:00Z"),
            notice("u2", false, "2026-11-01T09:00:00Z"),
          ],
          nextCursor: "proxima-de-novas",
        },
      ],
      recent: [{ items: [], nextCursor: null }],
    });
    await render();

    expect(page.hasMoreByTab.novas).toBe(true);
  });

  it("ler um aviso não faz o não lido seguinte sumir de Novas", async () => {
    // Servidor da lista de não lidos primeiro como o backend (#1215): não lidos antes dos lidos,
    // cada grupo do mais novo ao mais velho, e o cursor guarda a CHAVE do último aviso entregue
    // (grupo, instante e id) no momento da entrega. A página seguinte é o que vem depois dessa
    // chave na ordem de agora, então ler um aviso já entregue não desloca os outros. Duas linhas
    // por página bastam, porque quem decide o tamanho é o servidor. O Histórico vem vazio para a
    // união das duas listas não trazer um aviso pulado por outro caminho.
    mocks.live.mockReturnValue(true);
    const rows = ["A", "B", "C", "D", "E"].map((id, index) =>
      notice(id, false, `2026-11-0${9 - index}T10:00:00Z`),
    );
    const keyOf = (row: Notification) => `${row.read ? 1 : 0}|${row.createdAt}|${row.id}`;
    const comesBefore = (a: string, b: string) => {
      const [groupA, createdA, idA] = a.split("|");
      const [groupB, createdB, idB] = b.split("|");
      if (groupA !== groupB) return groupA < groupB;
      if (createdA !== createdB) return createdA > createdB;
      return idA > idB;
    };
    let lastNovasCursor: string | null = null;
    vi.mocked(notificationsApi.list).mockImplementation(
      async (cursor, _limit, _context, unreadFirst) => {
        if (!unreadFirst) return { items: [], nextCursor: null };
        const ordered = rows
          .map((row) => ({ row, key: keyOf(row) }))
          .sort((x, y) => (comesBefore(x.key, y.key) ? -1 : 1));
        const after = cursor
          ? ordered.filter(({ key }) => comesBefore(cursor.slice(2), key))
          : ordered;
        const delivered = after.slice(0, 2);
        lastNovasCursor =
          after.length > delivered.length ? `s:${delivered[delivered.length - 1].key}` : null;
        return { items: delivered.map(({ row }) => row), nextCursor: lastNovasCursor };
      },
    );
    await render();
    await act(async () => {
      await page.fetchNextPageOf("novas");
    });
    await flush();
    mocks.list.mockClear();

    // A pessoa lê A pelo painel: o servidor e o cache marcam A como lido e as listas são renovadas.
    rows[0] = { ...rows[0], read: true };
    await act(async () => {
      markReadInCache(client, "A");
      await refreshNotifications(client);
    });
    await flush();

    const novasCursors = mocks.list.mock.calls
      .filter((call) => call[3] === true)
      .map((call) => call[0]);
    expect(novasCursors).toEqual([null]);

    for (let guard = 0; lastNovasCursor !== null && guard < 5; guard++) {
      await act(async () => {
        await page.fetchNextPageOf("novas");
      });
      await flush();
    }
    expect(lastNovasCursor).toBeNull();
    expect(page.items.filter((item) => !item.read).map((item) => item.id)).toEqual([
      "B",
      "C",
      "D",
      "E",
    ]);
    expect(page.items.filter((item) => item.id === "A")).toEqual([{ ...rows[0], read: true }]);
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
