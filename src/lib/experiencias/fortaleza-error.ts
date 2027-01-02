import { texts } from "@/texts";

import { ApiError } from "@/lib/api-client";

/** Traduz os códigos do backend da Última Fortaleza para a mensagem da tela. */
export function fortalezaActionErrorMessage(error: unknown): string {
  const copy = texts.experiencias.fortaleza.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "EXPERIENCIA_ESTADO_CONFLITO":
        return copy.conflict;
      case "FORTALEZA_PARTIDA_ATIVA":
        return copy.activeMatch;
      case "FORTALEZA_SEM_PARTIDA":
        return copy.noMatch;
      case "FORTALEZA_MAPA_DESCONHECIDO":
        return copy.unknownMap;
      case "FORTALEZA_DIFICULDADE_DESCONHECIDA":
        return copy.unknownDifficulty;
      case "FORTALEZA_POSICAO_INVALIDA":
        return copy.invalidPosition;
      case "FORTALEZA_LIMITE_TORRES":
        return copy.towerLimit;
      case "FORTALEZA_OURO_INSUFICIENTE":
        return copy.insufficientGold;
      case "FORTALEZA_TORRE_DESCONHECIDA":
        return copy.unknownTower;
      case "FORTALEZA_TORRE_NAO_ENCONTRADA":
        return copy.towerNotFound;
      case "FORTALEZA_TORRE_NIVEL_MAXIMO":
        return copy.towerMaxLevel;
      case "FORTALEZA_TORRE_SEM_NIVEL":
        return copy.towerNeedsMaxLevel;
      case "FORTALEZA_TORRE_JA_ESPECIALIZADA":
        return copy.towerAlreadySpecialized;
      case "FORTALEZA_ESPECIALIZACAO_DESCONHECIDA":
        return copy.unknownSpec;
      case "FORTALEZA_ENTRADA_INVALIDA":
        return copy.invalidEntry;
      case "FORTALEZA_ENTRADA_NAO_CONFIRMADA":
        return copy.entryNotConfirmed;
      case "FORTALEZA_FAISCAS_INSUFICIENTES":
        return copy.insufficientSparks;
      case "FORTALEZA_DESAFIO_SEM_ENTRADA":
        return copy.challengeNoEntry;
      case "FORTALEZA_DESAFIO_NAO_VENCIDO":
        return copy.challengeNotWon;
      case "FORTALEZA_CONQUISTA_NAO_ALCANCADA":
        return copy.achievementLocked;
      case "EXPERIENCIA_ORCAMENTO_ESGOTADO":
        return copy.budget;
      default:
        if (error.status === 401 || error.status === 403) return copy.unauthorized;
        return copy.generic;
    }
  }
  return copy.generic;
}
