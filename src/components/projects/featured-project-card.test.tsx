// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { CommunityProjectView } from "@/types/application/projects/community-project-view";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FeaturedProjectCard } from "./featured-project-card";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({ featured: vi.fn() }));

vi.mock("@/lib/api", () => ({ communityProjectsApi: { featured: mocks.featured } }));

const projeto = (extra: Partial<CommunityProjectView> = {}): CommunityProjectView => ({
  id: "p1",
  userId: "u1",
  username: "ana",
  slug: "meu-app",
  title: "Meu app",
  description: "Descrição longa do projeto",
  shortDescription: null,
  cover: "https://cdn.test/capa.png",
  url: "https://app.test",
  repoUrl: null,
  tags: null,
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

async function render(enabled = true) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <FeaturedProjectCard enabled={enabled} />
      </QueryClientProvider>,
    );
  });
  await settle();
}

beforeEach(() => {
  vi.clearAllMocks();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("FeaturedProjectCard", () => {
  it("monta o cartão com dados do projeto e links para o detalhe e o catálogo", async () => {
    mocks.featured.mockResolvedValue(projeto());
    await render();

    expect(document.body.textContent).toContain("Projeto em destaque");
    expect(document.body.textContent).toContain("Meu app");
    expect(document.body.textContent).toContain("Descrição longa do projeto");
    expect(document.body.textContent).toContain("por ana");
    expect(document.body.textContent).toContain("WEB");
    const links = [...host.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/projetos/ana/meu-app",
      "/projetos",
    ]);
  });

  it("desligado não busca nem desenha nada", async () => {
    await render(false);

    expect(mocks.featured).not.toHaveBeenCalled();
    expect(host.textContent).toBe("");
  });

  it("sem projeto elegível o cartão some", async () => {
    mocks.featured.mockResolvedValue(undefined);
    await render();

    expect(mocks.featured).toHaveBeenCalledTimes(1);
    expect(host.textContent).toBe("");
  });

  it("username nulo não gera link quebrado para o detalhe", async () => {
    mocks.featured.mockResolvedValue(projeto({ username: null }));
    await render();

    const links = [...host.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/projetos", "/projetos"]);
  });

  it("mostra o esqueleto enquanto carrega", async () => {
    mocks.featured.mockImplementation(() => new Promise(() => undefined));
    await render();

    expect(
      host.querySelector('[role="status"][aria-label="Carregando projeto em destaque…"]'),
    ).not.toBeNull();
  });

  it("erro mostra aviso e tentar de novo refaz a busca", async () => {
    mocks.featured.mockRejectedValueOnce(new Error("falhou")).mockResolvedValueOnce(projeto());
    await render();

    expect(host.textContent).toContain("Não foi possível carregar o destaque agora.");
    const retry = [...host.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Tentar de novo",
    );
    expect(retry).toBeDefined();
    await act(async () => {
      retry!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();

    expect(mocks.featured).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("Meu app");
  });
});
