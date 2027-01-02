import { texts } from "@/texts";

import { ApiError } from "@/lib/api-client";

/** Traduz os códigos do backend da loja cosmética para a mensagem da tela. */
export function lojaErrorMessage(error: unknown): string {
  const copy = texts.experiencias.loja.errors;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "INSUFFICIENT_SPARKS":
        return copy.insufficient;
      case "EXPERIENCIA_COSMETICO_DESCONHECIDO":
        return copy.unknown;
      default:
        if (error.status === 401 || error.status === 403) return copy.unauthorized;
        return copy.generic;
    }
  }
  return copy.generic;
}
