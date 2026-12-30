import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStoredFragment } from "@/types/application/cooperative-network/browser-stored-fragment";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";
import { sha256Base64Url } from "../execution/sha256";
import { CooperativeNetworkError } from "../runtime/cooperative-error";

export const MAX_FRAGMENT_BYTES = 32 * 1024;
export const GCM_TAG_BYTES = 16;
export const MAX_FRAGMENT_CIPHERTEXT_BYTES = MAX_FRAGMENT_BYTES + GCM_TAG_BYTES;
export const FRAGMENT_IV_BYTES = 12;
const FRAGMENT_CIPHER = "AES-GCM";

function subtle(): SubtleCrypto {
  const value = globalThis.crypto?.subtle;
  if (!value) {
    throw new CooperativeNetworkError(
      "CRYPTO_UNAVAILABLE",
      "WebCrypto indisponível para cifrar fragmentos cooperativos.",
    );
  }
  return value;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new Uint8Array(new ArrayBuffer(length));
  const cryptoObject = globalThis.crypto;
  if (!cryptoObject?.getRandomValues) {
    throw new CooperativeNetworkError("CRYPTO_UNAVAILABLE", "Gerador aleatório indisponível.");
  }
  cryptoObject.getRandomValues(buffer);
  return buffer;
}

export function generateFragmentId(): string {
  return `frag_${base64UrlEncode(randomBytes(16))}`;
}

export function generateRequestId(): string {
  return `st_${base64UrlEncode(randomBytes(18))}`;
}

/** Chave AES-GCM 256 não exportável; fica só como handle no store local do dono. */
export function generateStorageKey(): Promise<CryptoKey> {
  return subtle().generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export function storageAad(
  manifest: Pick<BrowserStorageManifest, "ownerNodeId" | "fragmentId" | "createdAt" | "expiresAt">,
): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(
    [
      "enois-fragment:v1",
      `owner=${manifest.ownerNodeId}`,
      `fragment=${manifest.fragmentId}`,
      `createdAt=${manifest.createdAt}`,
      `expiresAt=${manifest.expiresAt}`,
    ].join("\n"),
  );
}

export async function encryptFragment(input: {
  key: CryptoKey;
  ownerNodeId: string;
  fragmentId: string;
  createdAt: number;
  expiresAt: number;
  plaintext: Uint8Array;
}): Promise<{ manifest: BrowserStorageManifest; ciphertextBase64Url: string }> {
  if (input.plaintext.byteLength > MAX_FRAGMENT_BYTES) {
    throw new CooperativeNetworkError(
      "STORAGE_FRAGMENT_TOO_LARGE",
      `Fragmento acima do limite de ${MAX_FRAGMENT_BYTES} bytes.`,
    );
  }
  const iv = randomBytes(FRAGMENT_IV_BYTES);
  const manifest: BrowserStorageManifest = {
    fragmentId: input.fragmentId,
    ownerNodeId: input.ownerNodeId,
    digestBase64Url: "",
    byteLength: 0,
    ivBase64Url: base64UrlEncode(iv),
    cipher: FRAGMENT_CIPHER,
    createdAt: input.createdAt,
    expiresAt: input.expiresAt,
  };
  const plaintext = new Uint8Array(input.plaintext);
  const encrypted = await subtle().encrypt(
    { name: "AES-GCM", iv, additionalData: storageAad(manifest) },
    input.key,
    plaintext,
  );
  const ciphertext = new Uint8Array(encrypted);
  const digest = await sha256Base64Url(ciphertext);
  return {
    manifest: {
      ...manifest,
      digestBase64Url: digest,
      byteLength: ciphertext.byteLength,
    },
    ciphertextBase64Url: base64UrlEncode(ciphertext),
  };
}

/** Confere tamanho e SHA-256 do ciphertext contra o manifesto antes de qualquer uso. */
export function verifyFragmentCiphertext(
  manifest: BrowserStorageManifest,
  ciphertextBase64Url: string,
): Promise<Uint8Array<ArrayBuffer>> {
  return (async () => {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = base64UrlDecode(ciphertextBase64Url);
    } catch {
      throw new CooperativeNetworkError("STORAGE_CORRUPTED", "Ciphertext do fragmento inválido.");
    }
    if (bytes.byteLength < GCM_TAG_BYTES || bytes.byteLength > MAX_FRAGMENT_CIPHERTEXT_BYTES) {
      throw new CooperativeNetworkError(
        "STORAGE_CORRUPTED",
        "Tamanho do fragmento fora do limite.",
      );
    }
    if (bytes.byteLength !== manifest.byteLength) {
      throw new CooperativeNetworkError(
        "STORAGE_CORRUPTED",
        "Tamanho do fragmento diverge do manifesto.",
      );
    }
    const digest = await sha256Base64Url(bytes);
    if (digest !== manifest.digestBase64Url) {
      throw new CooperativeNetworkError(
        "STORAGE_CORRUPTED",
        "SHA-256 do fragmento diverge do manifesto.",
      );
    }
    return bytes;
  })();
}

export async function decryptFragment(
  key: CryptoKey,
  stored: BrowserStoredFragment,
): Promise<Uint8Array> {
  const bytes = await verifyFragmentCiphertext(stored.manifest, stored.ciphertextBase64Url);
  let iv: Uint8Array<ArrayBuffer>;
  try {
    iv = base64UrlDecode(stored.manifest.ivBase64Url);
  } catch {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "IV do fragmento inválido.");
  }
  if (iv.byteLength !== FRAGMENT_IV_BYTES) {
    throw new CooperativeNetworkError("STORAGE_CORRUPTED", "IV do fragmento fora do contrato.");
  }
  try {
    const decrypted = await subtle().decrypt(
      { name: "AES-GCM", iv, additionalData: storageAad(stored.manifest) },
      key,
      bytes,
    );
    if (new Uint8Array(decrypted).byteLength > MAX_FRAGMENT_BYTES) {
      throw new Error("plaintext acima do limite");
    }
    return new Uint8Array(decrypted);
  } catch {
    throw new CooperativeNetworkError(
      "STORAGE_CORRUPTED",
      "Fragmento corrompido ou cifrado com outra chave.",
    );
  }
}
