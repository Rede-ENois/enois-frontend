// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";
import { SESSION_FLAG_KEY } from "@/lib/session-key";

/**
 * A lista de vitrines: a própria em destaque com o editor, as outras publicadas, a busca (que mora
 * no endereço) e o "carregar mais" pelo cursor do servidor. O que o teste prende é o que a pessoa vê: quem
 * aparece, o que abre, e o que a busca filtra.
 */

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  byUsername: vi.fn(),
  list: vi.fn(),
  navigate: vi.fn(),
  search: { q: undefined as string | undefined },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: () => mocks.search,
    useNavigate: () => mocks.navigate,
  }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/api", () => ({
  profileApi: { me: mocks.me },
  portfolioApi: { byUsername: mocks.byUsername, list: mocks.list },
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const { Route } = await import("./vitrines");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const VitrinesPage = (options as { component: () => React.JSX.Element }).component;

const showcase = (username: string, name: string, title: string | null) => ({
  username,
  name,
  avatarUrl: null,
  version: 1,
  publishedAt: "2026-11-21T12:00:00Z",
  title,
});

describe("lista de vitrines", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const render = async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <VitrinesPage />
        </QueryClientProvider>,
      );
    });
    await settle();
  };

  const type = async (value: string) => {
    const input = document.body.querySelector("input");
    if (!input) throw new Error("campo de busca não renderizado");
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    await act(async () => {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settle();
  };

  const button = (label: string) =>
    [...document.body.querySelectorAll("button")].find(
      (item) => item.textContent?.trim() === label,
    );

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.clear();
    localStorage.setItem(SESSION_FLAG_KEY, "1");
    mocks.me.mockReset();
    mocks.byUsername.mockReset();
    mocks.list.mockReset();
    mocks.navigate.mockReset();
    mocks.search = { q: undefined };
    mocks.me.mockResolvedValue({ id: "u1", username: "eu", name: "Eu", avatar: null });
    mocks.byUsername.mockResolvedValue({
      username: "eu",
      version: 2,
      html: "<h1>Interfaces</h1><p>Design de produto</p>",
      publishedAt: "2026-11-22T12:00:00Z",
      blocks: [],
    });
    mocks.list.mockResolvedValue({
      items: [
        showcase("eu", "Eu", "Interfaces"),
        showcase("bia", "Bia", "Ilustração e cerâmica"),
        showcase("caio", "Caio", "Backend em Kotlin"),
      ],
      nextCursor: null,
    });
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("a própria em destaque abre com o editor e as publicadas aparecem uma vez cada", async () => {
    mocks.list.mockResolvedValue({
      items: [
        showcase("bia", "Bia", "Ilustração e cerâmica"),
        showcase("caio", "Caio", "Backend em Kotlin"),
      ],
      nextCursor: null,
    });
    await render();

    expect(document.body.textContent).toContain("Sua vitrine");
    expect(document.body.textContent).toContain("Ilustração e cerâmica");
    expect(document.body.textContent).toContain("Backend em Kotlin");
    // A própria aparece em destaque (cabeçalho e cópia do celular) e não se repete na lista.
    expect(document.body.querySelectorAll('a[href="/portfolio/eu"]')).toHaveLength(2);
    expect(document.body.textContent).toContain("Editar minha vitrine");
  });

  it("sem publicação, o card convida para montar a própria vitrine, no editor", async () => {
    // A leitura da própria é a primeira chamada de /portfolio: só ela responde sem vitrine.
    mocks.byUsername.mockRejectedValueOnce(new ApiError(404, "PORTFOLIO_NOT_FOUND", "sem vitrine"));
    mocks.list.mockResolvedValue({
      items: [showcase("bia", "Bia", "Ilustração e cerâmica")],
      nextCursor: null,
    });
    await render();

    expect(document.body.textContent).toContain(
      "Publique a sua página e as peças do seu trabalho.",
    );
    expect(document.body.querySelector('a[href="/portfolio/editar"]')).not.toBeNull();
    expect(document.body.textContent).toContain("Editar minha vitrine");
    expect(document.body.textContent).toContain("Ilustração e cerâmica");
  });

  it("a busca e o card da própria vitrine ficam fora do cabeçalho, visíveis no celular", async () => {
    await render();

    const header = document.body.querySelector("header");
    const search = document.body.querySelector("input");
    if (!header || !search) throw new Error("cabeçalho ou busca não renderizados");

    // A busca não mora dentro do conteúdo extra que o `destaque` esconde abaixo de `md`.
    expect(header.contains(search)).toBe(false);

    // O card da própria tem duas cópias: a do cabeçalho (escondida no celular) e a da lista.
    const own = [...document.body.querySelectorAll('a[href="/portfolio/eu"]')];
    expect(own).toHaveLength(2);

    const orphan = own.find((link) => !header.contains(link));
    expect(orphan).not.toBeUndefined();
    expect(orphan?.closest(".md\\:hidden")).not.toBeNull();
  });

  it("a busca vai para o endereço e filtra por título, sem acento", async () => {
    await render();
    await type("ceramica");

    expect(mocks.navigate).toHaveBeenCalledWith({ search: { q: "ceramica" }, replace: true });
  });

  it("com o termo no endereço, só as vitrines que batem aparecem — inclusive a própria", async () => {
    mocks.search = { q: "kotlin" };
    await render();

    expect(document.body.textContent).toContain("Backend em Kotlin");
    expect(document.body.textContent).not.toContain("Ilustração e cerâmica");
    // "Interfaces" não bate com "kotlin": a própria sai de cena — a busca não pode dizer
    // "nenhuma encontrada" com o cartão dela na tela.
    expect(document.body.textContent).not.toContain("Sua vitrine");
  });

  it("termo que bate com a própria vitrine mantém o cartão dela", async () => {
    mocks.search = { q: "interfaces" };
    await render();

    expect(document.body.textContent).toContain("Sua vitrine");
    expect(document.body.textContent).not.toContain("Nenhuma vitrine carregada bate");
  });

  it("visitante abre o diretório, busca, e não vê nada da própria vitrine", async () => {
    localStorage.removeItem(SESSION_FLAG_KEY);
    mocks.search = { q: "kotlin" };
    await render();

    expect(document.body.textContent).toContain("Backend em Kotlin");
    expect(document.body.textContent).not.toContain("Sua vitrine");
    expect(document.body.textContent).not.toContain("Editar minha vitrine");
    expect(document.body.textContent).toContain("Crie a sua vitrine");
    // Sem sessão, a leitura da própria nem é tentada: nada de 401 em série no /api/me.
    expect(mocks.me).not.toHaveBeenCalled();
  });

  it("catálogo vazio sem termo diz que ainda não há vitrines, não silencia", async () => {
    localStorage.removeItem(SESSION_FLAG_KEY);
    mocks.list.mockResolvedValue({ items: [], nextCursor: null });
    await render();

    expect(document.body.textContent).toContain("Ainda não há vitrines publicadas.");
  });

  it("termo sem resultado, com vitrines carregadas, explica que a busca é entre as carregadas", async () => {
    mocks.search = { q: "fotografia" };
    await render();

    expect(document.body.textContent).toContain("Nenhuma vitrine carregada bate com essa busca.");
  });

  it("o carregar mais busca a página seguinte pelo cursor", async () => {
    mocks.list
      .mockResolvedValueOnce({ items: [showcase("bia", "Bia", "Cerâmica")], nextCursor: "abc" })
      .mockResolvedValueOnce({ items: [showcase("caio", "Caio", "Kotlin")], nextCursor: null });
    await render();

    const more = button("Carregar mais vitrines");
    if (!more) throw new Error("botão de carregar mais não renderizado");
    await act(async () => more.click());
    await settle();

    expect(mocks.list).toHaveBeenLastCalledWith("abc", 12);
    expect(document.body.textContent).toContain("Kotlin");
  });

  it("só as outras falhando: a própria continua e o aviso diz o que falhou", async () => {
    mocks.list.mockRejectedValueOnce(new Error("rede fora"));
    await render();

    expect(document.body.textContent).toContain("Sua vitrine");
    expect(document.body.textContent).toContain("Não foi possível carregar as outras vitrines.");
  });
});
