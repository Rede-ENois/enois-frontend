import { texts } from "@/texts";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { lojaErrorMessage } from "./loja-error";

const errors = texts.experiencias.loja.errors;

describe("mensagens de erro da loja cosmética", () => {
  it("traduz saldo insuficiente, item desconhecido e sessão", () => {
    expect(lojaErrorMessage(new ApiError(400, "INSUFFICIENT_SPARKS", "sem saldo"))).toBe(
      errors.insufficient,
    );
    expect(
      lojaErrorMessage(new ApiError(404, "EXPERIENCIA_COSMETICO_DESCONHECIDO", "nao existe")),
    ).toBe(errors.unknown);
    expect(lojaErrorMessage(new ApiError(401, "UNAUTHORIZED", "sem sessao"))).toBe(
      errors.unauthorized,
    );
    expect(lojaErrorMessage(new ApiError(500, "INTERNAL", "erro"))).toBe(errors.generic);
    expect(lojaErrorMessage(new Error("sem rede"))).toBe(errors.generic);
  });
});
