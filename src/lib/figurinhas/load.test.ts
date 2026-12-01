import { describe, expect, it } from "vitest";

import { decidirEnvio } from "./load";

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
