import { texts } from "@/texts";

import { ApiError } from "@/lib/api-client";

/** Traduz os códigos do backend da Mina Infinita para a mensagem da tela. */
export function minaActionErrorMessage(error: unknown): string {
  const copy = texts.experiencias.mina.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "EXPERIENCIA_ESTADO_CONFLITO":
        return copy.conflict;
      case "MINA_MINERIO_INSUFICIENTE":
        return copy.insufficientOre;
      case "MINA_CRISTAIS_INSUFICIENTES":
        return copy.insufficientCrystals;
      case "MINA_MELHORIA_MAXIMA":
        return copy.maxLevel;
      case "MINA_MELHORIA_BLOQUEADA":
        return copy.locked;
      case "MINA_CHEFE_ATIVO":
        return copy.bossActive;
      case "MINA_SEM_CHEFE":
        return copy.noBoss;
      case "MINA_PROFUNDIDADE_MAXIMA":
        return copy.maxDepth;
      case "MINA_MARCO_NAO_ALCANCADO":
        return copy.milestoneLocked;
      case "EXPERIENCIA_ORCAMENTO_ESGOTADO":
        return copy.budget;
      default:
        if (error.status === 401 || error.status === 403) return copy.unauthorized;
        return copy.generic;
    }
  }
  return copy.generic;
}
