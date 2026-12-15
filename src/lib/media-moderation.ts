import { ApiError } from "@/lib/api-client";

/**
 * O arquivo foi barrado por conteúdo impróprio (não por tipo nem por falha de verificação).
 * É o único caso em que a tela abre a lição de bons modos: nos outros o arquivo só fica
 * bloqueado, porque não houve violação de regra para explicar.
 */
export function isProhibitedContent(error: unknown): boolean {
  return error instanceof ApiError && error.code === "IMAGE_CONTENT_NOT_ALLOWED";
}

/**
 * Falha de rede no envio do anexo: o navegador não chegou a falar com o servidor (ou a conexão caiu
 * no meio). Não é a moderação nem o arquivo, então o anexo pode tentar de novo no mesmo lugar — e o
 * aviso não pode culpar a imagem por uma queda de rede (#1406).
 */
export function isNetworkFailure(error: unknown): boolean {
  return error instanceof ApiError && (error.code === "NETWORK_ERROR" || error.status === 0);
}
