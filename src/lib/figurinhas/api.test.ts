import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { figurinhasApi } from "./api";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(
    new Response(
      JSON.stringify({ mediaId: "media_1", imagem: "/x.png", largura: 277, altura: 277 }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    ),
  );
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

const envio = { mediaId: "media_1", uploadUrl: "/storage/x.png" };
const png = () => new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });

const figurinha = {
  id: "f1",
  codigo: ":geladeira:",
  origem: "COMUNIDADE",
  nome: "Geladeira",
  autorId: "u1",
  imagem: "/storage/uploads/media_1/file.png",
  largura: 128,
  altura: 128,
  ativo: true,
  criadoEm: "2026-01-01T00:00:00Z",
  desativadoEm: null,
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("imagem da figurinha", () => {
  it("a página absolutiza o caminho: quem serve /storage é a API, o site daria 404", async () => {
    fetchMock.mockResolvedValueOnce(json({ items: [figurinha], page: 1, total: 1, totalPages: 1 }));

    const pagina = await figurinhasApi.pagina(1, 48);

    expect(pagina.items[0].imagem).not.toBe(figurinha.imagem);
    expect(pagina.items[0].imagem.endsWith(figurinha.imagem)).toBe(true);
  });

  it("a linha publicada sai com a imagem no host da API, pronta para o cartão", async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        figurinha,
        autores: { u1: { id: "u1", nome: "Mel", username: "mel" } },
      }),
    );

    const publicada = await figurinhasApi.publicar("media_1", ":geladeira:", "Geladeira");

    expect(publicada.figurinha.imagem.endsWith(figurinha.imagem)).toBe(true);
    expect(publicada.figurinha.imagem).not.toBe(figurinha.imagem);
    expect(publicada.figurinha.origem).toBe("COMUNIDADE");
  });

  it("deixa intacto o que já chega absoluto", async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        items: [{ ...figurinha, imagem: "https://cdn.exemplo.io/a.png" }],
        page: 1,
        total: 1,
        totalPages: 1,
      }),
    );

    const pagina = await figurinhasApi.pagina(1, 48);

    expect(pagina.items[0].imagem).toBe("https://cdn.exemplo.io/a.png");
  });
});

describe("enviarImagem", () => {
  it("os bytes levam o cabeçalho de escrita: por cookie, o servidor exige X-CSRF-Protection", async () => {
    await figurinhasApi.enviarImagem(envio, png());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/figurinhas/envios/media_1");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({
      "X-CSRF-Protection": "1",
      "Content-Type": "image/png",
    });
    expect(init.body).toBeInstanceOf(Blob);
  });
});
