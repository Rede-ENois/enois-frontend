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
