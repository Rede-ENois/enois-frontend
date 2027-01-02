import { texts } from "@/texts";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { minaActionErrorMessage } from "./mina-error";

const errors = texts.experiencias.mina.errors;

describe("mensagens de erro da Mina Infinita", () => {
  it.each([
    ["EXPERIENCIA_ESTADO_CONFLITO", 409, errors.conflict],
    ["MINA_MINERIO_INSUFICIENTE", 400, errors.insufficientOre],
    ["MINA_CRISTAIS_INSUFICIENTES", 400, errors.insufficientCrystals],
    ["MINA_MELHORIA_MAXIMA", 409, errors.maxLevel],
    ["MINA_MELHORIA_BLOQUEADA", 409, errors.locked],
    ["MINA_CHEFE_ATIVO", 409, errors.bossActive],
    ["MINA_SEM_CHEFE", 409, errors.noBoss],
    ["MINA_PROFUNDIDADE_MAXIMA", 409, errors.maxDepth],
    ["MINA_MARCO_NAO_ALCANCADO", 409, errors.milestoneLocked],
    ["EXPERIENCIA_ORCAMENTO_ESGOTADO", 429, errors.budget],
  ])("traduz %s", (code, status, expected) => {
    expect(minaActionErrorMessage(new ApiError(status, code, "erro"))).toBe(expected);
  });

  it("trata 401/403 e erros desconhecidos", () => {
    expect(minaActionErrorMessage(new ApiError(401, "UNAUTHORIZED", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(minaActionErrorMessage(new ApiError(500, "INTERNAL", "erro"))).toBe(errors.generic);
    expect(minaActionErrorMessage(new Error("sem rede"))).toBe(errors.generic);
  });
});
