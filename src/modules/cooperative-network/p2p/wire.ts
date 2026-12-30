import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { PeerChannel } from "@/types/application/cooperative-network/peer-channel";

import { base64UrlEncode } from "../encoding/base64url";
import { signDevicePayload, thumbprintOf, verifyDeviceSignature } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

export const P2P_PROTOCOL_NAME = "enois-p2p:v1";
export const P2P_PROTOCOL_VERSION = 1;
export const MAX_WIRE_CHARS = 96 * 1024;
export const MAX_FRAME_PAYLOAD_CHARS = 64 * 1024;
export const HANDSHAKE_MAX_SKEW_MS = 120_000;

const PEER_CHANNELS: PeerChannel[] = ["control", "execution", "storage", "discovery", "continuity"];
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function isPeerChannel(value: unknown): value is PeerChannel {
  return typeof value === "string" && (PEER_CHANNELS as string[]).includes(value);
}

function randomToken(bytes: number): string {
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject?.getRandomValues) {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para gerar identificadores da sessão P2P.",
    );
  }
  const buffer = new Uint8Array(bytes);
  cryptoObject.getRandomValues(buffer);
  return base64UrlEncode(buffer);
}

/** Identificador opaco de sessão P2P no formato aceito pelo Control Plane (16–64 base64url). */
export function randomSessionId(): string {
  return `sess_${randomToken(18)}`;
}

export function randomNonce(): string {
  const nonce = randomToken(18);
  if (!NONCE_PATTERN.test(nonce)) {
    throw new CooperativeNetworkError("CRYPTO_UNAVAILABLE", "Nonce P2P fora do contrato.");
  }
  return nonce;
}

export function isSessionId(value: string): boolean {
  return SESSION_ID_PATTERN.test(value);
}

/**
 * Payload canônico do handshake mútuo P2P. Amarra protocolo, sessão, os dois dispositivos,
 * thumbprint da chave, nonce e instante — assinado com a chave P-256 do dispositivo.
 */
export function canonicalHandshakePayload(input: {
  sessionId: string;
  fromNodeId: string;
  toNodeId: string;
  keyThumbprint: string;
  nonce: string;
  issuedAt: number;
}): string {
  return [
    P2P_PROTOCOL_NAME,
    `sessionId=${input.sessionId}`,
    `fromNodeId=${input.fromNodeId}`,
    `toNodeId=${input.toNodeId}`,
    `keyThumbprint=${input.keyThumbprint}`,
    `protocol=${P2P_PROTOCOL_VERSION}`,
    `nonce=${input.nonce}`,
    `issuedAt=${input.issuedAt}`,
  ].join("\n");
}

export async function createHelloMessage(input: {
  sessionId: string;
  fromNodeId: string;
  toNodeId: string;
  keyThumbprint: string;
  privateKey: CryptoKey;
  nonce: string;
  issuedAt: number;
}): Promise<string> {
  const signature = await signDevicePayload(
    input.privateKey,
    canonicalHandshakePayload({
      sessionId: input.sessionId,
      fromNodeId: input.fromNodeId,
      toNodeId: input.toNodeId,
      keyThumbprint: input.keyThumbprint,
      nonce: input.nonce,
      issuedAt: input.issuedAt,
    }),
  );
  return JSON.stringify({
    v: P2P_PROTOCOL_VERSION,
    type: "HELLO",
    protocol: P2P_PROTOCOL_NAME,
    sessionId: input.sessionId,
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    keyThumbprint: input.keyThumbprint,
    nonce: input.nonce,
    issuedAt: input.issuedAt,
    signature,
  });
}

/** Faz o parse de uma mensagem de transporte e recusa JSON inválido ou grande demais. */
export function parseWireObject(raw: string): Record<string, unknown> {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_WIRE_CHARS) {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Mensagem P2P fora do limite.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Mensagem P2P não é JSON válido.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Mensagem P2P deve ser um objeto.");
  }
  return parsed as Record<string, unknown>;
}

export async function verifyHelloObject(
  record: Record<string, unknown>,
  expected: {
    sessionId: string;
    localNodeId: string;
    peerNodeId: string;
    peerJwk: BrowserPublicJwk;
    peerThumbprint: string;
  },
  nowMs: number,
): Promise<{ nonce: string }> {
  if (
    record.v !== P2P_PROTOCOL_VERSION ||
    record.type !== "HELLO" ||
    record.protocol !== P2P_PROTOCOL_NAME
  ) {
    throw new CooperativeNetworkError("PEER_HANDSHAKE_INVALID", "Handshake P2P desconhecido.");
  }
  const { sessionId, fromNodeId, toNodeId, keyThumbprint, nonce, issuedAt, signature } = record;
  if (
    sessionId !== expected.sessionId ||
    fromNodeId !== expected.peerNodeId ||
    toNodeId !== expected.localNodeId ||
    typeof keyThumbprint !== "string" ||
    typeof nonce !== "string" ||
    !NONCE_PATTERN.test(nonce) ||
    typeof issuedAt !== "number" ||
    !Number.isFinite(issuedAt) ||
    typeof signature !== "string" ||
    !signature
  ) {
    throw new CooperativeNetworkError(
      "PEER_HANDSHAKE_INVALID",
      "Handshake P2P com campos inválidos ou fora da sessão.",
    );
  }
  if (keyThumbprint !== expected.peerThumbprint) {
    throw new CooperativeNetworkError(
      "PEER_NOT_AUTHORIZED",
      "O par apresentou uma chave diferente da autorizada no diretório.",
    );
  }
  if (Math.abs(nowMs - issuedAt) > HANDSHAKE_MAX_SKEW_MS) {
    throw new CooperativeNetworkError(
      "PEER_HANDSHAKE_INVALID",
      "Handshake P2P expirado ou futuro.",
    );
  }
  const computed = await thumbprintOf(expected.peerJwk);
  if (computed !== expected.peerThumbprint) {
    throw new CooperativeNetworkError(
      "PEER_NOT_AUTHORIZED",
      "Chave pública do diretório não corresponde ao thumbprint autorizado.",
    );
  }
  const payload = canonicalHandshakePayload({
    sessionId: expected.sessionId,
    fromNodeId: expected.peerNodeId,
    toNodeId: expected.localNodeId,
    keyThumbprint: expected.peerThumbprint,
    nonce,
    issuedAt,
  });
  const valid = await verifyDeviceSignature(expected.peerJwk, payload, signature);
  if (!valid) {
    throw new CooperativeNetworkError(
      "PEER_NOT_AUTHORIZED",
      "Assinatura do handshake P2P não confere com a chave autorizada do par.",
    );
  }
  return { nonce };
}

export function encodeFrame(channel: PeerChannel, payload: string): string {
  if (!isPeerChannel(channel)) {
    throw new CooperativeNetworkError("PEER_CHANNEL_INVALID", "Canal P2P fora da allowlist.");
  }
  if (typeof payload !== "string") {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Payload do quadro P2P inválido.");
  }
  if (payload.length > MAX_FRAME_PAYLOAD_CHARS) {
    throw new CooperativeNetworkError("PEER_FRAME_TOO_LARGE", "Quadro P2P grande demais.");
  }
  return JSON.stringify({
    v: P2P_PROTOCOL_VERSION,
    type: "FRAME",
    channel,
    payload,
  });
}

export function decodeFrameObject(record: Record<string, unknown>): {
  channel: PeerChannel;
  payload: string;
} {
  if (record.v !== P2P_PROTOCOL_VERSION || record.type !== "FRAME") {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Quadro P2P desconhecido.");
  }
  if (!isPeerChannel(record.channel)) {
    throw new CooperativeNetworkError("PEER_CHANNEL_INVALID", "Canal P2P fora da allowlist.");
  }
  if (typeof record.payload !== "string") {
    throw new CooperativeNetworkError("PEER_FRAME_INVALID", "Quadro P2P sem payload textual.");
  }
  if (record.payload.length > MAX_FRAME_PAYLOAD_CHARS) {
    throw new CooperativeNetworkError("PEER_FRAME_TOO_LARGE", "Quadro P2P grande demais.");
  }
  return { channel: record.channel, payload: record.payload };
}
