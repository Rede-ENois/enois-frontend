import { describe, expect, it } from "vitest";

import { base64UrlDecode, base64UrlEncode } from "../encoding/base64url";
import {
  FRAGMENT_IV_BYTES,
  GCM_TAG_BYTES,
  MAX_FRAGMENT_BYTES,
  decryptFragment,
  encryptFragment,
  generateFragmentId,
  generateRequestId,
  generateStorageKey,
  storageAad,
  verifyFragmentCiphertext,
} from "./fragment-crypto";

const OWNER_NODE = "nb_owner_fragment_test";
const CREATED_AT = Date.parse("2026-12-29T12:00:00.000Z");

async function encryptSample(plaintext: Uint8Array) {
  const key = await generateStorageKey();
  const fragmentId = generateFragmentId();
  const encrypted = await encryptFragment({
    key,
    ownerNodeId: OWNER_NODE,
    fragmentId,
    createdAt: CREATED_AT,
    expiresAt: CREATED_AT + 60_000,
    plaintext,
  });
  return { key, fragmentId, encrypted };
}

function flipFirstCharacter(value: string): string {
  return `${value[0] === "A" ? "B" : "A"}${value.slice(1)}`;
}

describe("fragment-crypto (etapa H)", () => {
  it("cifra com AES-GCM 256, produz manifesto com SHA-256 e decifra o mesmo conteúdo", async () => {
    const plaintext = new TextEncoder().encode("fragmento cooperativo do Énóis");
    const { key, fragmentId, encrypted } = await encryptSample(plaintext);

    expect(encrypted.manifest).toMatchObject({
      fragmentId,
      ownerNodeId: OWNER_NODE,
      cipher: "AES-GCM",
      createdAt: CREATED_AT,
      expiresAt: CREATED_AT + 60_000,
    });
    expect(encrypted.manifest.byteLength).toBe(plaintext.byteLength + GCM_TAG_BYTES);
    expect(base64UrlDecode(encrypted.manifest.ivBase64Url).byteLength).toBe(FRAGMENT_IV_BYTES);
    expect(base64UrlDecode(encrypted.manifest.digestBase64Url).byteLength).toBe(32);
    expect(encrypted.ciphertextBase64Url).not.toContain(base64UrlEncode(plaintext));
    expect(JSON.stringify(encrypted)).not.toContain("fragmento cooperativo");

    const bytes = await verifyFragmentCiphertext(encrypted.manifest, encrypted.ciphertextBase64Url);
    expect(bytes.byteLength).toBe(encrypted.manifest.byteLength);

    const decrypted = await decryptFragment(key, encrypted);
    expect([...decrypted]).toEqual([...plaintext]);
  });

  it("aceita fragmento vazio (só a tag GCM) e rejeita plaintext acima de 32 KiB", async () => {
    const empty = await encryptSample(new Uint8Array(0));
    expect(empty.encrypted.manifest.byteLength).toBe(GCM_TAG_BYTES);
    expect((await decryptFragment(empty.key, empty.encrypted)).byteLength).toBe(0);

    const key = await generateStorageKey();
    await expect(
      encryptFragment({
        key,
        ownerNodeId: OWNER_NODE,
        fragmentId: generateFragmentId(),
        createdAt: CREATED_AT,
        expiresAt: CREATED_AT + 60_000,
        plaintext: new Uint8Array(MAX_FRAGMENT_BYTES + 1),
      }),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_TOO_LARGE" });
  });

  it("detecta ciphertext adulterado, tamanho divergente e digest divergente", async () => {
    const plaintext = new TextEncoder().encode("conteúdo íntegro");
    const { key, encrypted } = await encryptSample(plaintext);

    const tamperedCiphertext = {
      manifest: { ...encrypted.manifest },
      ciphertextBase64Url: flipFirstCharacter(encrypted.ciphertextBase64Url),
    };
    await expect(decryptFragment(key, tamperedCiphertext)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const wrongLength = {
      manifest: { ...encrypted.manifest, byteLength: encrypted.manifest.byteLength + 1 },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, wrongLength)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const wrongDigest = {
      manifest: {
        ...encrypted.manifest,
        digestBase64Url: flipFirstCharacter(encrypted.manifest.digestBase64Url),
      },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, wrongDigest)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    await expect(
      verifyFragmentCiphertext(encrypted.manifest, "não-é-base64url!"),
    ).rejects.toMatchObject({ code: "STORAGE_CORRUPTED" });
  });

  it("amarra dono, fragmento e expiração via AAD e recusa chave ou IV errados", async () => {
    const plaintext = new TextEncoder().encode("amarrado ao manifesto");
    const { key, encrypted } = await encryptSample(plaintext);

    const changedExpiry = {
      manifest: { ...encrypted.manifest, expiresAt: encrypted.manifest.expiresAt + 1 },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, changedExpiry)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const changedOwner = {
      manifest: { ...encrypted.manifest, ownerNodeId: "nb_outro_dono" },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, changedOwner)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const otherKey = await generateStorageKey();
    await expect(decryptFragment(otherKey, encrypted)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const otherIv = base64UrlEncode(new Uint8Array(FRAGMENT_IV_BYTES).fill(7));
    const changedIv = {
      manifest: { ...encrypted.manifest, ivBase64Url: otherIv },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, changedIv)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });

    const shortIv = {
      manifest: {
        ...encrypted.manifest,
        ivBase64Url: base64UrlEncode(new Uint8Array(FRAGMENT_IV_BYTES - 1)),
      },
      ciphertextBase64Url: encrypted.ciphertextBase64Url,
    };
    await expect(decryptFragment(key, shortIv)).rejects.toMatchObject({
      code: "STORAGE_CORRUPTED",
    });
  });

  it("gera IDs e AAD canônicos e não repetidos", () => {
    const fragmentIds = new Set<string>();
    const requestIds = new Set<string>();
    for (let index = 0; index < 8; index += 1) {
      const fragmentId = generateFragmentId();
      const requestId = generateRequestId();
      expect(fragmentId).toMatch(/^frag_[A-Za-z0-9_-]{16,}$/);
      expect(requestId).toMatch(/^st_[A-Za-z0-9_-]{16,}$/);
      fragmentIds.add(fragmentId);
      requestIds.add(requestId);
    }
    expect(fragmentIds.size).toBe(8);
    expect(requestIds.size).toBe(8);

    const aad = new TextDecoder().decode(
      storageAad({
        ownerNodeId: OWNER_NODE,
        fragmentId: "frag_abcdefghijklmnop",
        createdAt: CREATED_AT,
        expiresAt: CREATED_AT + 60_000,
      }),
    );
    expect(aad).toBe(
      [
        "enois-fragment:v1",
        `owner=${OWNER_NODE}`,
        "fragment=frag_abcdefghijklmnop",
        `createdAt=${CREATED_AT}`,
        `expiresAt=${CREATED_AT + 60_000}`,
      ].join("\n"),
    );
  });
});
