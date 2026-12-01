// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  index: vi.fn(),
  visto: null as Map<string, { url: string; kind: string }> | null,
}));

vi.mock("./api", () => ({ figurinhasApi: { index: mocks.index } }));
// A base da API com o host de um site qualquer: no navegador em dev ela é relativa (`/api`), mas
// o que interessa aqui é o destino — a API, nunca o site. Depois do `vi.mock`, o import dinâmico
// enxerga o dublê.
vi.mock("@/lib/api-client", () => ({
  apiUrl: vi.fn((path: string) => `https://api.example.test/api${path}`),
}));

const { useFigurinhasDoTexto } = await import("./use-figurinhas");
const { apiUrl } = await import("@/lib/api-client");

/** Espera o redesenho depois da resposta da rede, sem `jest-dom` no repositório. */
async function waitFor(condicao: () => void, prazo = 2_000) {
  const fim = Date.now() + prazo;
  for (;;) {
    try {
      return condicao();
    } catch (falha) {
      if (Date.now() > fim) throw falha;
      await act(async () => {
        await new Promise((feito) => setTimeout(feito, 10));
      });
    }
  }
}

/** A figurinha no texto: o índice devolve o caminho de armazenamento, não um endereço do site. */
describe("useFigurinhasDoTexto", () => {
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    mocks.visto = null;
    mocks.index.mockReset();
    vi.mocked(apiUrl).mockClear();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(document.createElement("div"));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    client.clear();
  });

  it("a imagem da comunidade sai pela API, nunca o caminho cru do site", async () => {
    mocks.index.mockResolvedValue({ kof: "/storage/qa/media_bd01/file.png" });
    function Leitor() {
      mocks.visto = useFigurinhasDoTexto("kof kof kof :kof:");
      return null;
    }
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Leitor />
        </QueryClientProvider>,
      ),
    );

    // O índice volta e a tela redesenha com a figurinha: a consulta nova é observada pelo hook.
    await waitFor(() => expect(mocks.visto?.get("kof")?.url).toBeDefined());

    const figurinha = mocks.visto?.get("kof");
    expect(mocks.index).toHaveBeenCalledWith(["kof"]);
    expect(figurinha?.url).toBe(apiUrl("/storage/qa/media_bd01/file.png"));
    expect(figurinha?.url).toBe("https://api.example.test/api/storage/qa/media_bd01/file.png");
    expect(apiUrl).toHaveBeenCalledWith("/storage/qa/media_bd01/file.png");
    expect(figurinha?.kind).toBe("COMUNIDADE");
  });
});
