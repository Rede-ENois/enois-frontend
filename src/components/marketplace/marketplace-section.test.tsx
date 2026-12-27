// @vitest-environment jsdom
import { act } from "react";
import * as React from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { MarketplaceListing } from "@/types/application/marketplace/marketplace-listing";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";

import { MarketplaceSection } from "./marketplace-section";

/**
 * Antes de gastar faísca dá para ler o que se leva: a descrição aparece no card (resumida) e
 * inteira em "Ver detalhes", junto de quem vende (com link para o perfil), do preço e do
 * "Comprar". O conteúdo em si continua saindo só depois da compra.
 */
const mocks = vi.hoisted(() => ({
  catalog: vi.fn(),
  buy: vi.fn(),
  ownerDownload: vi.fn(),
  theme: vi.fn(),
  user: { id: "user_VisITANTE" },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  // O ApiError de verdade: o componente traduz o code do back (OWN_ITEM, INSUFFICIENT_SPARKS).
  const original = await importOriginal<typeof import("@/lib/api")>();
  return {
    ApiError: original.ApiError,
    marketplaceApi: {
      catalog: mocks.catalog,
      buy: mocks.buy,
      ownerDownload: mocks.ownerDownload,
      purchases: vi.fn().mockResolvedValue([]),
      sales: vi.fn().mockResolvedValue([]),
    },
    themesApi: { get: mocks.theme },
  };
});
vi.mock("@/lib/use-auth", () => ({
  useIsAuthenticated: () => true,
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    className,
  }: {
    to: string;
    params: { username: string };
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={to.replace("$username", params.username)} className={className}>
      {children}
    </a>
  ),
}));

const DESCRICAO =
  "Mentoria de 1 hora sobre portfólio.\nInclui revisão do LinkedIn e um roteiro de estudos.";

function listagem(overrides: Partial<MarketplaceListing> = {}): MarketplaceListing {
  return {
    id: "mkt_1",
    sellerId: "user_1",
    sellerName: "Vendedora",
    sellerUsername: "vendedora",
    itemKind: "SERVICE",
    itemId: "mitem_1",
    title: "Mentoria de portfólio",
    description: DESCRICAO,
    price: 120_000,
    status: "ACTIVE",
    createdAt: "2026-10-22T12:00:00Z",
    ...overrides,
  } as MarketplaceListing;
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

const botao = (nome: string) =>
  [...document.querySelectorAll("button")].filter((b) => b.textContent?.trim() === nome);

const dialogo = () => document.querySelector<HTMLElement>("[role='dialog']");

describe("detalhes da listagem no marketplace", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.user.id = "user_VisITANTE";
    mocks.catalog.mockReset().mockResolvedValue([listagem()]);
    mocks.buy.mockReset().mockResolvedValue({ purchaseId: "pur_1" });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const montar = async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <MarketplaceSection />
        </QueryClientProvider>,
      );
    });
    await flush();
  };

  it("mostra a descrição resumida no card", async () => {
    await montar();
    const resumo = [...host.querySelectorAll("p")].find((p) => p.textContent === DESCRICAO);
    expect(resumo?.className).toContain("line-clamp-3");
  });

  it("abre os detalhes com a descrição inteira, quem vende e o preço", async () => {
    await montar();
    act(() => botao("Ver detalhes")[0].click());

    const janela = dialogo();
    expect(janela).not.toBeNull();
    expect(janela!.textContent).toContain(DESCRICAO);
    expect(janela!.querySelector("a")?.getAttribute("href")).toBe("/perfil/vendedora");
    expect(janela!.textContent).toContain("faíscas");
  });

  it("o título também abre os detalhes", async () => {
    await montar();
    act(() => botao("Mentoria de portfólio")[0].click());
    expect(dialogo()).not.toBeNull();
  });

  it("avisa quando quem vende não escreveu descrição", async () => {
    mocks.catalog.mockResolvedValue([listagem({ description: "  " })]);
    await montar();
    act(() => botao("Ver detalhes")[0].click());
    expect(dialogo()!.textContent).toContain("não escreveu uma descrição");
  });

  it("compra de dentro dos detalhes e fecha a janela", async () => {
    await montar();
    act(() => botao("Ver detalhes")[0].click());

    const comprar = [...dialogo()!.querySelectorAll("button")].find(
      (b) => b.textContent === "Comprar",
    );
    act(() => comprar!.click());
    await flush();

    expect(mocks.buy).toHaveBeenCalledWith("mkt_1");
    expect(document.body.textContent).toContain("Compra confirmada");
    // A janela de detalhes fechou: só a confirmação continua aberta.
    expect(document.querySelectorAll("[role='dialog']")).toHaveLength(1);
    expect(dialogo()!.textContent).toContain("Compra confirmada");
    expect(dialogo()!.textContent).not.toContain(texts.marketplace.detail.conditions);
  });

  it("mostra o erro quando a compra falha, em vez de não fazer nada", async () => {
    mocks.buy.mockRejectedValue(new Error("saldo"));
    await montar();
    act(() => botao("Ver detalhes")[0].click());

    const comprar = [...dialogo()!.querySelectorAll("button")].find(
      (b) => b.textContent === "Comprar",
    );
    act(() => comprar!.click());
    await flush();

    expect(dialogo()!.querySelector("[role='alert']")?.textContent).toContain(
      "Não foi possível comprar",
    );
  });

  it("mostra o motivo que o back deu (OWN_ITEM), não um erro genérico", async () => {
    mocks.buy.mockRejectedValue(
      new ApiError(400, "OWN_ITEM", "Não dá para comprar o seu próprio item."),
    );
    await montar();
    act(() => botao("Ver detalhes")[0].click());

    const comprar = [...dialogo()!.querySelectorAll("button")].find(
      (b) => b.textContent === "Comprar",
    );
    act(() => comprar!.click());
    await flush();

    expect(dialogo()!.querySelector("[role='alert']")?.textContent).toContain("o seu próprio item");
  });

  it("no tema do próprio autor o card oferece usar, e nunca comprar", async () => {
    mocks.user.id = "user_1";
    await montar();
    expect(botao("Usar meu tema").length).toBeGreaterThan(0);
    expect(botao("Comprar")).toHaveLength(0);
    expect(mocks.buy).not.toHaveBeenCalled();
  });

  it("para outra listagem o card continua oferecendo comprar", async () => {
    mocks.catalog.mockResolvedValue([listagem({ sellerId: "user_2" })]);
    await montar();
    expect(botao("Usar meu tema")).toHaveLength(0);
    expect(botao("Comprar").length).toBeGreaterThan(0);
  });

  it("usar o próprio tema libera a baixa do autor e aplica o pacote", async () => {
    mocks.catalog.mockResolvedValue([listagem({ itemKind: "THEME", itemId: "theme_1" })]);
    mocks.ownerDownload.mockResolvedValue({ status: "OWNER" });
    mocks.theme.mockResolvedValue({
      id: "theme_1",
      name: "Maré",
      packageJson: "{}",
      modeDefault: "light",
    });
    const collection = { id: "galeria_theme_1" };
    const register = vi
      .spyOn(await import("@/lib/theme/gallery-collections"), "registerGalleryCollection")
      .mockReturnValue(collection as never);
    try {
      mocks.user.id = "user_1";
      await montar();
      act(() => botao("Usar meu tema")[0].click());
      await flush();

      expect(mocks.ownerDownload).toHaveBeenCalledWith("mkt_1");
      expect(mocks.theme).toHaveBeenCalledWith("theme_1");
      expect(register).toHaveBeenCalled();
      expect(mocks.buy).not.toHaveBeenCalled();
    } finally {
      register.mockRestore();
    }
  });

  it("sem tema, o card mostra uma capa honesta e mantém título, vendedor e descrição", async () => {
    await montar();
    const cover = host.querySelector("[data-testid=marketplace-content-cover]")!;
    expect(cover.textContent).toContain(texts.marketplace.card.contentPreview);
    expect(cover.textContent).toContain(texts.marketplace.card.previewNote);
    expect(host.textContent).toContain("Mentoria de portfólio");
    expect(host.textContent).toContain("@vendedora");
    expect(host.querySelector(".line-clamp-3")!.textContent).toBe(DESCRICAO);
  });

  it("tema mostra a prévia real com a paleta do pacote", async () => {
    mocks.catalog.mockResolvedValue([
      listagem({ itemKind: "THEME", itemId: "theme_1", title: "Maré" }),
    ]);
    mocks.theme.mockResolvedValue({
      id: "theme_1",
      name: "Maré",
      packageJson: JSON.stringify({
        palette: {
          background: "#101010",
          surface: "#202020",
          border: "#303030",
          primary: "#ac8bea",
          text: { strong: "#fafafa", subtle: "#bbbbbb" },
        },
      }),
      modeDefault: "dark",
    });
    await montar();

    const preview = host.querySelector("[data-testid=marketplace-theme-preview]")!;
    expect(preview.textContent).toContain(texts.marketplace.preview.name);
    expect(preview.textContent).toContain(texts.marketplace.preview.role);
    expect(preview.textContent).toContain(texts.marketplace.preview.publish);
    expect(host.textContent).toContain("Maré");

    act(() => botao("Ver detalhes")[0].click());
    const detailsPreview = dialogo()!.querySelector("[data-testid=marketplace-theme-preview]")!;
    expect(detailsPreview.textContent).toContain(texts.marketplace.preview.post);
    expect(detailsPreview.textContent).toContain(texts.marketplace.preview.cancel);
  });

  it("filtra por categoria e volta para todas", async () => {
    await montar();
    const group = document.querySelector(
      `[role=group][aria-label="${texts.marketplace.categoriesLabel}"]`,
    )!;
    const tema = [...group.querySelectorAll<HTMLButtonElement>("button")].find(
      (element) => element.textContent === "Temas",
    )!;
    expect(tema.getAttribute("aria-pressed")).toBe("false");
    expect(host.textContent).toContain(texts.marketplace.results(1));

    act(() => tema.click());
    await flush();
    expect(tema.getAttribute("aria-pressed")).toBe("true");
    expect(mocks.catalog).toHaveBeenLastCalledWith(60, undefined, "THEME");

    act(() => tema.click());
    await flush();
    expect(tema.getAttribute("aria-pressed")).toBe("false");
    expect(mocks.catalog).toHaveBeenLastCalledWith(60, undefined, undefined);
  });

  it("a busca manda o termo para a API depois do atraso", async () => {
    await montar();
    const input =
      host.querySelector<HTMLInputElement>("input[type='search'], input[type='text']") ??
      host.querySelector<HTMLInputElement>("input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(input, "  mentoria  ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 350)));
    await flush();
    expect(mocks.catalog).toHaveBeenLastCalledWith(60, "mentoria", undefined);
  });

  it("mostra carregando enquanto a vitrine não chega", async () => {
    mocks.catalog.mockReturnValue(new Promise(() => {}));
    await montar();
    expect(host.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
    expect(host.textContent).toContain(texts.marketplace.title);
  });

  it("mostra erro e vazio sem esconder o estado", async () => {
    mocks.catalog.mockRejectedValueOnce(new Error("rede"));
    await montar();
    expect(host.textContent).toContain(texts.marketplace.loadError);
  });

  it("sem anúncios, explica o vazio e como publicar", async () => {
    mocks.catalog.mockResolvedValue([]);
    await montar();
    expect(host.textContent).toContain(texts.marketplace.emptyTitle);
    expect(host.textContent).toContain(texts.marketplace.emptyHint);
    expect(host.textContent).toContain(texts.marketplace.results(0));
  });

  it("avisa quando não dá para aplicar o próprio tema", async () => {
    mocks.user.id = "user_1";
    mocks.catalog.mockResolvedValue([listagem({ itemKind: "THEME", itemId: "theme_1" })]);
    mocks.ownerDownload.mockRejectedValue(new Error("rede"));
    await montar();
    act(() => botao("Ver detalhes")[0].click());
    const usar = [...dialogo()!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Usar meu tema",
    );
    act(() => usar!.click());
    await flush();
    expect(dialogo()!.querySelector("[role='alert']")?.textContent).toContain(
      "Não foi possível aplicar o seu tema",
    );
  });
});
