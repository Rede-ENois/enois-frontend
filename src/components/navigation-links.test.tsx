// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { Profile } from "@/types/application/profile/profile";
import type { InterfaceContext } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  context: "SOCIAL" as InterfaceContext,
  pathname: "/feed",
  mine: [] as Array<{ id: string; name: string; avatar: string | null; color: string | null }>,
  favorites: [] as Array<{ id: string; name: string; avatar: string | null; color: string | null }>,
  corporate: { exists: true, status: "ACTIVE", username: "pro", name: "Pro" },
  moderator: { moderator: false, admin: false },
  navigate: vi.fn(),
  writeStoredContext: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: mocks.pathname } }),
}));

const apis = vi.hoisted(() => ({
  corporateApi: { me: () => Promise.resolve(mocks.corporate) },
  communitiesApi: {
    mine: () => Promise.resolve({ items: mocks.mine }),
    favorites: () => Promise.resolve({ items: mocks.favorites }),
  },
  moderationApi: { me: () => Promise.resolve(mocks.moderator) },
}));

vi.mock("@/lib/api", () => apis);
vi.mock("@/lib/api/corporate", () => ({ corporateApi: apis.corporateApi }));
vi.mock("@/lib/api/communities", () => ({ communitiesApi: apis.communitiesApi }));

vi.mock("@/lib/interface-context", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/interface-context")>()),
  useInterfaceContext: () => mocks.context,
  writeStoredContext: mocks.writeStoredContext,
  destinationAfterSwitch: () => "/feed",
}));

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  hasSessionFlag: () => true,
}));

vi.mock("@/lib/use-personalization", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/use-personalization")>()),
  useDisabledModules: () => new Set<string>(),
}));

vi.mock("@/lib/navigation-signals", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/navigation-signals")>()),
  useNavigationCounts: () => ({}),
}));

// The DS pieces the menu uses are probes: under test is the order and completeness of the rows the
// app draws.
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  ContextSwitcher: ({
    value,
    onChange,
  }: {
    value: InterfaceContext;
    onChange: (next: InterfaceContext) => void;
  }) => (
    <button
      type="button"
      data-switcher={value}
      onClick={() => onChange(value === "SOCIAL" ? "PROFESSIONAL" : "SOCIAL")}
    >
      trocar
    </button>
  ),
  UserAvatar: () => <span data-avatar />,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/ui")>()),
  AppLink: ({
    href,
    onClick,
    children,
    ...props
  }: {
    href: string;
    onClick?: () => void;
    children?: React.ReactNode;
  }) => (
    <a href={href} onClick={onClick} {...props}>
      {children}
    </a>
  ),
  CommunityMark: ({ name }: { name: string }) => <span data-mark={name} />,
  Signal: () => <span data-signal />,
}));

const { NavigationLinks } = await import("./navigation-links");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("menu principal", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.context = "SOCIAL";
    mocks.pathname = "/feed";
    mocks.mine = [];
    mocks.favorites = [];
    mocks.corporate = { exists: true, status: "ACTIVE", username: "pro", name: "Pro" };
    mocks.moderator = { moderator: false, admin: false };
    mocks.navigate.mockReset();
    mocks.writeStoredContext.mockReset();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const montar = async (props: Parameters<typeof NavigationLinks>[0] = {}) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    act(() => {
      root.render(
        <QueryClientProvider client={client}>
          <NavigationLinks {...props} />
        </QueryClientProvider>,
      );
    });
    await flush();
  };

  it("mostra o seletor de interface no topo e todas as entradas da interface, sem esconder nenhuma", async () => {
    await montar();

    const nav = host.querySelector("nav")!;
    expect(nav.querySelector("[data-switcher]")).not.toBeNull();
    expect([...nav.querySelectorAll("a")].map((link) => link.textContent)).toEqual([
      "Início",
      "Mensagens",
      "Rede",
      "Salvos",
      "Explorar",
      "Comunidades",
      "Grupos",
      "Eventos",
      "Blogs",
      "Figurinhas",
      "Par de estudo",
      "Carteira",
      "Conta e segurança",
      "Ajuda e suporte",
    ]);
  });

  it("no perfil profissional mostra as salas de trabalho, não as de convivência", async () => {
    mocks.context = "PROFESSIONAL";
    await montar();

    expect([...host.querySelectorAll("nav a")].map((link) => link.textContent)).toEqual([
      "Início",
      "Mensagens",
      "Explorar",
      "Vagas",
      "Freelances",
      "Contratar serviços",
      "Empresas",
      "Mentoria",
      "Perfil profissional",
      "Carteira",
      "Conta e segurança",
      "Ajuda e suporte",
    ]);
  });

  it("o bloco Conta fecha o menu com perfil próprio, carteira, conta e ajuda", async () => {
    await montar();

    const nav = host.querySelector("nav")!;
    const text = nav.textContent ?? "";
    const order = [
      texts.navigation.sections.community,
      texts.navigation.sections.work,
      texts.navigation.items.explore,
      texts.navigation.sections.account,
      texts.navigation.account.wallet,
      texts.navigation.account.account,
      texts.navigation.account.support,
    ].filter((part) => text.includes(part));
    expect(order).toContain(texts.navigation.sections.account);
    expect(text.lastIndexOf(texts.navigation.sections.account)).toBeGreaterThan(
      text.lastIndexOf(texts.navigation.items.explore),
    );
    expect(nav.querySelector('a[href="/carteira"]')).not.toBeNull();
    expect(nav.querySelector('a[href="/configuracoes/conta"]')).not.toBeNull();
    expect(nav.querySelector('a[href="/suporte"]')).not.toBeNull();
    expect(nav.querySelector('a[href="/moderador"]')).toBeNull();
  });

  it("mostra o painel de moderador só para quem modera", async () => {
    mocks.moderator = { moderator: true, admin: false };
    await montar();

    expect(host.querySelector('a[href="/moderador"]')).not.toBeNull();
  });

  it("lista as comunidades favoritas e as suas no fim, depois de Explorar e antes da Conta", async () => {
    mocks.favorites = [{ id: "c1", name: "Favorita", avatar: null, color: null }];
    mocks.mine = [
      { id: "c2", name: "Minha", avatar: null, color: null },
      { id: "c3", name: "Outra", avatar: null, color: null },
    ];
    await montar();

    const nav = host.querySelector("nav")!;
    const text = nav.textContent ?? "";
    expect(text.indexOf(texts.navigation.favoriteCommunities)).toBeGreaterThan(
      text.indexOf(texts.navigation.items.explore),
    );
    expect(text.indexOf(texts.navigation.myCommunities)).toBeGreaterThan(
      text.indexOf(texts.navigation.favoriteCommunities),
    );
    expect(text.indexOf(texts.navigation.sections.account)).toBeGreaterThan(
      text.indexOf(texts.navigation.myCommunities),
    );
    expect(nav.querySelector('a[href="/comunidades/c1"]')).not.toBeNull();
    expect(nav.querySelector('a[href="/comunidades/c2"]')).not.toBeNull();
    expect(nav.querySelector('a[href="/comunidades/c3"]')).not.toBeNull();
  });

  it("sem comunidades não desenha cabeçalhos de lista vazios", async () => {
    await montar();

    expect(host.textContent).not.toContain(texts.navigation.favoriteCommunities);
    expect(host.textContent).not.toContain(texts.navigation.myCommunities);
  });

  it("no menu colapsado mantém as entradas e dicas, só com os rótulos escondidos pelo design system", async () => {
    await montar({ collapsed: true });

    const nav = host.querySelector("nav")!;
    expect(nav.getAttribute("data-collapsed")).toBe("true");
    expect(nav.querySelector('a[href="/feed"]')?.getAttribute("title")).toBe("Início");
    expect(nav.querySelectorAll("a").length).toBeGreaterThan(0);
  });

  it("trocar de interface guarda a escolha e segue para a página destino", async () => {
    await montar();

    act(() => host.querySelector<HTMLButtonElement>("[data-switcher]")?.click());

    expect(mocks.writeStoredContext).toHaveBeenCalledWith("PROFESSIONAL");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/feed" });
  });

  it("marca a rota atual com aria-current", async () => {
    mocks.pathname = "/mensagens/abc";
    await montar();

    expect(host.querySelector('a[href="/mensagens"]')?.getAttribute("aria-current")).toBe("page");
    expect(host.querySelector('a[href="/feed"]')?.getAttribute("aria-current")).toBeNull();
  });
});
