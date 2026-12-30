import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserRemoteTaskStatus } from "@/types/application/cooperative-network/browser-remote-task-status";
import type { BrowserTaskKind } from "@/types/application/cooperative-network/browser-task-kind";
import type { BrowserTaskResult } from "@/types/application/cooperative-network/browser-task-result";

import { isBrowserTaskKind } from "../execution/task-contract";
import { signDevicePayload, verifyDeviceSignature } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Protocolo fechado das tarefas cooperativas remotas (etapa G), transportado como quadro opaco no
 * canal lógico `execution` da etapa F.
 *
 * <p>Todo pedido, resultado e cancelamento é assinado com a chave P-256 do dispositivo emissor e
 * amarrado aos dois nós, à tarefa, à tentativa e ao prazo. O conteúdo da tarefa é limitado à
 * allowlist tipada do executor local (`SHA256_DIGEST`): nunca há JavaScript nem campo livre.</p>
 */
export const REMOTE_TASK_PROTOCOL = "enois-remote-task:v1";
export const REMOTE_TASK_VERSION = 1;
export const REMOTE_MAX_FRAME_CHARS = 64 * 1024;
export const REMOTE_MAX_INPUT_BYTES = 32 * 1024;
export const REMOTE_MAX_SKEW_MS = 120_000;
export const REMOTE_MAX_LIFETIME_MS = 90_000;
export const REMOTE_RESULT_TTL_MS = 60_000;
export const REMOTE_CANCEL_TTL_MS = 30_000;

const NODE_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const TASK_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/;
const REMOTE_STATUSES: BrowserRemoteTaskStatus[] = [
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "TIMED_OUT",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, keys: string[]): boolean {
  const own = Object.keys(record);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(record, key));
}

function invalid(message: string): CooperativeNetworkError {
  return new CooperativeNetworkError("REMOTE_MESSAGE_INVALID", message);
}

function expired(message: string): CooperativeNetworkError {
  return new CooperativeNetworkError("REMOTE_MESSAGE_EXPIRED", message);
}

function isStatus(value: unknown): value is BrowserRemoteTaskStatus {
  return typeof value === "string" && (REMOTE_STATUSES as string[]).includes(value);
}

function readNodeId(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || !NODE_ID_PATTERN.test(value)) {
    throw invalid(`Campo ${key} fora do contrato remoto.`);
  }
  return value;
}

function readInteger(
  record: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`Campo ${key} fora do intervalo permitido.`);
  }
  return value;
}

function readTimestamp(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw invalid(`Campo ${key} inválido no envelope remoto.`);
  }
  return value;
}

function readSignature(record: Record<string, unknown>, key = "signature"): string {
  const value = record[key];
  if (typeof value !== "string" || value.length < 32 || value.length > 512) {
    throw invalid(`Assinatura ${key} ausente ou fora do contrato.`);
  }
  return value;
}

export function canonicalRemoteTaskPayload(input: {
  taskId: string;
  idempotencyKey: string;
  fromNodeId: string;
  toNodeId: string;
  attempt: number;
  issuedAt: number;
  expiresAt: number;
  kind: BrowserTaskKind;
  dataBase64Url: string;
  timeoutMs: number;
  cpuMs: number;
}): string {
  return [
    REMOTE_TASK_PROTOCOL,
    "type=TASK",
    `taskId=${input.taskId}`,
    `idempotencyKey=${input.idempotencyKey}`,
    `fromNodeId=${input.fromNodeId}`,
    `toNodeId=${input.toNodeId}`,
    `attempt=${input.attempt}`,
    `issuedAt=${input.issuedAt}`,
    `expiresAt=${input.expiresAt}`,
    `kind=${input.kind}`,
    `payload=${input.dataBase64Url}`,
    `timeoutMs=${input.timeoutMs}`,
    `cpuMs=${input.cpuMs}`,
  ].join("\n");
}

export async function createRemoteTaskMessage(input: {
  privateKey: CryptoKey;
  taskId: string;
  idempotencyKey: string;
  fromNodeId: string;
  toNodeId: string;
  attempt: number;
  issuedAt: number;
  expiresAt: number;
  kind: BrowserTaskKind;
  dataBase64Url: string;
  timeoutMs: number;
  cpuMs: number;
}): Promise<string> {
  const signature = await signDevicePayload(input.privateKey, canonicalRemoteTaskPayload(input));
  const raw = JSON.stringify({
    v: REMOTE_TASK_VERSION,
    protocol: REMOTE_TASK_PROTOCOL,
    type: "TASK",
    taskId: input.taskId,
    idempotencyKey: input.idempotencyKey,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    attempt: input.attempt,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt,
    task: {
      kind: input.kind,
      payload: { dataBase64Url: input.dataBase64Url },
    },
    timeoutMs: input.timeoutMs,
    cpuMs: input.cpuMs,
    signature,
  });
  if (raw.length > REMOTE_MAX_FRAME_CHARS) {
    throw new CooperativeNetworkError(
      "REMOTE_TASK_TOO_LARGE",
      "Tarefa remota grande demais para o canal P2P.",
    );
  }
  return raw;
}

/** Lê o envelope comum; JSON inválido, versão/protocolo errados ou quadro grande são rejeitados. */
export function parseRemoteEnvelope(raw: string): Record<string, unknown> {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > REMOTE_MAX_FRAME_CHARS) {
    throw invalid("Mensagem remota fora do limite de tamanho.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw invalid("Mensagem remota não é JSON válido.");
  }
  if (!isRecord(parsed)) throw invalid("Mensagem remota deve ser um objeto.");
  if (parsed.v !== REMOTE_TASK_VERSION || parsed.protocol !== REMOTE_TASK_PROTOCOL) {
    throw invalid("Versão ou protocolo remoto desconhecido.");
  }
  if (parsed.type !== "TASK" && parsed.type !== "RESULT" && parsed.type !== "CANCEL") {
    throw invalid("Tipo de mensagem remota desconhecido.");
  }
  return parsed;
}

function parseTaskRecord(record: Record<string, unknown>) {
  if (
    !hasExactKeys(record, [
      "v",
      "protocol",
      "type",
      "taskId",
      "idempotencyKey",
      "fromNodeId",
      "toNodeId",
      "attempt",
      "issuedAt",
      "expiresAt",
      "task",
      "timeoutMs",
      "cpuMs",
      "signature",
    ]) ||
    record.type !== "TASK"
  ) {
    throw invalid("Pedido remoto com campos fora do contrato.");
  }
  const taskId = record.taskId;
  if (typeof taskId !== "string" || !TASK_ID_PATTERN.test(taskId)) {
    throw invalid("taskId remoto inválido.");
  }
  const idempotencyKey = record.idempotencyKey;
  if (typeof idempotencyKey !== "string" || !IDEMPOTENCY_PATTERN.test(idempotencyKey)) {
    throw invalid("Chave de idempotência remota inválida.");
  }
  const fromNodeId = readNodeId(record, "fromNodeId");
  const toNodeId = readNodeId(record, "toNodeId");
  const attempt = readInteger(record, "attempt", 1, 8);
  const issuedAt = readTimestamp(record, "issuedAt");
  const expiresAt = readTimestamp(record, "expiresAt");
  if (expiresAt <= issuedAt || expiresAt - issuedAt > REMOTE_MAX_LIFETIME_MS) {
    throw invalid("Prazo do pedido remoto fora do contrato.");
  }
  if (!isRecord(record.task) || !hasExactKeys(record.task, ["kind", "payload"])) {
    throw invalid("Tarefa remota sem kind/payload fechados.");
  }
  const kind = record.task.kind;
  if (!isBrowserTaskKind(kind)) {
    throw new CooperativeNetworkError(
      "TASK_KIND_UNSUPPORTED",
      "Tipo de tarefa fora da allowlist do Browser Node.",
    );
  }
  const payload = record.task.payload;
  if (
    !isRecord(payload) ||
    !hasExactKeys(payload, ["dataBase64Url"]) ||
    typeof payload.dataBase64Url !== "string" ||
    !BASE64URL_PATTERN.test(payload.dataBase64Url) ||
    payload.dataBase64Url.length > Math.ceil(REMOTE_MAX_INPUT_BYTES / 3) * 4
  ) {
    throw new CooperativeNetworkError(
      "TASK_PAYLOAD_INVALID",
      "Payload remoto fora do contrato base64url.",
    );
  }
  const timeoutMs = readInteger(record, "timeoutMs", 10, 60_000);
  const cpuMs = readInteger(record, "cpuMs", 1, 60_000);
  const signature = readSignature(record);
  return {
    taskId,
    idempotencyKey,
    fromNodeId,
    toNodeId,
    attempt,
    issuedAt,
    expiresAt,
    kind,
    dataBase64Url: payload.dataBase64Url,
    timeoutMs,
    cpuMs,
    signature,
  };
}

export async function verifyRemoteTaskMessage(
  record: Record<string, unknown>,
  expected: { peerJwk: BrowserPublicJwk; fromNodeId: string; toNodeId: string; nowMs: number },
) {
  const msg = parseTaskRecord(record);
  if (msg.fromNodeId !== expected.fromNodeId || msg.toNodeId !== expected.toNodeId) {
    throw invalid("Pedido remoto destinado a outro dispositivo.");
  }
  if (msg.issuedAt > expected.nowMs + REMOTE_MAX_SKEW_MS) {
    throw invalid("Pedido remoto com instante futuro.");
  }
  if (expected.nowMs > msg.expiresAt) {
    throw expired("Pedido remoto expirado.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    canonicalRemoteTaskPayload({
      taskId: msg.taskId,
      idempotencyKey: msg.idempotencyKey,
      fromNodeId: msg.fromNodeId,
      toNodeId: msg.toNodeId,
      attempt: msg.attempt,
      issuedAt: msg.issuedAt,
      expiresAt: msg.expiresAt,
      kind: msg.kind,
      dataBase64Url: msg.dataBase64Url,
      timeoutMs: msg.timeoutMs,
      cpuMs: msg.cpuMs,
    }),
    msg.signature,
  );
  if (!valid) {
    throw new CooperativeNetworkError(
      "REMOTE_SIGNATURE_INVALID",
      "Assinatura do pedido remoto não confere com a chave do par.",
    );
  }
  return msg;
}

export function canonicalRemoteResultPayload(input: {
  taskId: string;
  fromNodeId: string;
  toNodeId: string;
  attempt: number;
  issuedAt: number;
  expiresAt: number;
  status: BrowserRemoteTaskStatus;
  result: BrowserTaskResult | null;
  errorCode: string | null;
}): string {
  return [
    REMOTE_TASK_PROTOCOL,
    "type=RESULT",
    `taskId=${input.taskId}`,
    `fromNodeId=${input.fromNodeId}`,
    `toNodeId=${input.toNodeId}`,
    `attempt=${input.attempt}`,
    `issuedAt=${input.issuedAt}`,
    `expiresAt=${input.expiresAt}`,
    `status=${input.status}`,
    `kind=${input.result?.kind ?? ""}`,
    `digest=${input.result?.digestBase64Url ?? ""}`,
    `byteLength=${input.result?.byteLength ?? 0}`,
    `errorCode=${input.errorCode ?? ""}`,
  ].join("\n");
}

export async function createRemoteResultMessage(input: {
  privateKey: CryptoKey;
  taskId: string;
  fromNodeId: string;
  toNodeId: string;
  attempt: number;
  issuedAt: number;
  expiresAt: number;
  status: BrowserRemoteTaskStatus;
  result: BrowserTaskResult | null;
  errorCode: string | null;
}): Promise<string> {
  const signature = await signDevicePayload(input.privateKey, canonicalRemoteResultPayload(input));
  return JSON.stringify({
    v: REMOTE_TASK_VERSION,
    protocol: REMOTE_TASK_PROTOCOL,
    type: "RESULT",
    taskId: input.taskId,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    attempt: input.attempt,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt,
    status: input.status,
    result: input.result
      ? {
          kind: input.result.kind,
          digestBase64Url: input.result.digestBase64Url,
          byteLength: input.result.byteLength,
        }
      : null,
    errorCode: input.errorCode,
    signature,
  });
}

function parseResultRecord(record: Record<string, unknown>) {
  if (
    !hasExactKeys(record, [
      "v",
      "protocol",
      "type",
      "taskId",
      "fromNodeId",
      "toNodeId",
      "attempt",
      "issuedAt",
      "expiresAt",
      "status",
      "result",
      "errorCode",
      "signature",
    ]) ||
    record.type !== "RESULT"
  ) {
    throw invalid("Resultado remoto com campos fora do contrato.");
  }
  const taskId = record.taskId;
  if (typeof taskId !== "string" || !TASK_ID_PATTERN.test(taskId)) {
    throw invalid("taskId do resultado remoto inválido.");
  }
  const fromNodeId = readNodeId(record, "fromNodeId");
  const toNodeId = readNodeId(record, "toNodeId");
  const attempt = readInteger(record, "attempt", 1, 8);
  const issuedAt = readTimestamp(record, "issuedAt");
  const expiresAt = readTimestamp(record, "expiresAt");
  if (
    expiresAt <= issuedAt ||
    expiresAt - issuedAt > REMOTE_MAX_LIFETIME_MS + REMOTE_RESULT_TTL_MS
  ) {
    throw invalid("Prazo do resultado remoto fora do contrato.");
  }
  const status = record.status;
  if (!isStatus(status)) throw invalid("Estado do resultado remoto desconhecido.");
  let result: BrowserTaskResult | null = null;
  let errorCode: string | null = null;
  if (status === "SUCCEEDED") {
    if (
      !isRecord(record.result) ||
      !hasExactKeys(record.result, ["kind", "digestBase64Url", "byteLength"]) ||
      !isBrowserTaskKind(record.result.kind) ||
      typeof record.result.digestBase64Url !== "string" ||
      !BASE64URL_PATTERN.test(record.result.digestBase64Url) ||
      typeof record.result.byteLength !== "number" ||
      !Number.isInteger(record.result.byteLength) ||
      record.result.byteLength < 0 ||
      record.errorCode !== null
    ) {
      throw invalid("Resultado remoto bem-sucedido sem resultado válido.");
    }
    result = {
      kind: record.result.kind,
      digestBase64Url: record.result.digestBase64Url,
      byteLength: record.result.byteLength,
    };
  } else {
    const error = record.errorCode;
    if (record.result !== null || typeof error !== "string" || !ERROR_CODE_PATTERN.test(error)) {
      throw invalid("Falha remota sem código de erro fechado.");
    }
    errorCode = error;
  }
  const signature = readSignature(record);
  return {
    taskId,
    fromNodeId,
    toNodeId,
    attempt,
    issuedAt,
    expiresAt,
    status,
    result,
    errorCode,
    signature,
  };
}

export async function verifyRemoteResultMessage(
  record: Record<string, unknown>,
  expected: { peerJwk: BrowserPublicJwk; fromNodeId: string; toNodeId: string; nowMs: number },
) {
  const msg = parseResultRecord(record);
  if (msg.fromNodeId !== expected.fromNodeId || msg.toNodeId !== expected.toNodeId) {
    throw invalid("Resultado remoto emitido por outro dispositivo.");
  }
  if (msg.issuedAt > expected.nowMs + REMOTE_MAX_SKEW_MS) {
    throw invalid("Resultado remoto com instante futuro.");
  }
  if (expected.nowMs > msg.expiresAt + REMOTE_MAX_SKEW_MS) {
    throw expired("Resultado remoto fora da janela aceita.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    canonicalRemoteResultPayload({
      taskId: msg.taskId,
      fromNodeId: msg.fromNodeId,
      toNodeId: msg.toNodeId,
      attempt: msg.attempt,
      issuedAt: msg.issuedAt,
      expiresAt: msg.expiresAt,
      status: msg.status,
      result: msg.result,
      errorCode: msg.errorCode,
    }),
    msg.signature,
  );
  if (!valid) {
    throw new CooperativeNetworkError(
      "REMOTE_SIGNATURE_INVALID",
      "Assinatura do resultado remoto não confere com a chave do par.",
    );
  }
  return msg;
}

export function canonicalRemoteCancelPayload(input: {
  taskId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt: number;
}): string {
  return [
    REMOTE_TASK_PROTOCOL,
    "type=CANCEL",
    `taskId=${input.taskId}`,
    `fromNodeId=${input.fromNodeId}`,
    `toNodeId=${input.toNodeId}`,
    `issuedAt=${input.issuedAt}`,
    `expiresAt=${input.expiresAt}`,
  ].join("\n");
}

export async function createRemoteCancelMessage(input: {
  privateKey: CryptoKey;
  taskId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt: number;
}): Promise<string> {
  const signature = await signDevicePayload(input.privateKey, canonicalRemoteCancelPayload(input));
  return JSON.stringify({
    v: REMOTE_TASK_VERSION,
    protocol: REMOTE_TASK_PROTOCOL,
    type: "CANCEL",
    taskId: input.taskId,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt,
    signature,
  });
}

function parseCancelRecord(record: Record<string, unknown>) {
  if (
    !hasExactKeys(record, [
      "v",
      "protocol",
      "type",
      "taskId",
      "fromNodeId",
      "toNodeId",
      "issuedAt",
      "expiresAt",
      "signature",
    ]) ||
    record.type !== "CANCEL"
  ) {
    throw invalid("Cancelamento remoto com campos fora do contrato.");
  }
  const taskId = record.taskId;
  if (typeof taskId !== "string" || !TASK_ID_PATTERN.test(taskId)) {
    throw invalid("taskId do cancelamento remoto inválido.");
  }
  return {
    taskId,
    fromNodeId: readNodeId(record, "fromNodeId"),
    toNodeId: readNodeId(record, "toNodeId"),
    issuedAt: readTimestamp(record, "issuedAt"),
    expiresAt: readTimestamp(record, "expiresAt"),
    signature: readSignature(record),
  };
}

export async function verifyRemoteCancelMessage(
  record: Record<string, unknown>,
  expected: { peerJwk: BrowserPublicJwk; fromNodeId: string; toNodeId: string; nowMs: number },
) {
  const msg = parseCancelRecord(record);
  if (msg.fromNodeId !== expected.fromNodeId || msg.toNodeId !== expected.toNodeId) {
    throw invalid("Cancelamento remoto destinado a outro dispositivo.");
  }
  if (msg.issuedAt > expected.nowMs + REMOTE_MAX_SKEW_MS) {
    throw invalid("Cancelamento remoto com instante futuro.");
  }
  if (expected.nowMs > msg.expiresAt + REMOTE_MAX_SKEW_MS) {
    throw expired("Cancelamento remoto expirado.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    canonicalRemoteCancelPayload(msg),
    msg.signature,
  );
  if (!valid) {
    throw new CooperativeNetworkError(
      "REMOTE_SIGNATURE_INVALID",
      "Assinatura do cancelamento remoto não confere com a chave do par.",
    );
  }
  return msg;
}

export function isValidRemoteTaskId(value: unknown): value is string {
  return typeof value === "string" && TASK_ID_PATTERN.test(value);
}
