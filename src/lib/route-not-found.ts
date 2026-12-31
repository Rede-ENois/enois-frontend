import { notFound } from "@tanstack/react-router";

import { ApiError } from "@/lib/api-client";
import { readAuthHint } from "@/lib/auth-hint";

/** 404 da API vira "não encontrado"; qualquer outra falha sobe para o `errorComponent`. */
export function throwNotFoundOn404(error: unknown): never {
  if (isNotFoundError(error)) throw notFound();
  throw error;
}

/**
 * Conteúdo que pode existir só para quem tem sessão (post de comunidade privada, projeto ou jogo
 * ainda não publicado do dono): o SSR não enxerga os cookies da API, então um 404 no servidor com
 * a pista de sessão pode ser só falta de sessão. Com a pista, deixa o cliente buscar de novo com
 * os cookies; sem ela, o 404 é real.
 */
export function throwNotFoundOn404UnlessSessionHint(error: unknown): void {
  if (!isNotFoundError(error)) throw error;
  if (typeof window === "undefined" && readAuthHint()) return;
  throw notFound();
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
