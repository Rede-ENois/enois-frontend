import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { DiscoveryEnvelope } from "@/types/application/cooperative-network/discovery-envelope";
import type { DiscoveryLogEntryBody } from "@/types/application/cooperative-network/discovery-log-entry-body";
import type { DiscoveryMessageBody } from "@/types/application/cooperative-network/discovery-message-body";
import type { DiscoveryMessageType } from "@/types/application/cooperative-network/discovery-message-type";
import type { SignedDiscoveryEntry } from "@/types/application/cooperative-network/signed-discovery-entry";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";
import { sha256Base64Url } from "../execution/sha256";
import {
  canonicalPublicJwk,
  signDevicePayload,
  thumbprintOf,
  verifyDeviceSignature,
} from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Protocolo fechado da descoberta distribuída (etapa I), transportado como quadro opaco no canal
 * lógico `discovery`. O log de cada dispositivo é uma sequência versionada de entradas assinadas
 * pela própria chave P-256; o id de cada entrada é o SHA-256 do corpo canônico e nunca muda.
 * Não há consenso nem blockchain: divergências são resolvidas por regras determinísticas locais.
 */
export const DISCOVERY_PROTOCOL = "enois-discovery:v1";
export const DISCOVERY_ENVELOPE_VERSION = 1;
export const MAX_DISCOVERY_MESSAGE_CHARS = 48 * 1024;
export const DISCOVERY_MESSAGE_TTL_MS = 60_000;
export const DISCOVERY_MAX_MESSAGE_TTL_MS = 120_000;
export const DISCOVERY_CLOCK_SKEW_MS = 120_000;
export const DISCOVERY_DEFAULT_ANNOUNCE_TTL_MS = 24 * 60 * 60 * 1000;
export const DISCOVERY_MAX_ANNOUNCE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_DISCOVERY_ENTRIES_PER_MESSAGE = 16;
export const DISCOVERY_MAX_VERSION = 2_147_483_647;

const NODE_ID_PATTERN = /^[A-Za-z0-9_.:-]{3,80}$/;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;
const THUMBPRINT_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ENTRY_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{86}$/;
const COORDINATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const RUNTIME_VERSION_PATTERN = /^[A-Za-z0-9._:+-]{1,64}$/;
const CAPABILITY_KEYS: Array<keyof BrowserCapabilities> = [
  "webCrypto",
  "indexedDb",
  "opfs",
  "webRtc",
  "webWorker",
  "wasm",
];
const ENTRY_KEYS = ["body", "id", "signature"];
const BODY_KEYS = [
  "protocol",
  "nodeId",
  "version",
  "kind",
  "displayName",
  "publicKey",
  "keyThumbprint",
  "capabilities",
  "runtimeVersion",
  "issuedAt",
  "expiresAt",
];
const PUBLIC_JWK_KEYS = ["kty", "crv", "x", "y"];
const MESSAGE_TYPES: DiscoveryMessageType[] = ["ANNOUNCE", "LOG_REQUEST", "LOG"];
const MESSAGE_BODY_KEYS = [
  "type",
  "requestId",
  "fromNodeId",
  "toNodeId",
  "issuedAt",
  "expiresAt",
  "entries",
];
const ENVELOPE_KEYS = ["v", "protocol", "body", "signature"];

function error(code: string, message: string): never {
  throw new CooperativeNetworkError(code, message);
}

function invalid(message: string): never {
  error("DISCOVERY_MESSAGE_INVALID", message);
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

function normalizeCoordinate(value: unknown): string | null {
  if (typeof value !== "string" || !COORDINATE_PATTERN.test(value)) return null;
  try {
    const bytes = base64UrlDecode(value);
    return bytes.byteLength === 32 ? base64UrlEncode(bytes) : null;
  } catch {
    return null;
  }
}

function validatePublicJwk(value: unknown): BrowserPublicJwk {
  if (!isPlainObject(value) || !hasExactKeys(value, PUBLIC_JWK_KEYS)) {
    error("DISCOVERY_ENTRY_INVALID", "Chave pública fora do contrato P-256.");
  }
  if (value.kty !== "EC" || value.crv !== "P-256") {
    error("DISCOVERY_ENTRY_INVALID", "Chave pública precisa ser EC P-256.");
  }
  const x = normalizeCoordinate(value.x);
  const y = normalizeCoordinate(value.y);
  if (!x || !y) error("DISCOVERY_ENTRY_INVALID", "Coordenadas da chave pública inválidas.");
  return { kty: "EC", crv: "P-256", x, y };
}

function validateCapabilities(value: unknown): Partial<BrowserCapabilities> {
  if (!isPlainObject(value)) error("DISCOVERY_ENTRY_INVALID", "Capacidades fora do contrato.");
  const result: Partial<BrowserCapabilities> = {};
  for (const [key, flag] of Object.entries(value)) {
    if (!(CAPABILITY_KEYS as string[]).includes(key) || typeof flag !== "boolean") {
      error("DISCOVERY_ENTRY_INVALID", "Capacidade desconhecida ou fora do tipo booleano.");
    }
  }
  for (const key of CAPABILITY_KEYS) {
    if (Object.hasOwn(value, key)) result[key] = value[key] as boolean;
  }
  return result;
}

function canonicalCapabilities(
  capabilities: Partial<BrowserCapabilities> | null,
): Record<string, boolean> | null {
  if (!capabilities) return null;
  const result: Record<string, boolean> = {};
  for (const key of CAPABILITY_KEYS) {
    if (capabilities[key] !== undefined) result[key] = capabilities[key] as boolean;
  }
  return result;
}

/** Corpo em ordem fixa: assinatura e id são sempre calculados sobre esta forma canônica. */
function canonicalBody(body: DiscoveryLogEntryBody): Record<string, unknown> {
  return {
    protocol: DISCOVERY_PROTOCOL,
    nodeId: body.nodeId,
    version: body.version,
    kind: body.kind,
    displayName: body.displayName,
    publicKey: body.publicKey
      ? {
          crv: body.publicKey.crv,
          kty: body.publicKey.kty,
          x: body.publicKey.x,
          y: body.publicKey.y,
        }
      : null,
    keyThumbprint: body.keyThumbprint,
    capabilities: canonicalCapabilities(body.capabilities),
    runtimeVersion: body.runtimeVersion,
    issuedAt: body.issuedAt,
    expiresAt: body.expiresAt,
  };
}

function canonicalEntry(entry: SignedDiscoveryEntry): Record<string, unknown> {
  return { body: canonicalBody(entry.body), id: entry.id, signature: entry.signature };
}

export function discoveryEntrySigningPayload(body: DiscoveryLogEntryBody): string {
  return `${DISCOVERY_PROTOCOL}\n${JSON.stringify(canonicalBody(body))}`;
}

export async function discoveryEntryId(body: DiscoveryLogEntryBody): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(canonicalBody(body)));
  return sha256Base64Url(bytes);
}

export function validateDiscoveryEntryBody(value: unknown): DiscoveryLogEntryBody {
  if (!isPlainObject(value) || !hasExactKeys(value, BODY_KEYS)) {
    error("DISCOVERY_ENTRY_INVALID", "Corpo da entrada de descoberta fora do contrato.");
  }
  if (value.protocol !== DISCOVERY_PROTOCOL) {
    error("DISCOVERY_ENTRY_INVALID", "Protocolo de entrada de descoberta desconhecido.");
  }
  if (typeof value.nodeId !== "string" || !NODE_ID_PATTERN.test(value.nodeId)) {
    error("DISCOVERY_ENTRY_INVALID", "nodeId inválido na entrada de descoberta.");
  }
  if (!isInt(value.version) || value.version < 1 || value.version > DISCOVERY_MAX_VERSION) {
    error("DISCOVERY_ENTRY_INVALID", "Versão da entrada de descoberta fora da faixa.");
  }
  if (value.kind !== "ANNOUNCE" && value.kind !== "REVOKE") {
    error("DISCOVERY_ENTRY_INVALID", "Tipo de entrada de descoberta desconhecido.");
  }
  if (!isInt(value.issuedAt) || value.issuedAt <= 0) {
    error("DISCOVERY_ENTRY_INVALID", "issuedAt inválido na entrada de descoberta.");
  }
  if (value.kind === "REVOKE") {
    const clean =
      value.displayName === null &&
      value.publicKey === null &&
      value.keyThumbprint === null &&
      value.capabilities === null &&
      value.runtimeVersion === null &&
      value.expiresAt === null;
    if (!clean) error("DISCOVERY_ENTRY_INVALID", "REVOKE não carrega dados de anúncio.");
    return {
      protocol: DISCOVERY_PROTOCOL,
      nodeId: value.nodeId,
      version: value.version,
      kind: "REVOKE",
      displayName: null,
      publicKey: null,
      keyThumbprint: null,
      capabilities: null,
      runtimeVersion: null,
      issuedAt: value.issuedAt,
      expiresAt: null,
    };
  }
  if (
    typeof value.displayName !== "string" ||
    value.displayName.length < 1 ||
    value.displayName.length > 120
  ) {
    error("DISCOVERY_ENTRY_INVALID", "displayName inválido na entrada de descoberta.");
  }
  const publicKey = validatePublicJwk(value.publicKey);
  if (typeof value.keyThumbprint !== "string" || !THUMBPRINT_PATTERN.test(value.keyThumbprint)) {
    error("DISCOVERY_ENTRY_INVALID", "keyThumbprint inválido na entrada de descoberta.");
  }
  const capabilities = validateCapabilities(value.capabilities);
  if (
    typeof value.runtimeVersion !== "string" ||
    !RUNTIME_VERSION_PATTERN.test(value.runtimeVersion)
  ) {
    error("DISCOVERY_ENTRY_INVALID", "runtimeVersion inválido na entrada de descoberta.");
  }
  if (
    !isInt(value.expiresAt) ||
    value.expiresAt <= value.issuedAt ||
    value.expiresAt - value.issuedAt > DISCOVERY_MAX_ANNOUNCE_TTL_MS
  ) {
    error("DISCOVERY_ENTRY_INVALID", "Validade do anúncio fora do limite permitido.");
  }
  return {
    protocol: DISCOVERY_PROTOCOL,
    nodeId: value.nodeId,
    version: value.version,
    kind: "ANNOUNCE",
    displayName: value.displayName,
    publicKey,
    keyThumbprint: value.keyThumbprint,
    capabilities,
    runtimeVersion: value.runtimeVersion,
    issuedAt: value.issuedAt,
    expiresAt: value.expiresAt,
  };
}

export function validateSignedDiscoveryEntryShape(value: unknown): SignedDiscoveryEntry {
  if (!isPlainObject(value) || !hasExactKeys(value, ENTRY_KEYS)) {
    error("DISCOVERY_ENTRY_INVALID", "Entrada assinada de descoberta fora do contrato.");
  }
  if (typeof value.id !== "string" || !ENTRY_ID_PATTERN.test(value.id)) {
    error("DISCOVERY_ENTRY_INVALID", "id imutável da entrada de descoberta inválido.");
  }
  if (typeof value.signature !== "string" || !SIGNATURE_PATTERN.test(value.signature)) {
    error("DISCOVERY_ENTRY_INVALID", "Assinatura da entrada de descoberta inválida.");
  }
  return {
    body: validateDiscoveryEntryBody(value.body),
    id: value.id,
    signature: value.signature,
  };
}

export async function createSignedDiscoveryEntry(input: {
  privateKey: CryptoKey;
  nodeId: string;
  version: number;
  kind: DiscoveryLogEntryBody["kind"];
  issuedAt: number;
  expiresAt?: number;
  displayName?: string;
  publicKey?: BrowserPublicJwk;
  keyThumbprint?: string;
  capabilities?: Partial<BrowserCapabilities>;
  runtimeVersion?: string;
}): Promise<SignedDiscoveryEntry> {
  const announce = input.kind === "ANNOUNCE";
  const body = validateDiscoveryEntryBody({
    protocol: DISCOVERY_PROTOCOL,
    nodeId: input.nodeId,
    version: input.version,
    kind: input.kind,
    displayName: announce ? input.displayName : null,
    publicKey: announce ? input.publicKey : null,
    keyThumbprint: announce ? input.keyThumbprint : null,
    capabilities: announce ? (input.capabilities ?? null) : null,
    runtimeVersion: announce ? input.runtimeVersion : null,
    issuedAt: input.issuedAt,
    expiresAt: announce
      ? (input.expiresAt ?? input.issuedAt + DISCOVERY_DEFAULT_ANNOUNCE_TTL_MS)
      : null,
  });
  const id = await discoveryEntryId(body);
  const signature = await signDevicePayload(input.privateKey, discoveryEntrySigningPayload(body));
  const entry: SignedDiscoveryEntry = { body, id, signature };
  if (JSON.stringify(entry).length > 2048) {
    error("DISCOVERY_ENTRY_INVALID", "Entrada de descoberta grande demais.");
  }
  return entry;
}

/**
 * Confere uma entrada assinada contra a chave pública confiável do autor (diretório/sessão/cache
 * de confiança), nunca contra uma chave enviada dentro da própria entrada.
 */
export async function verifySignedDiscoveryEntry(
  raw: unknown,
  expected: { nodeId: string; trustedJwk: BrowserPublicJwk; now: number },
): Promise<SignedDiscoveryEntry> {
  const entry = validateSignedDiscoveryEntryShape(raw);
  const body = entry.body;
  if (body.nodeId !== expected.nodeId) {
    error("DISCOVERY_ENTRY_INVALID", "Entrada de descoberta de outro autor.");
  }
  let trustedThumbprint: string;
  try {
    trustedThumbprint = await thumbprintOf(expected.trustedJwk);
  } catch {
    error("DISCOVERY_ENTRY_INVALID", "Chave pública confiável inválida.");
  }
  if (body.kind === "ANNOUNCE") {
    if (body.keyThumbprint !== trustedThumbprint) {
      error("DISCOVERY_KEY_MISMATCH", "Anúncio não corresponde à chave confiável do dispositivo.");
    }
    let declaredThumbprint: string;
    try {
      declaredThumbprint = await thumbprintOf(body.publicKey!);
    } catch {
      error("DISCOVERY_ENTRY_INVALID", "Chave pública do anúncio inválida.");
    }
    if (declaredThumbprint !== trustedThumbprint) {
      error("DISCOVERY_KEY_MISMATCH", "Anúncio declara chave diferente da chave confiável.");
    }
  }
  const expectedId = await discoveryEntryId(body);
  if (expectedId !== entry.id) {
    error("DISCOVERY_ENTRY_ID_MISMATCH", "id da entrada não corresponde ao corpo assinado.");
  }
  const valid = await verifyDeviceSignature(
    expected.trustedJwk,
    discoveryEntrySigningPayload(body),
    entry.signature,
  );
  if (!valid) {
    error("DISCOVERY_SIGNATURE_INVALID", "Assinatura da entrada de descoberta inválida.");
  }
  if (body.expiresAt !== null && body.expiresAt <= expected.now) {
    error("DISCOVERY_ENTRY_EXPIRED", "Anúncio de descoberta expirado.");
  }
  if (body.issuedAt > expected.now + DISCOVERY_CLOCK_SKEW_MS) {
    error("DISCOVERY_ENTRY_INVALID", "Entrada de descoberta emitida no futuro.");
  }
  return entry;
}

function canonicalMessageBody(body: DiscoveryMessageBody): Record<string, unknown> {
  return {
    type: body.type,
    requestId: body.requestId,
    fromNodeId: body.fromNodeId,
    toNodeId: body.toNodeId,
    issuedAt: body.issuedAt,
    expiresAt: body.expiresAt,
    entries: body.entries.map(canonicalEntry),
  };
}

export function discoveryMessageSigningPayload(body: DiscoveryMessageBody): string {
  return `${DISCOVERY_PROTOCOL}\n${JSON.stringify(canonicalMessageBody(body))}`;
}

export function validateDiscoveryMessageBody(value: unknown): DiscoveryMessageBody {
  if (!isPlainObject(value) || !hasExactKeys(value, MESSAGE_BODY_KEYS)) {
    invalid("Corpo da mensagem de descoberta fora do contrato.");
  }
  if (typeof value.type !== "string" || !(MESSAGE_TYPES as string[]).includes(value.type)) {
    invalid("Tipo de mensagem de descoberta desconhecido.");
  }
  const type = value.type as DiscoveryMessageType;
  if (typeof value.requestId !== "string" || !REQUEST_ID_PATTERN.test(value.requestId)) {
    invalid("requestId inválido na mensagem de descoberta.");
  }
  if (
    typeof value.fromNodeId !== "string" ||
    typeof value.toNodeId !== "string" ||
    !NODE_ID_PATTERN.test(value.fromNodeId) ||
    !NODE_ID_PATTERN.test(value.toNodeId) ||
    value.fromNodeId === value.toNodeId
  ) {
    invalid("Origem/destino inválidos na mensagem de descoberta.");
  }
  if (!isInt(value.issuedAt) || value.issuedAt <= 0 || !isInt(value.expiresAt)) {
    invalid("Validade inválida na mensagem de descoberta.");
  }
  if (!Array.isArray(value.entries) || value.entries.length > MAX_DISCOVERY_ENTRIES_PER_MESSAGE) {
    invalid("Entradas da mensagem de descoberta fora do limite.");
  }
  const entries = value.entries.map(validateSignedDiscoveryEntryShape);
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    invalid("Mensagem de descoberta com entradas repetidas.");
  }
  if (type === "ANNOUNCE") {
    if (entries.length !== 1 || entries[0].body.nodeId !== value.fromNodeId) {
      invalid("ANNOUNCE precisa conter exatamente o anúncio do remetente.");
    }
  }
  if (type === "LOG_REQUEST" && entries.length !== 0) {
    invalid("LOG_REQUEST não carrega entradas.");
  }
  return {
    type,
    requestId: value.requestId,
    fromNodeId: value.fromNodeId,
    toNodeId: value.toNodeId,
    issuedAt: value.issuedAt,
    expiresAt: value.expiresAt,
    entries,
  };
}

export function parseDiscoveryEnvelope(raw: string): DiscoveryEnvelope {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_DISCOVERY_MESSAGE_CHARS) {
    invalid("Mensagem de descoberta vazia ou grande demais.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    invalid("Mensagem de descoberta não é JSON válido.");
  }
  if (
    !isPlainObject(parsed) ||
    !hasExactKeys(parsed, ENVELOPE_KEYS) ||
    parsed.v !== DISCOVERY_ENVELOPE_VERSION ||
    parsed.protocol !== DISCOVERY_PROTOCOL
  ) {
    invalid("Envelope de descoberta desconhecido.");
  }
  if (typeof parsed.signature !== "string" || !SIGNATURE_PATTERN.test(parsed.signature)) {
    invalid("Assinatura do envelope de descoberta ausente.");
  }
  return {
    v: DISCOVERY_ENVELOPE_VERSION,
    protocol: DISCOVERY_PROTOCOL,
    body: validateDiscoveryMessageBody(parsed.body),
    signature: parsed.signature,
  };
}

export async function createSignedDiscoveryMessage(input: {
  privateKey: CryptoKey;
  type: DiscoveryMessageType;
  requestId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt?: number;
  entries?: SignedDiscoveryEntry[];
}): Promise<string> {
  const body = validateDiscoveryMessageBody({
    type: input.type,
    requestId: input.requestId,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt ?? input.issuedAt + DISCOVERY_MESSAGE_TTL_MS,
    entries: input.entries ?? [],
  });
  const signature = await signDevicePayload(input.privateKey, discoveryMessageSigningPayload(body));
  const raw = JSON.stringify({
    v: DISCOVERY_ENVELOPE_VERSION,
    protocol: DISCOVERY_PROTOCOL,
    body,
    signature,
  });
  if (raw.length > MAX_DISCOVERY_MESSAGE_CHARS) {
    error("DISCOVERY_MESSAGE_TOO_LARGE", "Mensagem de descoberta grande demais para o canal.");
  }
  return raw;
}

export async function verifyDiscoveryEnvelope(
  envelope: DiscoveryEnvelope,
  expected: {
    peerJwk: BrowserPublicJwk;
    fromNodeId: string;
    toNodeId: string;
    nowMs: number;
  },
): Promise<DiscoveryMessageBody> {
  const body = envelope.body;
  if (body.fromNodeId !== expected.fromNodeId || body.toNodeId !== expected.toNodeId) {
    invalid("Origem ou destino do envelope não confere com a sessão P2P.");
  }
  if (
    body.expiresAt <= body.issuedAt ||
    body.expiresAt - body.issuedAt > DISCOVERY_MAX_MESSAGE_TTL_MS
  ) {
    invalid("TTL da mensagem de descoberta fora do limite.");
  }
  if (body.expiresAt <= expected.nowMs) {
    error("DISCOVERY_MESSAGE_EXPIRED", "Mensagem de descoberta expirada.");
  }
  if (body.issuedAt > expected.nowMs + DISCOVERY_CLOCK_SKEW_MS) {
    invalid("Mensagem de descoberta emitida no futuro.");
  }
  const valid = await verifyDeviceSignature(
    expected.peerJwk,
    discoveryMessageSigningPayload(body),
    envelope.signature,
  );
  if (!valid) {
    error("DISCOVERY_SIGNATURE_INVALID", "Assinatura do envelope de descoberta inválida.");
  }
  return body;
}

/** Normaliza a chave pública de um par confiável para comparação por thumbprint. */
export function normalizeDiscoveryPublicJwk(value: unknown): BrowserPublicJwk | null {
  try {
    return validatePublicJwk(value);
  } catch {
    return null;
  }
}

/** Converte um JWK validado para a forma canônica da RFC 7638 antes de calcular o thumbprint. */
export function canonicalDiscoveryPublicKey(jwk: BrowserPublicJwk): string {
  return canonicalPublicJwk(jwk);
}
