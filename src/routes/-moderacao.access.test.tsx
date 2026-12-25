// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Moderação · recursos" (/moderacao): a fila de recursos e as ações administrativas só aparecem
 * para administradores. Quem é do time de moderação sem ser admin vê o aviso e o caminho do
 * painel; um usuário comum não vê seções que a API vai recusar.
 */

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  pendingAppeals: vi.fn(),
  approve: vi.fn(),
  deny: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useMatchRoute: () => () => false,
  Outlet: () => null,
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/api", () => ({
  moderationApi: { me: () => mocks.me(), blockedIps: vi.fn(async () => []) },
  sanctionsApi: {
    pendingAppeals: () => mocks.pendingAppeals(),
    approveAppeal: (id: string) => mocks.approve(id),
    denyAppeal: (id: string) => mocks.deny(id),
  },
  walletApi: {
    disputasPendentes: vi.fn(async () => {
      throw new Error("403");
    }),
  },
  gamesApi: {},
}));
vi.mock("@/components/moderation/disputes-section", () => ({
  DisputesSection: () => <div data-testid="disputes" />,
}));
vi.mock("@/components/moderation/suspicious-posts-section", () => ({
  SuspiciousPostsSection: () => <div data-testid="suspicious-posts" />,
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@rede-enois/design-system/domain", () => ({ GamePlayer: () => null }));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});

const { Route } = await import("./moderacao");
const Moderacao = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
let client: QueryClient;

const render = async () => {
  host = document.createElement("div");
  document.body.appendChild(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root = createRoot(host);
    root.render(
      <QueryClientProvider client={client}>
        <Moderacao />
      </QueryClientProvider>,
    );
  });
  for (let turn = 0; turn < 50; turn += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    if (host.querySelector("h1")) break;
  }
};

beforeEach(() => {
  mocks.me.mockReset();
  mocks.pendingAppeals.mockReset();
  mocks.pendingAppeals.mockResolvedValue([]);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("/moderacao — acesso por papel", () => {
  it("admin vê a fila de recursos e as seções administrativas", async () => {
    mocks.me.mockResolvedValue({ reputation: 10, moderator: true, admin: true });
    await render();
    expect(host.querySelector("h1")?.textContent).toBe("Moderação · recursos");
    expect(host.querySelector('[data-testid="disputes"]')).not.toBeNull();
    expect(mocks.pendingAppeals).toHaveBeenCalledTimes(1);
  });

  it("moderador sem admin vê o aviso e o caminho do painel, sem chamar a fila", async () => {
    mocks.me.mockResolvedValue({ reputation: 10, moderator: true, admin: false });
    await render();
    expect(host.querySelector("h1")?.textContent).toBe("Recursos de penalidade");
    expect(host.querySelector('a[href="/moderador"]')?.textContent).toBe(
      "Abrir o painel de moderador",
    );
    expect(host.querySelector('[data-testid="disputes"]')).toBeNull();
    expect(mocks.pendingAppeals).not.toHaveBeenCalled();
  });

  it("usuário comum vê o aviso e o caminho do painel", async () => {
    mocks.me.mockResolvedValue({ reputation: 10, moderator: false, admin: false });
    await render();
    expect(host.textContent).toContain("Abrir o painel de moderador");
    expect(mocks.pendingAppeals).not.toHaveBeenCalled();
  });
});
