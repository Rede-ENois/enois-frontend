import type { ContinuityMessageType } from "./continuity-message-type";

/**
 * Corpo assinado do envelope `enois-cache:v1`: pedido ou resposta de uma resposta JSON pública
 * (feed público ou perfil público) já guardada no cache offline do par.
 */
export type ContinuityMessageBody = {
  type: ContinuityMessageType;
  requestId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt: number;
  path: string;
  status: "OK" | "MISSING" | "FAILED" | null;
  bodyText: string | null;
  errorCode: string | null;
};
