import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserStorageEnvelope } from "@/types/application/cooperative-network/browser-storage-envelope";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStorageMessage } from "@/types/application/cooperative-network/browser-storage-message";

import { base64UrlDecode } from "../encoding/base64url";
import { signDevicePayload, verifyDeviceSignature } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { MAX_FRAGMENT_BYTES, MAX_FRAGMENT_CIPHERTEXT_BYTES } from "./fragment-crypto";

export const STORAGE_PROTOCOL_NAME = "enois-storage:v1";
export const STORAGE_PROTOCOL_VERSION = 1;
export const MAX_STORAGE_MESSAGE_CHARS = 60 * 1024;
export const MAX_STORAGE_TTL_MS = 120_000;
export const STORAGE_CLOCK_SKEW_MS = 120_000;
export const MAX_FRAGMENT_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_INVENTORY_ENTRIES = 100;
export const MAX_CIPHERTEXT_BASE64_CHARS = Math.ceil(MAX_FRAGMENT_CIPHERTEXT_BYTES / 3) * 4;

const ID_PATTERN = /^[A-Za-z0-9_-]{16,80}$/;
const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{3,80}$/;
const FRAGMENT_ID_PATTERN = /^[A-Za-z0-9_-]{16,80}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;
const MESSAGE_TYPES = [
  "PUT",
  "ACK",
  "GET",
  "DATA",
  "DELETE",
  "DELETE_ACK",
  "INVENTORY",
  "INVENTORY_RESULT",
] as const;
const STATUSES = ["STORED", "FAILED", "OK", "RELEASED"] as const;
const RESPONSE_TYPES = new Set(["ACK", "DATA", "DELETE_ACK", "INVENTORY_RESULT"]);
const MANIFEST_KEYS = [
  "fragmentId",
  "ownerNodeId",
  "digestBase64Url",
  "byteLength",
  "ivBase64Url",
  "cipher",
  "createdAt",
  "expiresAt",
];
const BODY_KEYS = [
  "type",
  "requestId",
  "fromNodeId",
  "toNodeId",
  "issuedAt",
  "expiresAt",
  "fragmentId",
  "manifest",
  "ciphertextBase64Url",
  "status",
  "errorCode",
  "fragments",
];

function invalid(message: string): never {
  throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(record);
  return (
    actual.length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(record, key))
  );
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isBase64Url(value: unknown, maxChars: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxChars &&
    BASE64URL_PATTERN.test(value)
  );
}

function canonicalManifest(manifest: BrowserStorageManifest): Record<string, unknown> {
  return {
    fragmentId: manifest.fragmentId,
    ownerNodeId: manifest.ownerNodeId,
    digestBase64Url: manifest.digestBase64Url,
    byteLength: manifest.byteLength,
    ivBase64Url: manifest.ivBase64Url,
    cipher: manifest.cipher,
    createdAt: manifest.createdAt,
    expiresAt: manifest.expiresAt,
  };
}

function canonicalBody(message: BrowserStorageMessage): Record<string, unknown> {
  return {
    type: message.type,
    requestId: message.requestId,
    fromNodeId: message.fromNodeId,
    toNodeId: message.toNodeId,
    issuedAt: message.issuedAt,
    expiresAt: message.expiresAt,
    fragmentId: message.fragmentId,
    manifest: message.manifest ? canonicalManifest(message.manifest) : null,
    ciphertextBase64Url: message.ciphertextBase64Url,
    status: message.status,
    errorCode: message.errorCode,
    fragments: message.fragments ? message.fragments.map(canonicalManifest) : null,
  };
}

export function storageSigningPayload(message: BrowserStorageMessage): string {
  return `${STORAGE_PROTOCOL_NAME}\n${JSON.stringify(canonicalBody(message))}`;
}

export function isStorageResponseType(type: BrowserStorageMessage["type"]): boolean {
  return RESPONSE_TYPES.has(type);
}

export function validateStorageManifest(value: unknown): BrowserStorageManifest {
  if (!isPlainObject(value) || !hasExactKeys(value, MANIFEST_KEYS)) {
    invalid("Manifesto de fragmento fora do contrato.");
  }
  const fragmentId = value.fragmentId;
  const ownerNodeId = value.ownerNodeId;
  const digestBase64Url = value.digestBase64Url;
  const byteLength = value.byteLength;
  const ivBase64Url = value.ivBase64Url;
  const cipher = value.cipher;
  const createdAt = value.createdAt;
  const expiresAt = value.expiresAt;
  if (typeof fragmentId !== "string" || !FRAGMENT_ID_PATTERN.test(fragmentId)) {
    invalid("fragmentId inválido no manifesto.");
  }
  if (typeof ownerNodeId !== "string" || !NODE_ID_PATTERN.test(ownerNodeId)) {
    invalid("ownerNodeId inválido no manifesto.");
  }
  if (!isBase64Url(digestBase64Url, 64)) invalid("Digest do manifesto inválido.");
  let digestBytes = 0;
  try {
    digestBytes = base64UrlDecode(digestBase64Url).byteLength;
  } catch {
    invalid("Digest do manifesto não decodifica.");
  }
  if (digestBytes !== 32) invalid("Digest do manifesto não é SHA-256.");
  if (!isInt(byteLength) || byteLength < 16 || byteLength > MAX_FRAGMENT_CIPHERTEXT_BYTES) {
    invalid("Tamanho do fragmento fora do limite.");
  }
  if (!isBase64Url(ivBase64Url, 32)) invalid("IV do manifesto inválido.");
  let ivBytes = 0;
  try {
    ivBytes = base64UrlDecode(ivBase64Url).byteLength;
  } catch {
    invalid("IV do manifesto não decodifica.");
  }
  if (ivBytes !== 12) invalid("IV do manifesto fora do tamanho AES-GCM.");
  if (cipher !== "AES-GCM") invalid("Cifra do manifesto não suportada.");
  if (!isInt(createdAt) || createdAt <= 0) invalid("createdAt inválido no manifesto.");
  if (!isInt(expiresAt) || expiresAt <= createdAt) invalid("expiresAt inválido no manifesto.");
  if (expiresAt - createdAt > MAX_FRAGMENT_TTL_MS) invalid("TTL do fragmento acima do máximo.");
  return {
    fragmentId,
    ownerNodeId,
    digestBase64Url,
    byteLength,
    ivBase64Url,
    cipher,
    createdAt,
    expiresAt,
  };
}

function validateBody(raw: unknown): BrowserStorageMessage {
  if (!isPlainObject(raw) || !hasExactKeys(raw, BODY_KEYS)) {
    invalid("Corpo de mensagem de armazenamento fora do contrato.");
  }
  if (typeof raw.type !== "string" || !(MESSAGE_TYPES as readonly string[]).includes(raw.type)) {
    invalid("Tipo de mensagem de armazenamento desconhecido.");
  }
  const type = raw.type as BrowserStorageMessage["type"];
  if (typeof raw.requestId !== "string" || !ID_PATTERN.test(raw.requestId)) {
    invalid("requestId inválido.");
  }
  if (
    typeof raw.fromNodeId !== "string" ||
    typeof raw.toNodeId !== "string" ||
    !NODE_ID_PATTERN.test(raw.fromNodeId) ||
    !NODE_ID_PATTERN.test(raw.toNodeId) ||
    raw.fromNodeId === raw.toNodeId
  ) {
    invalid("Origem/destino inválidos.");
  }
  if (!isInt(raw.issuedAt) || raw.issuedAt <= 0 || !isInt(raw.expiresAt)) {
    invalid("Validade da mensagem inválida.");
  }
  if (
    raw.fragmentId !== null &&
    (typeof raw.fragmentId !== "string" || !FRAGMENT_ID_PATTERN.test(raw.fragmentId))
  ) {
    invalid("fragmentId da mensagem inválido.");
  }
  if (
    raw.ciphertextBase64Url !== null &&
    !isBase64Url(raw.ciphertextBase64Url, MAX_CIPHERTEXT_BASE64_CHARS)
  ) {
    invalid("Ciphertext da mensagem inválido ou grande demais.");
  }
  if (
    raw.status !== null &&
    (typeof raw.status !== "string" || !(STATUSES as readonly string[]).includes(raw.status))
  ) {
    invalid("Status da mensagem inválido.");
  }
  if (
    raw.errorCode !== null &&
    (typeof raw.errorCode !== "string" || !ERROR_CODE_PATTERN.test(raw.errorCode))
  ) {
    invalid("errorCode da mensagem inválido.");
  }
  const manifest = raw.manifest === null ? null : validateStorageManifest(raw.manifest);
  let fragments: BrowserStorageManifest[] | null = null;
  if (raw.fragments !== null) {
    if (!Array.isArray(raw.fragments) || raw.fragments.length > MAX_INVENTORY_ENTRIES) {
      invalid("Inventário de fragmentos inválido ou acima do limite.");
    }
    fragments = raw.fragments.map(validateStorageManifest);
    if (new Set(fragments.map((item) => item.fragmentId)).size !== fragments.length) {
      invalid("Inventário com fragmentos repetidos.");
    }
  }
  const message: BrowserStorageMessage = {
    type,
    requestId: raw.requestId,
    fromNodeId: raw.fromNodeId,
    toNodeId: raw.toNodeId,
    issuedAt: raw.issuedAt,
    expiresAt: raw.expiresAt,
    fragmentId: raw.fragmentId,
    manifest,
    ciphertextBase64Url: raw.ciphertextBase64Url,
    status: raw.status as BrowserStorageMessage["status"],
    errorCode: raw.errorCode,
    fragments,
  };
  validateShape(message);
  return message;
}

function validateShape(message: BrowserStorageMessage): void {
  const failed = message.status === "FAILED";
  const expectClean = (condition: boolean, details: string): void => {
    if (!condition) invalid(details);
  };
  switch (message.type) {
    case "PUT":
      expectClean(message.fragmentId !== null, "PUT sem fragmentId.");
      expectClean(message.manifest !== null, "PUT sem manifesto.");
      expectClean(message.ciphertextBase64Url !== null, "PUT sem ciphertext.");
      expectClean(message.status === null && message.errorCode === null, "PUT não tem status.");
      expectClean(message.fragments === null, "PUT não tem inventário.");
      expectClean(message.manifest!.ownerNodeId === message.fromNodeId, "PUT de fragmento alheio.");
      expectClean(
        message.manifest!.fragmentId === message.fragmentId,
        "PUT com manifesto de outro fragmento.",
      );
      break;
    case "ACK":
      expectClean(message.fragmentId !== null, "ACK sem fragmentId.");
      expectClean(
        message.manifest === null && message.ciphertextBase64Url === null,
        "ACK não carrega dados.",
      );
      expectClean(message.fragments === null, "ACK não carrega inventário.");
      expectClean(
        message.status === "STORED" || message.status === "FAILED",
        "ACK com status inválido.",
      );
      expectClean(failed === (message.errorCode !== null), "ACK com errorCode incoerente.");
      break;
    case "GET":
      expectClean(message.fragmentId !== null, "GET sem fragmentId.");
      expectClean(
        message.manifest === null && message.ciphertextBase64Url === null,
        "GET não carrega dados.",
      );
      expectClean(
        message.status === null && message.errorCode === null && message.fragments === null,
        "GET com campos extras.",
      );
      break;
    case "DATA":
      expectClean(message.fragmentId !== null, "DATA sem fragmentId.");
      expectClean(message.fragments === null, "DATA não carrega inventário.");
      expectClean(
        message.status === "OK" || message.status === "FAILED",
        "DATA com status inválido.",
      );
      if (message.status === "OK") {
        expectClean(
          message.manifest !== null && message.ciphertextBase64Url !== null,
          "DATA OK sem fragmento.",
        );
        expectClean(message.errorCode === null, "DATA OK com erro.");
        expectClean(
          message.manifest!.fragmentId === message.fragmentId,
          "DATA com manifesto divergente.",
        );
        expectClean(
          message.manifest!.ownerNodeId === message.toNodeId,
          "DATA de fragmento de outro dono.",
        );
      } else {
        expectClean(
          message.manifest === null && message.ciphertextBase64Url === null,
          "DATA de erro com dados.",
        );
        expectClean(message.errorCode !== null, "DATA de erro sem código.");
      }
      break;
    case "DELETE":
      expectClean(message.fragmentId !== null, "DELETE sem fragmentId.");
      expectClean(
        message.manifest === null &&
          message.ciphertextBase64Url === null &&
          message.status === null,
        "DELETE com campos extras.",
      );
      expectClean(
        message.errorCode === null && message.fragments === null,
        "DELETE com campos extras.",
      );
      break;
    case "DELETE_ACK":
      expectClean(message.fragmentId !== null, "DELETE_ACK sem fragmentId.");
      expectClean(
        message.manifest === null && message.ciphertextBase64Url === null,
        "DELETE_ACK com dados.",
      );
      expectClean(message.fragments === null, "DELETE_ACK com inventário.");
      expectClean(
        message.status === "RELEASED" || message.status === "FAILED",
        "DELETE_ACK inválido.",
      );
      expectClean(failed === (message.errorCode !== null), "DELETE_ACK com errorCode incoerente.");
      break;
    case "INVENTORY":
      expectClean(
        message.fragmentId === null &&
          message.manifest === null &&
          message.ciphertextBase64Url === null &&
          message.status === null &&
          message.errorCode === null &&
          message.fragments === null,
        "INVENTORY com campos extras.",
      );
      break;
    case "INVENTORY_RESULT":
      expectClean(
        message.fragmentId === null &&
          message.manifest === null &&
          message.ciphertextBase64Url === null,
        "INVENTORY_RESULT com dados.",
      );
      expectClean(
        message.status === "OK" || message.status === "FAILED",
        "INVENTORY_RESULT com status inválido.",
      );
      if (message.status === "OK") {
        expectClean(
          message.fragments !== null && message.errorCode === null,
          "INVENTORY_RESULT OK incoerente.",
        );
        expectClean(
          (message.fragments ?? []).every((item) => item.ownerNodeId === message.toNodeId),
          "INVENTORY_RESULT com fragmento de outro dono.",
        );
      } else {
        expectClean(
          message.fragments === null && message.errorCode !== null,
          "INVENTORY_RESULT de erro incoerente.",
        );
      }
      break;
  }
}

export function parseStorageEnvelope(raw: string): BrowserStorageEnvelope {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_STORAGE_MESSAGE_CHARS) {
    invalid("Mensagem de armazenamento vazia ou grande demais.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    invalid("Mensagem de armazenamento não é JSON válido.");
  }
  if (!isPlainObject(parsed)) invalid("Envelope de armazenamento deve ser objeto.");
  if (
    Object.keys(parsed).length !== 4 ||
    parsed.v !== STORAGE_PROTOCOL_VERSION ||
    parsed.protocol !== STORAGE_PROTOCOL_NAME
  ) {
    invalid("Envelope de armazenamento desconhecido.");
  }
  if (!isBase64Url(parsed.signature, 128)) invalid("Assinatura do envelope ausente.");
  return {
    v: STORAGE_PROTOCOL_VERSION,
    protocol: STORAGE_PROTOCOL_NAME,
    body: validateBody(parsed.body),
    signature: parsed.signature,
  };
}

export function signStorageEnvelope(
  message: BrowserStorageMessage,
  privateKey: CryptoKey,
): Promise<BrowserStorageEnvelope> {
  return (async () => {
    const signature = await signDevicePayload(privateKey, storageSigningPayload(message));
    return {
      v: STORAGE_PROTOCOL_VERSION,
      protocol: STORAGE_PROTOCOL_NAME,
      body: message,
      signature,
    };
  })();
}

export async function encodeSignedStorageEnvelope(
  message: BrowserStorageMessage,
  privateKey: CryptoKey,
): Promise<string> {
  return JSON.stringify(await signStorageEnvelope(message, privateKey));
}

export async function verifyStorageEnvelope(
  envelope: BrowserStorageEnvelope,
  expected: {
    peerJwk: BrowserPublicJwk;
    fromNodeId: string;
    toNodeId: string;
    nowMs: number;
  },
): Promise<BrowserStorageMessage> {
  const body = envelope.body;
  if (body.fromNodeId !== expected.fromNodeId || body.toNodeId !== expected.toNodeId) {
    throw new CooperativeNetworkError(
      "STORAGE_MESSAGE_INVALID",
      "Origem ou destino do envelope não confere com a sessão P2P.",
    );
  }
  if (body.expiresAt <= body.issuedAt || body.expiresAt - body.issuedAt > MAX_STORAGE_TTL_MS) {
    throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "TTL da mensagem fora do limite.");
  }
  if (body.expiresAt <= expected.nowMs) {
    throw new CooperativeNetworkError(
      "STORAGE_MESSAGE_EXPIRED",
      "Mensagem de armazenamento expirada.",
    );
  }
  if (body.issuedAt > expected.nowMs + STORAGE_CLOCK_SKEW_MS) {
    throw new CooperativeNetworkError("STORAGE_MESSAGE_INVALID", "Mensagem emitida no futuro.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    storageSigningPayload(body),
    envelope.signature,
  );
  if (!valid) {
    throw new CooperativeNetworkError(
      "STORAGE_SIGNATURE_INVALID",
      "Assinatura do envelope de armazenamento inválida.",
    );
  }
  if (body.manifest && body.manifest.expiresAt <= expected.nowMs) {
    throw new CooperativeNetworkError(
      "STORAGE_FRAGMENT_EXPIRED",
      "Fragmento do envelope expirado.",
    );
  }
  return body;
}
