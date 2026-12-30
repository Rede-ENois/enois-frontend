import type { BrowserChallengePurpose } from "@/types/application/cooperative-network/browser-challenge-purpose";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";

export { base64UrlDecode, base64UrlEncode };

/**
 * Identidade criptográfica do dispositivo BROWSER (Etapa B).
 *
 * A chave é ECDSA P-256 gerada com WebCrypto e `extractable = false` no par: a privada nasce não
 * exportável e fica só no IndexedDB do navegador; a pública é exportada em JWK canônico (sem `d`)
 * e o thumbprint é o JWK Thumbprint da RFC 7638 — a mesma conta que o backend faz. A assinatura
 * sai no formato P1363 (r||s de 64 bytes) em base64url sem padding, exatamente o que
 * `SHA256withECDSAinP1363Format` do Control Plane verifica.
 */

const COORDINATE_BYTES = 32;
const SIGNATURE_BYTES = 64;
const CHALLENGE_VERSION = "enois-browser-node:v1";

function subtle(): SubtleCrypto {
  const value = globalThis.crypto?.subtle;
  if (!value) {
    throw new Error("WebCrypto indisponível neste navegador.");
  }
  return value;
}

function normalizeCoordinate(value: string): string {
  const bytes = base64UrlDecode(value);
  if (bytes.length !== COORDINATE_BYTES) {
    throw new Error("Coordenada da chave do dispositivo fora do tamanho P-256.");
  }
  return base64UrlEncode(bytes);
}

/** JWK público canônico: só kty/crv/x/y, membros em ordem lexicográfica (RFC 7638 §3.2). */
export function canonicalPublicJwk(jwk: BrowserPublicJwk): string {
  return `{"crv":"P-256","kty":"EC","x":"${normalizeCoordinate(jwk.x)}","y":"${normalizeCoordinate(jwk.y)}"}`;
}

export async function thumbprintOf(jwk: BrowserPublicJwk): Promise<string> {
  const digest = await subtle().digest(
    "SHA-256",
    new TextEncoder().encode(canonicalPublicJwk(jwk)),
  );
  return base64UrlEncode(new Uint8Array(digest));
}

export async function generateDeviceKey(): Promise<GeneratedDeviceKey> {
  const crypto = subtle();
  // extractable = false: a chave privada não pode ser exportada; a pública continua exportável por
  // especificação do WebCrypto para pares ECDSA.
  const pair = await crypto.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
    "verify",
  ]);
  const exported = await crypto.exportKey("jwk", pair.publicKey);
  if (exported.kty !== "EC" || exported.crv !== "P-256" || !exported.x || !exported.y) {
    throw new Error("WebCrypto devolveu uma chave pública fora do contrato P-256.");
  }
  const publicJwk: BrowserPublicJwk = {
    kty: "EC",
    crv: "P-256",
    x: normalizeCoordinate(exported.x),
    y: normalizeCoordinate(exported.y),
  };
  const thumbprint = await thumbprintOf(publicJwk);
  return { privateKey: pair.privateKey, publicKey: pair.publicKey, publicJwk, thumbprint };
}

/**
 * Payload canônico do desafio. Reproduz byte a byte o formato de
 * `BrowserNodeService.canonicalChallengePayload` no backend; em operação normal o runtime assina
 * o campo `payload` devolvido pelo desafio, e esta função existe para testes e diagnóstico.
 */
export function canonicalChallengePayload(input: {
  purpose: BrowserChallengePurpose;
  challengeId: string;
  nonce: string;
  keyThumbprint: string;
  nodeId: string | null;
  expiresAt: string;
}): string {
  return [
    CHALLENGE_VERSION,
    `purpose=${input.purpose}`,
    `challengeId=${input.challengeId}`,
    `nonce=${input.nonce}`,
    `keyThumbprint=${input.keyThumbprint}`,
    `nodeId=${input.nodeId ?? ""}`,
    `expiresAt=${input.expiresAt}`,
  ].join("\n");
}

export async function signChallengePayload(
  privateKey: CryptoKey,
  payload: string,
): Promise<string> {
  const signature = await subtle().sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(payload),
  );
  const bytes = new Uint8Array(signature);
  if (bytes.length !== SIGNATURE_BYTES) {
    throw new Error("Assinatura ECDSA fora do formato P1363 esperado.");
  }
  return base64UrlEncode(bytes);
}

/** Assinatura P1363 genérica com a chave do dispositivo (handshake P2P da etapa F). */
export function signDevicePayload(privateKey: CryptoKey, payload: string): Promise<string> {
  return signChallengePayload(privateKey, payload);
}

/** Verifica uma assinatura P1363 de outro dispositivo com o JWK público P-256. */
export async function verifyDeviceSignature(
  publicJwk: BrowserPublicJwk,
  payload: string,
  signature: string,
): Promise<boolean> {
  let signatureBytes: Uint8Array<ArrayBuffer>;
  try {
    signatureBytes = base64UrlDecode(signature);
  } catch {
    return false;
  }
  if (signatureBytes.length !== SIGNATURE_BYTES) return false;
  try {
    const key = await subtle().importKey(
      "jwk",
      {
        kty: "EC",
        crv: "P-256",
        x: normalizeCoordinate(publicJwk.x),
        y: normalizeCoordinate(publicJwk.y),
        ext: true,
      },
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    return await subtle().verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      signatureBytes,
      new TextEncoder().encode(payload),
    );
  } catch {
    return false;
  }
}
