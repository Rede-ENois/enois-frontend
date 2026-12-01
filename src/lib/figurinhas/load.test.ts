import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

import { figurinhasApi } from "./api";
import { sintomaDoArquivo } from "./arquivo";
import { decidirEnvio, publicarFigurinha } from "./load";

// GIF: a conferência local (mede o arquivo) é simulada; o teste quer só a tradução do servidor.

vi.mock("./arquivo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./arquivo")>();
  return { ...actual, sintomaDoArquivo: vi.fn() };
});
vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    figurinhasApi: {
      ...actual.figurinhasApi,
      criarEnvio: vi.fn(),
      enviarImagem: vi.fn(),
      publicar: vi.fn(),
    },
  };
});

/**
 * A decisão da tela vem do servidor, mas nunca pode virar "pode": enquanto a resposta não chega
 * (ou chega com outra forma), o envio fica fechado e a recusa é sempre a de reputação — a que
 * mostra o número. O texto genérico de "sua conta ainda não pode enviar" saía do fallback.
 */
describe("decidirEnvio", () => {
  it("passa a decisão do servidor como veio", () => {
    expect(decidirEnvio({ pode: true, reputacao: 590, reputacaoMinima: 100 })).toEqual({
      pode: true,
      reputacao: 590,
      reputacaoMinima: 100,
      motivo: null,
    });
    expect(decidirEnvio({ pode: false, reputacao: 40, reputacaoMinima: 100 })).toEqual({
      pode: false,
      reputacao: 40,
      reputacaoMinima: 100,
      motivo: "LOW_REPUTATION",
    });
  });

  it("sem resposta, fica fechado com o motivo de reputação — nunca o texto genérico", () => {
    for (const resposta of [undefined, null, {}, "SEM_PERMISSAO", 0]) {
      expect(decidirEnvio(resposta)).toEqual({
        pode: false,
        reputacao: 0,
        reputacaoMinima: 0,
        motivo: "LOW_REPUTATION",
      });
    }
  });

  it("resposta sem os números não inventa: só o motivo", () => {
    expect(decidirEnvio({ pode: false })).toMatchObject({
      pode: false,
      reputacaoMinima: 0,
      motivo: "LOW_REPUTATION",
    });
  });
});

/**
 * Cada recusa do servidor tem o texto dela. O "Não foi possível enviar" (genérico) foi o que a Mel
 * viu numa imagem comum: agora o código do corpo decide, e o genérico só sobra para rede/5xx
 * fora do ar.
 */
describe("mensagemDeErro (via publicarFigurinha)", () => {
  // Falso: a imagem já passou na conferência local (ela mede o arquivo), e o teste quer só a
  // tradução do erro do servidor.
  beforeEach(() => {
    vi.mocked(sintomaDoArquivo).mockResolvedValue({
      sintoma: null,
      mimeType: "image/gif",
      largura: 20,
      altura: 20,
    });
  });

  const arquivo = (): PreparoDoArquivo => ({
    arquivo: new File([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 2])], "a.gif", {
      type: "image/gif",
    }),
    largura: 20,
    altura: 20,
    reduzida: false,
    ilegivel: false,
    grande: false,
    mimeType: "image/gif",
  });
  it("cada código do servidor vira o código que a tela traduz", async () => {
    const casos: Array<[number, string, string]> = [
      [400, "FIGURINHA_IMAGEM_INVALIDA", "FIGURINHA_IMAGEM_INVALIDA"],
      [409, "FIGURINHA_CODIGO_EM_USO", "FIGURINHA_CODIGO_EM_USO"],
      [409, "FIGURINHA_LIMITE_ATINGIDO", "FIGURINHA_LIMITE_ATINGIDO"],
      [403, "EMAIL_NOT_VERIFIED", "EMAIL_NOT_VERIFIED"],
      [422, "FIGURINHA_NOME_NAO_PERMITIDO", "FIGURINHA_NOME_NAO_PERMITIDO"],
      [503, "FIGURINHAS_INDISPONIVEIS", "FIGURINHAS_INDISPONIVEIS"],
    ];
    for (const [status, code, esperado] of casos) {
      vi.mocked(figurinhasApi.criarEnvio).mockRejectedValueOnce(
        new ApiError(status, code, "texto do servidor", "/figurinhas/envios"),
      );
      const resultado = await publicarFigurinha(arquivo(), ":gato_blop:", "Gato blop");
      // O caso vai na mensagem: o objeto devolvido não diz qual da lista falhou.
      expect(resultado, `${status} ${code}`).toEqual({ ok: false, erro: esperado });
    }
  });

  it("resposta sem código da API não vira recusa inventada: 5xx é envio fora do ar", async () => {
    vi.mocked(figurinhasApi.criarEnvio).mockRejectedValueOnce(
      new ApiError(502, undefined, "Bad Gateway", "/figurinhas/envios"),
    );
    expect(await publicarFigurinha(arquivo(), ":gato_blop:", "Gato blop")).toEqual({
      ok: false,
      erro: "FIGURINHAS_ENVIO_FALHOU",
    });
  });
});
