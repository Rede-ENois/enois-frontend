import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const post = vi.fn();

vi.mock("@/lib/api-client", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("@/lib/api-client")>();
  return {
    ...original,
    api: {
      ...original.api,
      get: (path: string): unknown => get(path),
      post: (path: string, body: unknown): unknown => post(path, body),
    },
  };
});

const { edrawApi } = await import("./edraw");

describe("edrawApi", () => {
  afterEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("carrega chunks visíveis em uma requisição", async () => {
    await edrawApi.chunks([
      [0, 0],
      [1, 0],
    ]);

    expect(get).toHaveBeenCalledWith("/edraw/chunks?chunks=0%2C0%3B1%2C0");
  });

  it("pinta com requestId e coordenadas", async () => {
    await edrawApi.paint("req-0001", [{ x: 10, y: 20, colorHex: "#FF0000" }]);

    expect(post).toHaveBeenCalledWith("/edraw/paint", {
      requestId: "req-0001",
      pixels: [{ x: 10, y: 20, colorHex: "#FF0000" }],
    });
  });

  it("compra pixels adicionais com faíscas proporcionais", async () => {
    await edrawApi.buyWithSparks({ pixels: 25, requestId: "sparks-1" });

    expect(post).toHaveBeenCalledWith("/edraw/boosters/sparks", {
      pixels: 25,
      requestId: "sparks-1",
    });
  });

  it("desfaz a última pintura da conta", async () => {
    await edrawApi.undo();

    expect(post).toHaveBeenCalledWith("/edraw/undo", {});
  });

  it("abre chamado de suporte do Booster com o print do comprovante Pix", async () => {
    await edrawApi.openBoosterSupport("boost_1", {
      proof: "Comprovante Pix E2E 123",
      imageUrl: "https://cdn.enois.ia.br/print.png",
    });

    expect(post).toHaveBeenCalledWith("/edraw/boosters/boost_1/support", {
      proof: "Comprovante Pix E2E 123",
      imageUrl: "https://cdn.enois.ia.br/print.png",
    });
  });
});
