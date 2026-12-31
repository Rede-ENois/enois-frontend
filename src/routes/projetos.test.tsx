// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { CommunityProjectView } from "@/types/application/projects/community-project-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  catalog: vi.fn(),
  bySlug: vi.fn(),
  remove: vi.fn(),
  authenticated: true,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children?: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ username: "ana", projectSlug: "meu-app" }),
    useLoaderData: () => undefined,
    useNavigate: () => mocks.navigate,
  }),
  useNavigate: () => mocks.navigate,
  useRouter: () => ({ invalidate: vi.fn() }),
}));
vi.mock("@/lib/api", () => ({
  communityProjectsApi: {
    catalog: mocks.catalog,
    bySlug: mocks.bySlug,
    remove: mocks.remove,
    mine: vi.fn(),
  },
  projectsApi: { mine: vi.fn() },
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => mocks.authenticated }));
vi.mock("@/lib/use-lite-mode", () => ({ useLiteMode: () => false }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: mocks.toast }) };
});
vi.mock("@/components/projects/project-form-dialog", () => ({
  ProjectFormDialog: ({
    open,
    project,
    onSaved,
  }: {
    open: boolean;
    project?: CommunityProjectView | null;
    onSaved?: (project: CommunityProjectView) => void;
  }) =>
    open ? (
      <div data-testid="project-form" data-project={project?.id}>
        <button
          type="button"
          onClick={() => project && onSaved?.({ ...project, slug: "novo-slug" })}
        >
          salvar-projeto
        </button>
      </div>
    ) : null,
}));

const { Route: CatalogRoute } = await import("./projetos.index");
const { Route: DetailRoute } = await import("./projetos.$username.$projectSlug");
const Catalog = (CatalogRoute as unknown as { options: { component: () => React.JSX.Element } })
  .options.component;
const Detail = (DetailRoute as unknown as { options: { component: () => React.JSX.Element } })
  .options.component;

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const projeto = (extra: Partial<CommunityProjectView> = {}): CommunityProjectView => ({
  id: "p1",
  userId: "u1",
  username: "ana",
  slug: "meu-app",
  title: "Meu app",
  description: "Descrição do projeto",
  shortDescription: "Resumo do app",
  cover: null,
  url: "https://app.test",
  repoUrl: null,
  tags: "web, js",
  category: "WEB",
  status: "PUBLISHED",
  reviewNote: null,
  submittedAt: "2026-12-01T12:00:00Z",
  publishedAt: "2026-12-01T12:05:00Z",
  owned: false,
  ...extra,
});

let host: HTMLDivElement;
let root: Root;
let client: QueryClient;

const settle = () => act(async () => new Promise<void>((done) => setTimeout(done, 0)));

async function render(Component: () => React.JSX.Element) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <Component />
      </QueryClientProvider>,
    );
  });
  await settle();
}

const botao = (texto: string) =>
  [...document.body.querySelectorAll("button")].find((node) => node.textContent?.trim() === texto);

const clicar = async (texto: string) => {
  const button = botao(texto);
  expect(button, `botão "${texto}"`).toBeDefined();
  await act(async () => {
    button!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle();
};

beforeAll(() => {
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.authenticated = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("rotas de projetos da comunidade", () => {
  it("catálogo logado mostra o caminho para o painel", async () => {
    mocks.catalog.mockResolvedValue({ items: [], nextCursor: null });
    await render(Catalog);

    const links = [...host.querySelectorAll("a")];
    expect(
      links
        .find((link) => link.textContent?.includes(texts.projects.panel.title))
        ?.getAttribute("href"),
    ).toBe("/projetos/painel");
    expect(botao(texts.projects.submit)).toBeDefined();
  });

  it("dono edita e exclui o próprio projeto pelo detalhe", async () => {
    mocks.bySlug.mockResolvedValue(projeto({ owned: true }));
    mocks.remove.mockResolvedValue({ id: "p1" });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await render(Detail);

    expect(host.textContent).toContain("Você é o dono deste projeto");
    expect(
      [...host.querySelectorAll("a")].some(
        (link) =>
          link.getAttribute("href") === "/projetos/painel" &&
          link.textContent?.includes(texts.projects.panel.title),
      ),
    ).toBe(true);

    await clicar("Editar projeto");
    expect(host.querySelector('[data-testid="project-form"][data-project="p1"]')).not.toBeNull();
    await clicar("salvar-projeto");
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/projetos/$username/$projectSlug",
      params: { username: "ana", projectSlug: "novo-slug" },
      replace: true,
    });

    await clicar("Excluir projeto");
    expect(document.body.textContent).toContain("Meu app");
    await clicar("Excluir");
    expect(mocks.remove).toHaveBeenCalledWith("p1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects"] });
    expect(mocks.toast).toHaveBeenCalledWith(texts.projects.panel.removed, "success");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/projetos", replace: true });
  });

  it("visita não vê ações do dono nem link do painel no detalhe", async () => {
    mocks.bySlug.mockResolvedValue(projeto({ owned: false }));
    await render(Detail);

    expect(host.textContent).not.toContain("Você é o dono deste projeto");
    expect(botao("Editar projeto")).toBeUndefined();
    expect(botao("Excluir projeto")).toBeUndefined();
    expect(host.querySelector('a[href="/projetos/painel"]')).toBeNull();
  });

  it("falha ao excluir avisa e mantém a página", async () => {
    mocks.bySlug.mockResolvedValue(projeto({ owned: true }));
    mocks.remove.mockRejectedValue(new Error("falhou"));
    await render(Detail);

    await clicar("Excluir projeto");
    await clicar("Excluir");
    expect(mocks.toast).toHaveBeenCalledWith(texts.projects.panel.removeError, "error");
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
