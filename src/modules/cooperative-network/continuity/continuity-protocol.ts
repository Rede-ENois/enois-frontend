import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { ContinuityEnvelope } from "@/types/application/cooperative-network/continuity-envelope";
import type { ContinuityMessageBody } from "@/types/application/cooperative-network/continuity-message-body";
import type { ContinuityMessageType } from "@/types/application/cooperative-network/continuity-message-type";

import { isPeerShareablePath } from "@/lib/offline-cache";

import { signDevicePayload, verifyDeviceSignature } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Protocolo fechado do cache público entre pares (continuidade da navegação offline), transportado
 * no canal lógico `continuity`. Só trafega respostas JSON públicas já permitidas
 * (`isPeerShareablePath`): perfil público e feed público. Dados da conta, notificações, rede,
 * mensagens e comunidades nunca entram no protocolo — no pedido nem na resposta.
 */
export const CONTINUITY_PROTOCOL = "enois-cache:v1";
export const CONTINUITY_ENVELOPE_VERSION = 1;
export const MAX_CONTINUITY_MESSAGE_CHARS = 48 * 1024;
export const MAX_CONTINUITY_BODY_CHARS = 32_000;
export const CONTINUITY_MESSAGE_TTL_MS = 60_000;
export const CONTINUITY_MAX_MESSAGE_TTL_MS = 120_000;
export const CONTINUITY_CLOCK_SKEW_MS = 120_000;

const NODE_ID_PATTERN = /^[A-Za-z0-9_.:-]{3,80}$/;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{86}$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;
const MESSAGE_TYPES: ContinuityMessageType[] = ["CACHE_REQUEST", "CACHE_RESPONSE"];
const STATUSES: string[] = ["OK", "MISSING", "FAILED"];
const BODY_KEYS = [
  "type",
  "requestId",
  "fromNodeId",
  "toNodeId",
  "issuedAt",
  "expiresAt",
  "path",
  "status",
  "bodyText",
  "errorCode",
];
const ENVELOPE_KEYS = ["v", "protocol", "body", "signature"];

function invalid(message: string): never {
  throw new CooperativeNetworkError("CONTINUITY_MESSAGE_INVALID", message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, keys: string[]): boolean {
  const own = Object.keys(record);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(record, key));
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function validatePath(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 512 ||
    !value.startsWith("/") ||
    hasControlCharacters(value)
  ) {
    invalid("Path inválido na mensagem de continuidade.");
  }
  if (!isPeerShareablePath(value)) {
    throw new CooperativeNetworkError(
      "CONTINUITY_PATH_FORBIDDEN",
      "Somente rotas públicas do cache offline podem ser compartilhadas entre pares.",
    );
  }
  return value;
}

function validateBodyText(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_CONTINUITY_BODY_CHARS) {
    invalid("Corpo da resposta de continuidade ausente ou grande demais.");
  }
  try {
    JSON.parse(value);
  } catch {
    invalid("Corpo da resposta de continuidade não é JSON válido.");
  }
  return value;
}

function canonicalBody(body: ContinuityMessageBody): Record<string, unknown> {
  return {
    type: body.type,
    requestId: body.requestId,
    fromNodeId: body.fromNodeId,
    toNodeId: body.toNodeId,
    issuedAt: body.issuedAt,
    expiresAt: body.expiresAt,
    path: body.path,
    status: body.status,
    bodyText: body.bodyText,
    errorCode: body.errorCode,
  };
}

export function validateContinuityMessageBody(value: unknown): ContinuityMessageBody {
  if (!isPlainObject(value) || !hasExactKeys(value, BODY_KEYS)) {
    invalid("Corpo da mensagem de continuidade fora do contrato.");
  }
  if (typeof value.type !== "string" || !(MESSAGE_TYPES as string[]).includes(value.type)) {
    invalid("Tipo de mensagem de continuidade desconhecido.");
  }
  const type = value.type as ContinuityMessageType;
  if (typeof value.requestId !== "string" || !REQUEST_ID_PATTERN.test(value.requestId)) {
    invalid("requestId inválido na mensagem de continuidade.");
  }
  if (
    typeof value.fromNodeId !== "string" ||
    typeof value.toNodeId !== "string" ||
    !NODE_ID_PATTERN.test(value.fromNodeId) ||
    !NODE_ID_PATTERN.test(value.toNodeId) ||
    value.fromNodeId === value.toNodeId
  ) {
    invalid("Origem/destino inválidos na mensagem de continuidade.");
  }
  if (!isInt(value.issuedAt) || value.issuedAt <= 0 || !isInt(value.expiresAt)) {
    invalid("Validade inválida na mensagem de continuidade.");
  }
  const path = validatePath(value.path);
  if (type === "CACHE_REQUEST") {
    if (value.status !== null || value.bodyText !== null || value.errorCode !== null) {
      invalid("CACHE_REQUEST não carrega resposta.");
    }
    return {
      type,
      requestId: value.requestId,
      fromNodeId: value.fromNodeId,
      toNodeId: value.toNodeId,
      issuedAt: value.issuedAt,
      expiresAt: value.expiresAt,
      path,
      status: null,
      bodyText: null,
      errorCode: null,
    };
  }
  if (typeof value.status !== "string" || !(STATUSES as string[]).includes(value.status)) {
    invalid("Status de resposta de continuidade inválido.");
  }
  const status = value.status as ContinuityMessageBody["status"];
  if (status === "OK") {
    if (value.errorCode !== null) invalid("Resposta OK de continuidade com erro.");
    return {
      type,
      requestId: value.requestId,
      fromNodeId: value.fromNodeId,
      toNodeId: value.toNodeId,
      issuedAt: value.issuedAt,
      expiresAt: value.expiresAt,
      path,
      status,
      bodyText: validateBodyText(value.bodyText),
      errorCode: null,
    };
  }
  if (value.bodyText !== null) invalid("Resposta sem corpo de continuidade carrega dados.");
  if (status === "MISSING") {
    if (value.errorCode !== null) invalid("Resposta MISSING de continuidade com erro.");
  } else if (typeof value.errorCode !== "string" || !ERROR_CODE_PATTERN.test(value.errorCode)) {
    invalid("Resposta FAILED de continuidade sem errorCode válido.");
  }
  return {
    type,
    requestId: value.requestId,
    fromNodeId: value.fromNodeId,
    toNodeId: value.toNodeId,
    issuedAt: value.issuedAt,
    expiresAt: value.expiresAt,
    path,
    status,
    bodyText: null,
    errorCode: status === "FAILED" ? (value.errorCode as string) : null,
  };
}

export function continuitySigningPayload(body: ContinuityMessageBody): string {
  return `${CONTINUITY_PROTOCOL}\n${JSON.stringify(canonicalBody(body))}`;
}

export function parseContinuityEnvelope(raw: string): ContinuityEnvelope {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_CONTINUITY_MESSAGE_CHARS) {
    invalid("Mensagem de continuidade vazia ou grande demais.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    invalid("Mensagem de continuidade não é JSON válido.");
  }
  if (
    !isPlainObject(parsed) ||
    !hasExactKeys(parsed, ENVELOPE_KEYS) ||
    parsed.v !== CONTINUITY_ENVELOPE_VERSION ||
    parsed.protocol !== CONTINUITY_PROTOCOL
  ) {
    invalid("Envelope de continuidade desconhecido.");
  }
  if (typeof parsed.signature !== "string" || !SIGNATURE_PATTERN.test(parsed.signature)) {
    invalid("Assinatura do envelope de continuidade ausente.");
  }
  return {
    v: CONTINUITY_ENVELOPE_VERSION,
    protocol: CONTINUITY_PROTOCOL,
    body: validateContinuityMessageBody(parsed.body),
    signature: parsed.signature,
  };
}

export async function createSignedContinuityMessage(input: {
  privateKey: CryptoKey;
  type: ContinuityMessageType;
  requestId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt?: number;
  path: string;
  status?: ContinuityMessageBody["status"];
  bodyText?: string | null;
  errorCode?: string | null;
}): Promise<string> {
  const body = validateContinuityMessageBody({
    type: input.type,
    requestId: input.requestId,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt ?? input.issuedAt + CONTINUITY_MESSAGE_TTL_MS,
    path: input.path,
    status: input.status ?? null,
    bodyText: input.bodyText ?? null,
    errorCode: input.errorCode ?? null,
  });
  const signature = await signDevicePayload(input.privateKey, continuitySigningPayload(body));
  const raw = JSON.stringify({
    v: CONTINUITY_ENVELOPE_VERSION,
    protocol: CONTINUITY_PROTOCOL,
    body,
    signature,
  });
  if (raw.length > MAX_CONTINUITY_MESSAGE_CHARS) {
    throw new CooperativeNetworkError(
      "CONTINUITY_MESSAGE_TOO_LARGE",
      "Mensagem de continuidade grande demais para o canal P2P.",
    );
  }
  return raw;
}

export async function verifyContinuityEnvelope(
  envelope: ContinuityEnvelope,
  expected: {
    peerJwk: BrowserPublicJwk;
    fromNodeId: string;
    toNodeId: string;
    nowMs: number;
  },
): Promise<ContinuityMessageBody> {
  const body = envelope.body;
  if (body.fromNodeId !== expected.fromNodeId || body.toNodeId !== expected.toNodeId) {
    invalid("Origem ou destino do envelope de continuidade não confere com a sessão P2P.");
  }
  if (
    body.expiresAt <= body.issuedAt ||
    body.expiresAt - body.issuedAt > CONTINUITY_MAX_MESSAGE_TTL_MS
  ) {
    invalid("TTL da mensagem de continuidade fora do limite.");
  }
  if (body.expiresAt <= expected.nowMs) {
    throw new CooperativeNetworkError(
      "CONTINUITY_MESSAGE_EXPIRED",
      "Mensagem de continuidade expirada.",
    );
  }
  if (body.issuedAt > expected.nowMs + CONTINUITY_CLOCK_SKEW_MS) {
    invalid("Mensagem de continuidade emitida no futuro.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    continuitySigningPayload(body),
    envelope.signature,
  );
  if (!valid) {
    throw new CooperativeNetworkError(
      "CONTINUITY_SIGNATURE_INVALID",
      "Assinatura do envelope de continuidade inválida.",
    );
  }
  return body;
}
