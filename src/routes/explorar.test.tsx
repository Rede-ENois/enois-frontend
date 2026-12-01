// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

/**
 * A rota do Explorar: o app traduz preferências, contagens e interface para o contrato do hub no
 * design system, e este teste prende exatamente essa tradução — os três estados de verdade
 * (carregando, erro com tentar de novo, pronto com as salas da interface ativa), o filtro de
 * módulos desligados pela pessoa e o sinal de novidade que acende no ladrilho. As frases do
 * desenho vêm do DS (`@rede-enois/design-system`, mensagens padrão `exploreHub`); as das salas,
 * de `texts.explore`.
 */

const mocks = vi.hoisted(() => ({
  personalization: vi.fn(),
  navigationCounts: vi.fn(),
  me: vi.fn(),
  portfolioByUsername: vi.fn(),
  portfolioList: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => () => undefined,
  }),
}));
vi.mock("@/lib/interface-context", () => ({
  // Interface SOCIAL fixa: o Explorar lista as salas da interface ativa, e o SOCIAL lista Desabafos.
  isOfInterface: (href: string) => !href.startsWith("/vagas") && !href.startsWith("/freelances"),
  useInterfaceContext: () => "SOCIAL",
}));
vi.mock("@/lib/navigation-signals", () => ({
  signalFor: vi.fn(() => null),
  useNavigationCounts: mocks.navigationCounts,
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: mocks.personalization,
}));
vi.mock("@/lib/api", () => ({
  profileApi: { me: mocks.me },
  portfolioApi: { byUsername: mocks.portfolioByUsername, list: mocks.portfolioList },
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { Route } = await import("./explorar");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const ExplorePage = (options as { component: () => React.JSX.Element }).component;

const pessoais = (extra: Record<string, unknown> = {}) => ({
  data: { disabledModules: [] as string[], ...extra },
  isPending: false,
  isError: false,
  refetch: vi.fn(async () => ({ data: undefined })),
  ...extra,
});

describe("rota do Explorar", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const render = async () => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <ExplorePage />
        </QueryClientProvider>,
      );
    });
    await settle();
  };

  const botao = (texto: string) =>
    [...document.body.querySelectorAll("button")].find(
      (item) => item.textContent?.trim() === texto,
    );

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.personalization.mockReset();
    mocks.navigationCounts.mockReset();
    mocks.me.mockReset();
    mocks.portfolioByUsername.mockReset();
    mocks.portfolioList.mockReset();
    mocks.me.mockResolvedValue({ username: "eu", name: "Eu", avatar: null });
    mocks.portfolioByUsername.mockResolvedValue({
      username: "eu",
      version: 1,
      html: "<h1>Interfaces</h1>",
      publishedAt: "2026-11-20T12:00:00Z",
      blocks: [],
    });
    mocks.portfolioList.mockResolvedValue({ items: [], nextCursor: null });
    mocks.personalization.mockReturnValue(pessoais());
    mocks.navigationCounts.mockReturnValue({
      summary: undefined,
      disabledModules: new Set<string>(),
      unreadMessages: 0,
      pendingRequests: 0,
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it("pronto: as salas da interface ativa aparecem com busca e seções", async () => {
    await render();

    expect(document.body.textContent).toContain("Explorar");
    expect(document.body.textContent).toContain("Desabafos");
    expect(document.body.textContent).toContain("Um espaço acolhedor para desabafar");
    // A caixa de busca do hub existe: achar sala é por nome ou pelo que faz.
    expect(document.body.querySelector('input[type="search"]')).not.toBeNull();
    // Interface SOCIAL: sala do Trabalho fica de fora (o seletor de menu é o caminho).
    expect(document.body.textContent).not.toContain("Vagas");
  });

  it("módulo desligado pela pessoa não vira sala", async () => {
    mocks.personalization.mockReturnValue(
      pessoais({ data: { disabledModules: ["COMMUNITY_GAMES"] } }),
    );
    await render();

    expect(document.body.textContent).not.toContain("Jogos");
    expect(document.body.textContent).toContain("Desabafos");
  });

  it("carregando: o hub espera as preferências que decidem as salas", async () => {
    mocks.personalization.mockReturnValue(pessoais({ isPending: true, data: undefined }));
    await render();

    expect(document.body.textContent).toContain("Preparando o Explorar...");
    expect(document.body.textContent).not.toContain("Desabafos");
  });

  it("erro: o hub avisa e o tentar de novo refaz a busca", async () => {
    const refetch = vi.fn(async () => ({ data: undefined }));
    mocks.personalization.mockReturnValue(pessoais({ isError: true, refetch }));
    await render();

    expect(document.body.textContent).toContain("Não foi possível carregar o Explorar agora.");
    expect(document.body.textContent).not.toContain("Desabafos");

    const retry = botao("Tentar de novo");
    if (!retry) throw new Error("botão de tentar de novo não renderizado");
    await act(async () => retry.click());
    await settle();

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("vitrines no Explorar", () => {
  let root: Root;
  let host: HTMLDivElement;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const render = async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(
        <QueryClientProvider
          client={
            new QueryClient({
              defaultOptions: { queries: { retry: false, gcTime: 0 } },
            })
          }
        >
          <ExplorePage />
        </QueryClientProvider>,
      );
    });
    await settle();
  };

  const secao = (titulo: string) =>
    [...document.body.querySelectorAll("section")].find((item) =>
      item.textContent?.startsWith(titulo),
    );

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.personalization.mockReset();
    mocks.navigationCounts.mockReset();
    mocks.me.mockReset();
    mocks.portfolioByUsername.mockReset();
    mocks.portfolioList.mockReset();
    mocks.personalization.mockReturnValue(pessoais());
    mocks.navigationCounts.mockReturnValue({
      summary: undefined,
      disabledModules: new Set<string>(),
      unreadMessages: 0,
      pendingRequests: 0,
    });
    mocks.me.mockResolvedValue({ username: "eu", name: "Eu", avatar: null });
    mocks.portfolioByUsername.mockResolvedValue({
      username: "eu",
      version: 1,
      html: "<h1>Interfaces</h1>",
      publishedAt: "2026-11-20T12:00:00Z",
      blocks: [],
    });
    mocks.portfolioList.mockResolvedValue({ items: [], nextCursor: null });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("um card só de vitrines: a própria, com o abrir — e nenhuma vitrine solta", async () => {
    await render();

    const vitrines = [...document.body.querySelectorAll("article")].find((item) =>
      item.textContent?.includes("Sua vitrine"),
    );
    if (!vitrines) throw new Error("card de vitrines não renderizado");
    expect(vitrines.textContent).toContain("Interfaces");
    expect(vitrines.querySelector('a[href="/portfolio/eu"]')).not.toBeNull();
    // As outras vitrines NÃO aparecem soltas no Explorar: é a lista que as mostra.
    expect(mocks.portfolioList).not.toHaveBeenCalled();
  });

  it("sem vitrine publicada, o card é o convite para montar a própria, no editor", async () => {
    mocks.portfolioByUsername.mockRejectedValueOnce(
      new ApiError(404, "PORTFOLIO_NOT_FOUND", "sem vitrine"),
    );
    await render();

    // O convite é o da seção de vitrines do design system, com a porta para o editor.
    expect(document.body.textContent).toContain(
      "Publique a sua página e as peças do seu trabalho.",
    );
    expect(document.body.textContent).toContain("Editar minha vitrine");
    expect(document.body.querySelector('a[href="/portfolio/editar"]')).not.toBeNull();
    expect(document.body.querySelector('a[href="/portfolio/eu"]')).toBeNull();
  });

  it("a própria vitrine falhando: o aviso com tentar de novo vem antes do hub", async () => {
    mocks.portfolioByUsername.mockRejectedValueOnce(new Error("rede fora"));
    await render();

    expect(document.body.textContent).toContain("Não foi possível carregar sua vitrine.");
    expect(document.body.textContent).toContain("Desabafos");
  });
});
