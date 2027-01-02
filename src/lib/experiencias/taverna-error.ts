import { texts } from "@/texts";

import { ApiError } from "@/lib/api-client";

/** Traduz os códigos do backend da Taverna Idle para a mensagem da tela. */
export function tavernaActionErrorMessage(error: unknown): string {
  const copy = texts.experiencias.taverna.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "EXPERIENCIA_ESTADO_CONFLITO":
        return copy.conflict;
      case "TAVERNA_MOEDAS_INSUFICIENTES":
        return copy.insufficientCoins;
      case "TAVERNA_FUNCIONARIO_BLOQUEADO":
        return copy.locked;
      case "TAVERNA_FUNCIONARIO_CONTRATADO":
        return copy.alreadyHired;
      case "TAVERNA_MELHORIA_MAXIMA":
        return copy.maxLevel;
      case "TAVERNA_OBJETIVO_INCOMPLETO":
        return copy.objectiveIncomplete;
      case "EXPERIENCIA_ORCAMENTO_ESGOTADO":
        return copy.budget;
      default:
        if (error.status === 401 || error.status === 403) return copy.unauthorized;
        return copy.generic;
    }
  }
  return copy.generic;
}
