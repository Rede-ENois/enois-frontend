// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { PublishedPortfolio } from "@/types/application/portfolio/published-portfolio";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A página da vitrine é HTML de página inteira e roda num quadro que cresce com o conteúdo. O que
 * o teste prende é o que quebrava no navegador: o quadro precisa ser lido como PÁGINA (receber a
 * altura da janela antes de medir) e o primeiro elemento escrito pela pessoa não pode ser esticado
 * até a altura do quadro.
 */

vi.mock("@/lib/api", () => ({
  mediaApi: { get: vi.fn() },
  projectsApi: { byUser: vi.fn() },
}));

// O portfólio monta o DS de verdade (só o quadro é trocado): aqui cada peça do DS é um marcador
// que repassa o que o app pediu ao quadro.
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  return {
    ...original,
    PortfolioShowcase: ({
      html,
      renderHtmlFrame,
    }: {
      html: string | null;
      renderHtmlFrame: (props: Record<string, unknown>) => React.ReactNode;
    }) => (
      <div>{html && renderHtmlFrame({ html, title: "Ana", className: "min-h-64 w-full" })}</div>
    ),
  };
});
vi.mock("@/components/post/sandboxed-html-frame", () => ({
  SandboxedHtmlFrame: (props: Record<string, unknown>) => (
    <iframe title={String(props.title)} data-props={JSON.stringify(props)} />
  ),
}));

const { PublicPortfolio } = await import("./public-portfolio");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const portfolio: PublishedPortfolio = {
  username: "ana",
  version: 2,
  html: '<div style="height:100%"><h1>Ana</h1></div>',
  publishedAt: "2026-11-20T12:00:00Z",
  blocks: [],
};

const frameProps = () =>
  JSON.parse(document.body.querySelector("iframe")?.getAttribute("data-props") ?? "{}") as Record<
    string,
    unknown
  >;

describe("vitrine publicada", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const render = async () => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <PublicPortfolio
            portfolio={portfolio}
            username="ana"
            name="Ana"
            avatarUrl={null}
            avatarFrame={null}
            pages={new Map()}
          />
        </QueryClientProvider>,
      );
    });
    await act(() => new Promise<void>((done) => setTimeout(done, 0)));
  };

  it("lê a página com a altura da janela e sem esticar o primeiro elemento do autor", async () => {
    await render();
    const props = frameProps();

    // Modo página: o quadro entrega a altura da janela ao <html> do autor antes de medir — sem
    // isso, um div de 100% do autor mede zero e o quadro vira uma faixa com o topo da página.
    expect(props.containerType).toBe(true);
    // O primeiro filho é a página dela; esticá-lo é o que empurra o resto para fora do quadro.
    expect(props.stretchFirstChild).toBe(false);
    expect(props.autoHeight).toBeUndefined();
    expect(props.html).toBe(portfolio.html);
  });
});
