import { texts } from "@/texts";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { fortalezaActionErrorMessage } from "./fortaleza-error";

const errors = texts.experiencias.fortaleza.errors;

describe("mensagens de erro da Última Fortaleza", () => {
  it.each([
    ["EXPERIENCIA_ESTADO_CONFLITO", 409, errors.conflict],
    ["FORTALEZA_PARTIDA_ATIVA", 409, errors.activeMatch],
    ["FORTALEZA_SEM_PARTIDA", 409, errors.noMatch],
    ["FORTALEZA_MAPA_DESCONHECIDO", 400, errors.unknownMap],
    ["FORTALEZA_DIFICULDADE_DESCONHECIDA", 400, errors.unknownDifficulty],
    ["FORTALEZA_POSICAO_INVALIDA", 400, errors.invalidPosition],
    ["FORTALEZA_LIMITE_TORRES", 400, errors.towerLimit],
    ["FORTALEZA_OURO_INSUFICIENTE", 400, errors.insufficientGold],
    ["FORTALEZA_TORRE_DESCONHECIDA", 400, errors.unknownTower],
    ["FORTALEZA_TORRE_NAO_ENCONTRADA", 409, errors.towerNotFound],
    ["FORTALEZA_TORRE_NIVEL_MAXIMO", 409, errors.towerMaxLevel],
    ["FORTALEZA_TORRE_SEM_NIVEL", 409, errors.towerNeedsMaxLevel],
    ["FORTALEZA_TORRE_JA_ESPECIALIZADA", 409, errors.towerAlreadySpecialized],
    ["FORTALEZA_ESPECIALIZACAO_DESCONHECIDA", 400, errors.unknownSpec],
    ["FORTALEZA_ENTRADA_INVALIDA", 400, errors.invalidEntry],
    ["FORTALEZA_ENTRADA_NAO_CONFIRMADA", 400, errors.entryNotConfirmed],
    ["FORTALEZA_FAISCAS_INSUFICIENTES", 400, errors.insufficientSparks],
    ["FORTALEZA_DESAFIO_SEM_ENTRADA", 409, errors.challengeNoEntry],
    ["FORTALEZA_DESAFIO_NAO_VENCIDO", 409, errors.challengeNotWon],
    ["FORTALEZA_CONQUISTA_NAO_ALCANCADA", 409, errors.achievementLocked],
    ["EXPERIENCIA_ORCAMENTO_ESGOTADO", 429, errors.budget],
  ])("traduz %s", (code, status, expected) => {
    expect(fortalezaActionErrorMessage(new ApiError(status, code, "erro"))).toBe(expected);
  });

  it("trata 401/403, desconhecidos e erros sem ApiError", () => {
    expect(fortalezaActionErrorMessage(new ApiError(401, "UNAUTHORIZED", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(fortalezaActionErrorMessage(new ApiError(403, "FORBIDDEN", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(fortalezaActionErrorMessage(new ApiError(500, "INTERNAL", "erro"))).toBe(errors.generic);
    expect(fortalezaActionErrorMessage(new Error("sem rede"))).toBe(errors.generic);
  });
});
