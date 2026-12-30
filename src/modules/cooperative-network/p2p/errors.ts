import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Normaliza falhas do runtime/API para o erro estável do módulo cooperativo, preservando o
 * código do Control Plane quando existir.
 */
export function toCooperativeError(
  error: unknown,
  fallbackCode: string,
  fallbackMessage: string,
): CooperativeNetworkError {
  if (error instanceof CooperativeNetworkError) return error;
  const details =
    error && typeof error === "object" ? (error as { code?: unknown; message?: unknown }) : {};
  const code =
    typeof details.code === "string" && details.code.trim() ? details.code : fallbackCode;
  const message =
    typeof details.message === "string" && details.message.trim()
      ? details.message
      : fallbackMessage;
  return new CooperativeNetworkError(code, message);
}
