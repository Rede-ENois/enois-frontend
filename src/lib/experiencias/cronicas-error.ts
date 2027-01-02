import { texts } from "@/texts";

import { ApiError } from "@/lib/api-client";

/** Traduz os códigos do backend das Crônicas de Énóis para a mensagem da tela. */
export function cronicasActionErrorMessage(error: unknown): string {
  const copy = texts.experiencias.cronicas.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "EXPERIENCIA_ESTADO_CONFLITO":
        return copy.conflict;
      case "CRONICAS_NAO_INICIADO":
        return copy.notStarted;
      case "CRONICAS_JA_INICIADO":
        return copy.alreadyStarted;
      case "CRONICAS_SEM_PONTO_ATRIBUTO":
        return copy.noAttributePoint;
      case "CRONICAS_ATRIBUTO_MAXIMO":
        return copy.attributeMax;
      case "CRONICAS_ZONA_BLOQUEADA":
        return copy.zoneLocked;
      case "CRONICAS_EM_EXPEDICAO":
        return copy.inExpedition;
      case "CRONICAS_SEM_EXPEDICAO":
        return copy.noExpedition;
      case "CRONICAS_RISCO_NAO_CONFIRMADO":
        return copy.riskUnconfirmed;
      case "CRONICAS_APOSTA_INVALIDA":
        return copy.invalidWager;
      case "CRONICAS_OURO_INSUFICIENTE":
        return copy.insufficientGold;
      case "CRONICAS_MP_INSUFICIENTE":
        return copy.insufficientMp;
      case "CRONICAS_ACAO_INVALIDA":
        return copy.invalidAction;
      case "CRONICAS_FUGA_BLOQUEADA":
        return copy.fleeBlocked;
      case "CRONICAS_ITEM_AUSENTE":
        return copy.itemMissing;
      case "CRONICAS_ITEM_NAO_EQUIPAVEL":
        return copy.itemNotEquipable;
      case "CRONICAS_ITEM_NAO_USAVEL":
        return copy.itemNotUsable;
      case "CRONICAS_ITEM_NAO_VENDIDO":
        return copy.itemNotSold;
      case "CRONICAS_INVENTARIO_CHEIO":
        return copy.inventoryFull;
      case "CRONICAS_MATERIAIS_INSUFICIENTES":
        return copy.missingMaterials;
      case "CRONICAS_RECEITA_DESCONHECIDA":
        return copy.unknownRecipe;
      case "CRONICAS_MISSAO_NAO_CONCLUIDA":
        return copy.missionIncomplete;
      case "CRONICAS_CONQUISTA_NAO_ALCANCADA":
        return copy.achievementLocked;
      case "CRONICAS_DIARIA_INCOMPLETA":
        return copy.dailyIncomplete;
      case "EXPERIENCIA_ORCAMENTO_ESGOTADO":
        return copy.budget;
      default:
        if (error.status === 401 || error.status === 403) return copy.unauthorized;
        return copy.generic;
    }
  }
  return copy.generic;
}
