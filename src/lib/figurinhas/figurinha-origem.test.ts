import { describe, expect, it } from "vitest";

import { imagemDoIndice, origemDoCodigo, origemReservada } from "./figurinha-origem";

/** A origem de um código decide qual catálogo responde — as duas nunca se cruzam. */
describe("origemDoCodigo", () => {
  it("separa o pacote oficial do que é da comunidade", () => {
    expect(origemDoCodigo("enois_like")).toBe("ENOIS");
    expect(origemDoCodigo("bttv_alanzoka")).toBe("BTTV");
    expect(origemDoCodigo("ffz_forsen")).toBe("FFZ");
    expect(origemDoCodigo("valeu")).toBe("COMUNIDADE");
    expect(origemDoCodigo("enois")).toBe("COMUNIDADE");
  });

  it("lista os prefixos reservados", () => {
    expect(origemReservada("ffz_x")).toBe("ffz_");
    expect(origemReservada("x")).toBeNull();
  });

  it("passa o endereço público do índice intacto", () => {
    expect(imagemDoIndice("/emojis/enois/like.png")).toBe("/emojis/enois/like.png");
    expect(imagemDoIndice("https://cdn.example/fig.png")).toBe("https://cdn.example/fig.png");
  });

  it("o caminho de armazenamento da comunidade sai pela API, não pelo site", () => {
    // Relativo, ele ia para o site, que não serve a rota (404): o post ficava com o código no lugar.
    // A base da API é `/api` em dev e o host da API no build — o que importa é não ser o caminho cru.
    const url = imagemDoIndice("/storage/qa/media_1/file.png");
    expect(url).not.toBe("/storage/qa/media_1/file.png");
    expect(url.startsWith("/api/") || url.startsWith("https://api.example.test/")).toBe(true);
  });
});
