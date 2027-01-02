import { texts } from "@/texts";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { tavernaActionErrorMessage } from "./taverna-error";

const errors = texts.experiencias.taverna.errors;

describe("mensagens de erro da Taverna Idle", () => {
  it.each([
    ["EXPERIENCIA_ESTADO_CONFLITO", 409, errors.conflict],
    ["TAVERNA_MOEDAS_INSUFICIENTES", 400, errors.insufficientCoins],
    ["TAVERNA_FUNCIONARIO_BLOQUEADO", 409, errors.locked],
    ["TAVERNA_FUNCIONARIO_CONTRATADO", 409, errors.alreadyHired],
    ["TAVERNA_MELHORIA_MAXIMA", 409, errors.maxLevel],
    ["TAVERNA_OBJETIVO_INCOMPLETO", 409, errors.objectiveIncomplete],
    ["EXPERIENCIA_ORCAMENTO_ESGOTADO", 429, errors.budget],
  ])("traduz %s", (code, status, expected) => {
    expect(tavernaActionErrorMessage(new ApiError(status, code, "erro"))).toBe(expected);
  });

  it("trata 401/403 e erros desconhecidos", () => {
    expect(tavernaActionErrorMessage(new ApiError(401, "UNAUTHORIZED", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(tavernaActionErrorMessage(new ApiError(500, "INTERNAL", "erro"))).toBe(errors.generic);
    expect(tavernaActionErrorMessage(new Error("sem rede"))).toBe(errors.generic);
  });
});
