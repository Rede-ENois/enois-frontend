import { texts } from "@/texts";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { cronicasActionErrorMessage } from "./cronicas-error";

const errors = texts.experiencias.cronicas.errors;

describe("mensagens de erro das Crônicas de Énóis", () => {
  it.each([
    ["EXPERIENCIA_ESTADO_CONFLITO", 409, errors.conflict],
    ["CRONICAS_NAO_INICIADO", 409, errors.notStarted],
    ["CRONICAS_JA_INICIADO", 409, errors.alreadyStarted],
    ["CRONICAS_SEM_PONTO_ATRIBUTO", 409, errors.noAttributePoint],
    ["CRONICAS_ATRIBUTO_MAXIMO", 409, errors.attributeMax],
    ["CRONICAS_ZONA_BLOQUEADA", 409, errors.zoneLocked],
    ["CRONICAS_EM_EXPEDICAO", 409, errors.inExpedition],
    ["CRONICAS_SEM_EXPEDICAO", 409, errors.noExpedition],
    ["CRONICAS_RISCO_NAO_CONFIRMADO", 400, errors.riskUnconfirmed],
    ["CRONICAS_APOSTA_INVALIDA", 400, errors.invalidWager],
    ["CRONICAS_OURO_INSUFICIENTE", 400, errors.insufficientGold],
    ["CRONICAS_MP_INSUFICIENTE", 400, errors.insufficientMp],
    ["CRONICAS_ACAO_INVALIDA", 400, errors.invalidAction],
    ["CRONICAS_FUGA_BLOQUEADA", 409, errors.fleeBlocked],
    ["CRONICAS_ITEM_AUSENTE", 409, errors.itemMissing],
    ["CRONICAS_ITEM_NAO_EQUIPAVEL", 400, errors.itemNotEquipable],
    ["CRONICAS_ITEM_NAO_USAVEL", 400, errors.itemNotUsable],
    ["CRONICAS_ITEM_NAO_VENDIDO", 400, errors.itemNotSold],
    ["CRONICAS_INVENTARIO_CHEIO", 409, errors.inventoryFull],
    ["CRONICAS_MATERIAIS_INSUFICIENTES", 400, errors.missingMaterials],
    ["CRONICAS_RECEITA_DESCONHECIDA", 400, errors.unknownRecipe],
    ["CRONICAS_MISSAO_NAO_CONCLUIDA", 409, errors.missionIncomplete],
    ["CRONICAS_CONQUISTA_NAO_ALCANCADA", 409, errors.achievementLocked],
    ["CRONICAS_DIARIA_INCOMPLETA", 409, errors.dailyIncomplete],
    ["EXPERIENCIA_ORCAMENTO_ESGOTADO", 429, errors.budget],
  ])("traduz %s", (code, status, expected) => {
    expect(cronicasActionErrorMessage(new ApiError(status, code, "erro"))).toBe(expected);
  });

  it("trata 401/403, desconhecidos e erros sem ApiError", () => {
    expect(cronicasActionErrorMessage(new ApiError(401, "UNAUTHORIZED", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(cronicasActionErrorMessage(new ApiError(403, "FORBIDDEN", "erro"))).toBe(
      errors.unauthorized,
    );
    expect(cronicasActionErrorMessage(new ApiError(500, "INTERNAL", "erro"))).toBe(errors.generic);
    expect(cronicasActionErrorMessage(new Error("sem rede"))).toBe(errors.generic);
  });
});
