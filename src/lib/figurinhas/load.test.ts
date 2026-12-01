// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A publicação da figurinha: a imagem grande é encolhida antes de subir, sem erro e sem aviso. A
 * redução de verdade tem os testes dela (`reduzir.test.ts`); aqui ela é trocada por uma marca, e o
 * que se confere é que o envio declara e manda o arquivo REDUZIDO, não o escolhido.
 */
const mocks = vi.hoisted(() => ({
  criarEnvio: vi.fn(async (_tipo: string, _tamanho: number) => ({ mediaId: "m1" })),
  enviarImagem: vi.fn(async (_envio: unknown, bytes: Blob) => ({
    mediaId: "m1",
    largura: 400,
    altura: 400,
  })),
  publicar: vi.fn(async (_id: string, _codigo: string, _nome: string) => ({
    figurinha: { id: "f1", codigo: ":nova:", nome: "Nova", imagem: "https://cdn/nova.webp" },
  })),
  reduzido: { valor: null as File | null },
}));

vi.mock("./api", () => ({
  FIGURINHA_MAX_BYTES: 512 * 1024,
  FIGURINHA_MAX_LADO: 400,
  figurinhasApi: {
    criarEnvio: (tipo: string, tamanho: number) => mocks.criarEnvio(tipo, tamanho),
    enviarImagem: (envio: unknown, bytes: Blob) => mocks.enviarImagem(envio, bytes),
    publicar: (id: string, codigo: string, nome: string) => mocks.publicar(id, codigo, nome),
  },
}));
vi.mock("./reduzir", () => ({
  abaixoDoLimite: async (arquivo: File) => mocks.reduzido.valor ?? arquivo,
}));
vi.mock("./arquivo", () => ({
  sintomaDoArquivo: async () => ({
    sintoma: null,
    mimeType: "image/jpeg",
    largura: 800,
    altura: 800,
  }),
}));

const { publicarFigurinha } = await import("./load");

beforeEach(() => {
  mocks.reduzido.valor = null;
  mocks.criarEnvio.mockClear();
  mocks.enviarImagem.mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("publicarFigurinha", () => {
  it("a imagem grande sobe reduzida e com o tamanho do arquivo reduzido", async () => {
    const reduzida = new File([new Uint8Array(40)], "figurinha.jpg", { type: "image/jpeg" });
    mocks.reduzido.valor = reduzida;

    const resultado = await publicarFigurinha(
      new File([new Uint8Array(900)], "foto.jpg", { type: "image/jpeg" }),
      "nova",
      "Nova",
    );

    expect(resultado.ok).toBe(true);
    expect(mocks.criarEnvio).toHaveBeenCalledWith("image/jpeg", 40);
    expect(mocks.enviarImagem.mock.calls[0][1]).toBe(reduzida);
    expect(mocks.publicar).toHaveBeenCalledWith("m1", ":nova:", "Nova");
  });

  it("imagem que já cabe sobe como veio", async () => {
    const pequena = new File([new Uint8Array(30)], "a.png", { type: "image/png" });

    await publicarFigurinha(pequena, "a_b", "A b");

    expect(mocks.enviarImagem.mock.calls[0][1]).toBe(pequena);
    expect(mocks.criarEnvio).toHaveBeenCalledWith("image/jpeg", 30);
  });
});
