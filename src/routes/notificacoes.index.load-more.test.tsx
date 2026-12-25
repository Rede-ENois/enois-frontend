// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Notification } from "@/types/application/notification/notification";
import type { NotificationListFilters } from "@/types/application/notification/notification-list-filters";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Página de avisos com o painel real do design system: "Carregar mais" responde pela aba aberta.
 * Cenário da #1147: 12 avisos não lidos mais velhos que 40 lidos, páginas de 10. Cada clique pede
 * só a lista que alimenta a aba aberta, e em "Novas" o botão some quando não sobra não lido.
 */

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  requests: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/interface-context", () => ({ useInterfaceContext: () => "SOCIAL" }));
vi.mock("@/lib/use-personalization", () => ({ useDisabledModules: () => [] }));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/lib/message-stream", () => ({ useInboxPollInterval: () => false }));
const notificacoesApiFalsa = {
  notificationsApi: { list: mocks.list, markAsRead: vi.fn(), markAllAsRead: vi.fn() },
  networkApi: { accept: vi.fn(), remove: vi.fn() },
};
// A casca importa cada módulo de API direto (`@/lib/api/<mod>`) para não puxar o barrel
// inteiro no bundle inicial; o mock do barrel continua para os módulos que ainda o usam.
vi.mock("@/lib/api", () => notificacoesApiFalsa);
vi.mock("@/lib/api/notifications", () => ({
  notificationsApi: notificacoesApiFalsa.notificationsApi,
}));
vi.mock("@/lib/api/network", () => ({ networkApi: notificacoesApiFalsa.networkApi }));
vi.mock("@/lib/query-options/network", () => ({
  networkQueries: {
    all: ["network"],
    requests: () => ({ queryKey: ["network", "requests"], queryFn: mocks.requests }),
  },
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@rede-enois/design-system/ui", async (original) => ({
  ...(await original<typeof import("@rede-enois/design-system/ui")>()),
  useToast: () => ({ toast: vi.fn() }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { Route } = await import("./notificacoes.index");
const NotificationsPage = (Route as unknown as { options: { component: () => React.JSX.Element } })
  .options.component;

const PAGE_SIZE = 10;
const BASE = Date.parse("2026-11-20T12:00:00Z");

function notice(id: string, read: boolean, minutesAgo: number): Notification {
  return {
    id,
    kind: "reaction",
    actorId: null,
    actorName: null,
    actorUsername: null,
    actorAvatar: null,
    title: `Aviso ${id}`,
    body: "",
    createdAt: new Date(BASE - minutesAgo * 60_000).toISOString(),
    read,
    href: "/",
    ctaLabel: "Ver",
  };
}

// Os não lidos são mais velhos que todos os lidos: na ordem de chegada eles só aparecem no fim.
const read = Array.from({ length: 40 }, (_, i) => notice(`r${i + 1}`, true, i));
const unread = Array.from({ length: 12 }, (_, i) => notice(`u${i + 1}`, false, 100 + i));

/** Servidor falso: só os não lidos ou só os lidos, cursor = índice da próxima página. */
function serve() {
  const calls = { novas: 0, historico: 0 };
  mocks.list.mockImplementation(
    async (
      cursor: string | null,
      _size: number,
      _ctx: string,
      filters?: NotificationListFilters,
    ) => {
      const onlyUnread = filters?.read === false;
      const all = onlyUnread ? unread : read;
      if (onlyUnread) calls.novas++;
      else calls.historico++;
      const start = cursor === null ? 0 : Number(cursor) * PAGE_SIZE;
      const page = start / PAGE_SIZE;
      const items = all.slice(start, start + PAGE_SIZE);
      return { items, nextCursor: start + PAGE_SIZE < all.length ? String(page + 1) : null };
    },
  );
  return calls;
}

describe("/notificacoes — carregar mais por aba", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;
  let calls: { novas: number; historico: number };

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const shown = (prefix: "u" | "r") =>
    new Set(
      [...host.querySelectorAll("*")]
        .filter((element) => element.children.length === 0)
        .map((element) => element.textContent?.trim() ?? "")
        .filter((text) => new RegExp(`^Aviso ${prefix}\\d+$`).test(text)),
    ).size;

  const button = (label: RegExp) =>
    [...host.querySelectorAll("button, [role='tab']")].find((element) =>
      label.test(element.textContent?.trim() ?? ""),
    ) as HTMLElement | undefined;

  const loadMore = () => button(/^Carregar mais$/);

  beforeEach(async () => {
    calls = serve();
    mocks.requests.mockReset().mockResolvedValue({ items: [] });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <NotificationsPage />
        </QueryClientProvider>,
      ),
    );
    await settle();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    mocks.list.mockReset();
  });

  it("em Novas, um clique traz os não lidos que faltavam e o botão some sem pedir o Histórico", async () => {
    expect(shown("u")).toBe(10);
    expect(loadMore()).toBeDefined();

    await act(async () => loadMore()?.click());
    await settle();

    expect(shown("u")).toBe(12);
    expect(loadMore()).toBeUndefined();
    expect(calls).toEqual({ novas: 2, historico: 1 });
  });

  it("no Histórico, um clique traz mais lidos, o botão continua e só a lista do Histórico é pedida", async () => {
    await act(async () => button(/^Histórico/)?.click());
    await settle();
    expect(shown("r")).toBe(10);
    expect(loadMore()).toBeDefined();

    await act(async () => loadMore()?.click());
    await settle();

    expect(shown("r")).toBe(20);
    expect(loadMore()).toBeDefined();
    expect(calls).toEqual({ novas: 1, historico: 2 });
  });
});
