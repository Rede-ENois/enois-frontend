import type { BrowserExecutionPolicy } from "@/types/application/cooperative-network/browser-execution-policy";
import type { BrowserTaskKind } from "@/types/application/cooperative-network/browser-task-kind";
import type { BrowserTaskPayload } from "@/types/application/cooperative-network/browser-task-payload";
import type { BrowserTaskResult } from "@/types/application/cooperative-network/browser-task-result";
import type { BrowserWorkerErrorCode } from "@/types/application/cooperative-network/browser-worker-error-code";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import type { BrowserWorkerResponse } from "@/types/application/cooperative-network/browser-worker-response";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  DEFAULT_EXECUTION_POLICY,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MIN_TASK_CPU_MS,
  MIN_TASK_TIMEOUT_MS,
} from "./execution-policy";

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;
const DIGEST_BYTES = 32;
const WORKER_ERROR_CODES: BrowserWorkerErrorCode[] = [
  "TASK_KIND_UNSUPPORTED",
  "TASK_PAYLOAD_INVALID",
  "CPU_LIMIT",
  "WORKER_FAILED",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(record: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(record).every((key) => allowed.includes(key));
}

export function isBrowserTaskKind(value: unknown): value is BrowserTaskKind {
  return value === "SHA256_DIGEST";
}

export function isWorkerErrorCode(value: unknown): value is BrowserWorkerErrorCode {
  return typeof value === "string" && (WORKER_ERROR_CODES as string[]).includes(value as string);
}

/**
 * Valida e decodifica o payload de uma tarefa. A forma é fechada: só `dataBase64Url`, base64url
 * canônico sem padding, decodificável e que volta idêntico ao texto recebido.
 */
export function decodeTaskPayload(value: unknown): {
  payload: BrowserTaskPayload;
  payloadBytes: number;
  bytes: Uint8Array<ArrayBuffer>;
} {
  if (!isRecord(value) || !hasOnlyKeys(value, ["dataBase64Url"])) {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Payload de tarefa inválido.");
  }
  const dataBase64Url = value.dataBase64Url;
  if (
    typeof dataBase64Url !== "string" ||
    !BASE64URL_PATTERN.test(dataBase64Url) ||
    dataBase64Url.length % 4 === 1
  ) {
    throw new CooperativeNetworkError(
      "TASK_PAYLOAD_INVALID",
      "Payload de tarefa precisa ser base64url canônico sem padding.",
    );
  }
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = base64UrlDecode(dataBase64Url);
  } catch {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Payload de tarefa não decodifica.");
  }
  if (base64UrlEncode(bytes) !== dataBase64Url) {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Payload de tarefa não é canônico.");
  }
  return { payload: { dataBase64Url }, payloadBytes: bytes.byteLength, bytes };
}

/**
 * Valida o pedido de execução e resolve timeout/CPU dentro do teto local. Devolve os valores
 * normalizados; nunca confia no objeto recebido para tamanho, tipo ou limites.
 */
export function validateTaskEnvelope(
  input: unknown,
  policy: BrowserExecutionPolicy,
): {
  idempotencyKey: string;
  kind: BrowserTaskKind;
  payload: BrowserTaskPayload;
  payloadBytes: number;
  timeoutMs: number;
  cpuMs: number;
} {
  if (!isRecord(input) || !hasOnlyKeys(input, ["idempotencyKey", "task", "timeoutMs", "cpuMs"])) {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Pedido de tarefa inválido.");
  }
  const idempotencyKey = input.idempotencyKey;
  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length === 0 ||
    idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH ||
    !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)
  ) {
    throw new CooperativeNetworkError(
      "IDEMPOTENCY_KEY_INVALID",
      "Chave de idempotência precisa ter 1 a 128 caracteres seguros.",
    );
  }
  if (!isRecord(input.task) || !hasOnlyKeys(input.task, ["kind", "payload"])) {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Tarefa sem kind/payload válidos.");
  }
  if (!isBrowserTaskKind(input.task.kind)) {
    throw new CooperativeNetworkError(
      "TASK_KIND_UNSUPPORTED",
      "Tipo de tarefa fora da allowlist do Browser Node.",
    );
  }
  const decoded = decodeTaskPayload(input.task.payload);
  if (decoded.payloadBytes > policy.maxInputBytes) {
    throw new CooperativeNetworkError(
      "TASK_TOO_LARGE",
      `Payload maior que o teto local de ${policy.maxInputBytes} bytes.`,
    );
  }
  let timeoutMs = policy.defaultTimeoutMs;
  if (input.timeoutMs !== undefined) {
    if (
      typeof input.timeoutMs !== "number" ||
      !Number.isInteger(input.timeoutMs) ||
      input.timeoutMs < MIN_TASK_TIMEOUT_MS ||
      input.timeoutMs > policy.maxTimeoutMs
    ) {
      throw new CooperativeNetworkError(
        "TASK_LIMITS_INVALID",
        "Timeout fora do intervalo permitido para este navegador.",
      );
    }
    timeoutMs = input.timeoutMs;
  }
  let cpuMs = Math.min(policy.defaultCpuMs, timeoutMs);
  if (input.cpuMs !== undefined) {
    if (
      typeof input.cpuMs !== "number" ||
      !Number.isInteger(input.cpuMs) ||
      input.cpuMs < MIN_TASK_CPU_MS ||
      input.cpuMs > policy.maxCpuMs ||
      input.cpuMs > timeoutMs
    ) {
      throw new CooperativeNetworkError(
        "TASK_LIMITS_INVALID",
        "Orçamento de CPU fora do intervalo permitido para este navegador.",
      );
    }
    cpuMs = input.cpuMs;
  }
  return {
    idempotencyKey,
    kind: input.task.kind,
    payload: decoded.payload,
    payloadBytes: decoded.payloadBytes,
    timeoutMs,
    cpuMs,
  };
}

/** Valida a resposta de resultado do worker (shape fechado); qualquer desvio é RESULT_INVALID. */
export function validateTaskResult(kind: BrowserTaskKind, value: unknown): BrowserTaskResult {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, ["kind", "digestBase64Url", "byteLength"]) ||
    value.kind !== kind ||
    typeof value.digestBase64Url !== "string" ||
    !BASE64URL_PATTERN.test(value.digestBase64Url) ||
    typeof value.byteLength !== "number" ||
    !Number.isInteger(value.byteLength) ||
    value.byteLength < 0
  ) {
    throw new CooperativeNetworkError("RESULT_INVALID", "Resultado de tarefa fora do contrato.");
  }
  let digestBytes: Uint8Array<ArrayBuffer>;
  try {
    digestBytes = base64UrlDecode(value.digestBase64Url);
  } catch {
    throw new CooperativeNetworkError("RESULT_INVALID", "Digest do resultado não decodifica.");
  }
  if (
    digestBytes.byteLength !== DIGEST_BYTES ||
    base64UrlEncode(digestBytes) !== value.digestBase64Url
  ) {
    throw new CooperativeNetworkError("RESULT_INVALID", "Digest do resultado fora do formato.");
  }
  return {
    kind,
    digestBase64Url: value.digestBase64Url,
    byteLength: value.byteLength,
  };
}

/** Valida a mensagem main → worker; usada pelo worker e pelos testes do protocolo. */
export function validateWorkerRequest(value: unknown): BrowserWorkerRequest {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, ["protocol", "type", "jobId", "kind", "payload", "cpuMs"]) ||
    value.protocol !== 1 ||
    value.type !== "execute" ||
    typeof value.jobId !== "string" ||
    value.jobId.length === 0 ||
    value.jobId.length > MAX_IDEMPOTENCY_KEY_LENGTH ||
    !IDEMPOTENCY_KEY_PATTERN.test(value.jobId) ||
    typeof value.cpuMs !== "number" ||
    !Number.isInteger(value.cpuMs) ||
    value.cpuMs < MIN_TASK_CPU_MS ||
    value.cpuMs > DEFAULT_EXECUTION_POLICY.maxCpuMs
  ) {
    throw new CooperativeNetworkError("TASK_PAYLOAD_INVALID", "Mensagem de execução inválida.");
  }
  if (!isBrowserTaskKind(value.kind)) {
    throw new CooperativeNetworkError(
      "TASK_KIND_UNSUPPORTED",
      "Tipo de tarefa fora da allowlist do worker.",
    );
  }
  const decoded = decodeTaskPayload(value.payload);
  if (decoded.payloadBytes > DEFAULT_EXECUTION_POLICY.maxInputBytes) {
    throw new CooperativeNetworkError("TASK_TOO_LARGE", "Payload do worker grande demais.");
  }
  return {
    protocol: 1,
    type: "execute",
    jobId: value.jobId,
    kind: value.kind,
    payload: decoded.payload,
    cpuMs: value.cpuMs,
  };
}

/** Valida a mensagem worker → main contra o pedido corrente; qualquer desvio é WORKER_ERROR. */
export function validateWorkerResponse(
  value: unknown,
  request: BrowserWorkerRequest,
): BrowserWorkerResponse {
  if (
    !isRecord(value) ||
    value.protocol !== 1 ||
    value.jobId !== request.jobId ||
    (value.type !== "result" && value.type !== "error")
  ) {
    throw new CooperativeNetworkError("WORKER_ERROR", "Resposta do worker fora do protocolo.");
  }
  if (value.type === "error") {
    if (
      !hasOnlyKeys(value, ["protocol", "type", "jobId", "code"]) ||
      !isWorkerErrorCode(value.code)
    ) {
      throw new CooperativeNetworkError("WORKER_ERROR", "Código de erro do worker desconhecido.");
    }
    return { protocol: 1, type: "error", jobId: request.jobId, code: value.code };
  }
  if (!hasOnlyKeys(value, ["protocol", "type", "jobId", "result"])) {
    throw new CooperativeNetworkError("WORKER_ERROR", "Resposta do worker com campos extras.");
  }
  let result: BrowserTaskResult;
  try {
    result = validateTaskResult(request.kind, value.result);
  } catch {
    throw new CooperativeNetworkError("WORKER_ERROR", "Resultado do worker fora do contrato.");
  }
  return { protocol: 1, type: "result", jobId: request.jobId, result };
}
