// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O cabeçalho da lista fica DENTRO do contêiner (#1324): quando a janela é estreita, a linha do
 * título e os botões encolhem/quebram em vez de estourar a borda da lista — era o "Novo grupo"
 * saindo do contêiner na captura do relato.
 */

const mocks = vi.hoisted(() => ({
  listConversations: vi.fn(),
  archivedConversations: vi.fn(),
  getConversation: vi.fn(),
  createConversation: vi.fn(),
  unreadCount: vi.fn(),
  networkList: vi.fn(),
  authMe: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: () => ({ conversation: undefined }),
  }),
  useSearch: () => ({ conversation: undefined }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/interface-context", () => ({
  useInterfaceContext: () => "SOCIAL",
  writeStoredContext: () => undefined,
}));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/lib/message-stream", () => ({ useInboxPollInterval: () => false }));
vi.mock("@/lib/lite-mode", () => ({ litePageSize: (size: number) => size }));
vi.mock("@/lib/e2e/key-manager", () => ({ isE2eReady: () => Promise.resolve(true) }));
vi.mock("@/lib/current-user", () => ({ useCurrentUser: () => ({ id: "me" }) }));
vi.mock("@/stores/app-shell.store", () => ({
  useAppShellStore: (selector: (state: { setConversationOpen: () => void }) => unknown) =>
    selector({ setConversationOpen: () => undefined }),
}));
vi.mock("@/lib/api", () => ({
  authApi: { me: mocks.authMe },
  messagesApi: {
    listConversations: mocks.listConversations,
    archivedConversations: mocks.archivedConversations,
    getConversation: mocks.getConversation,
    createConversation: mocks.createConversation,
    unreadCount: mocks.unreadCount,
    unhideConversations: vi.fn(),
    hideConversations: vi.fn(),
  },
  networkApi: { list: mocks.networkList },
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/events/saci-spot", () => ({ SaciSpot: () => null }));
vi.mock("@/components/messages/conversation-item", () => ({
  ConversationItem: ({ conversation }: { conversation: { id: string } }) => (
    <li data-testid={`conversa-${conversation.id}`} />
  ),
}));
vi.mock("@/components/messages/conversation-thread", () => ({
  ConversationThread: () => <div data-testid="thread" />,
}));
vi.mock("@/components/messages/e2e-setup-banner", () => ({
  E2eSetupBanner: () => <div data-testid="e2e" />,
}));
// O seletor de grupo é uma view do DS; o teste dirige a view real. Como o módulo também exporta
// `UserAvatar`, o mock devolve os dois.
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  ConversationListSkeletons: () => <div data-testid="skeleton" />,
  UserAvatar: () => <span />,
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  Button: ({ children, ...props }: React.ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
  ConfirmDialog: () => null,
  Input: (props: React.ComponentProps<"input">) => <input {...props} />,
  Pill: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  PillRow: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PullIndicator: () => <div data-testid="puxando" />,
  useToast: () => vi.fn(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { Route } = await import("./mensagens");
const Mensagens = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

/** A linha do título: o `div` que junta o "Mensagens" e o grupo de botões do cabeçalho. */
const linhaDoTitulo = (host: HTMLElement): HTMLElement | null => {
  const titulo = Array.from(host.querySelectorAll("h1")).find((h) => h.textContent === "Mensagens");
  return titulo?.parentElement ?? null;
};
const classes = (el: Element | null) => (el?.getAttribute("class") ?? "").split(/\s+/);

describe("/mensagens — o cabeçalho cabe no contêiner da lista (#1324)", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  beforeEach(async () => {
    mocks.listConversations.mockReset().mockResolvedValue({ items: [], nextCursor: null });
    mocks.archivedConversations.mockReset().mockResolvedValue({ items: [], nextCursor: null });
    mocks.getConversation.mockReset().mockResolvedValue(null);
    mocks.unreadCount.mockReset().mockResolvedValue({ count: 0 });
    mocks.authMe.mockReset().mockResolvedValue({ hasPassword: true, id: "me" });
    mocks.networkList.mockReset().mockResolvedValue({ items: [], nextCursor: null });

    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Mensagens />
        </QueryClientProvider>,
      ),
    );
    await settle();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
  });

  it("a linha do título pode encolher dentro do contêiner e os botões descem quando não cabem", () => {
    const linha = linhaDoTitulo(host);
    expect(linha).not.toBeNull();
    expect(classes(linha)).toEqual(expect.arrayContaining(["flex", "min-w-0", "flex-wrap"]));
  });

  it("o título trunca em vez de empurrar os botões para fora", () => {
    const titulo = Array.from(host.querySelectorAll("h1")).find(
      (h) => h.textContent === "Mensagens",
    );
    expect(classes(titulo ?? null)).toEqual(expect.arrayContaining(["min-w-0", "truncate"]));
  });

  it('"Novo grupo" continua na tela, dentro do grupo de botões do mesmo cabeçalho', () => {
    const grupo = host.querySelector("[data-new-group]");
    expect(grupo, "o botão de novo grupo deveria estar na tela").not.toBeNull();
    const linha = linhaDoTitulo(host);
    expect(linha?.contains(grupo ?? null)).toBe(true);
    expect(classes(grupo?.parentElement ?? null)).toEqual(
      expect.arrayContaining(["flex", "min-w-0", "flex-wrap"]),
    );
  });
});
