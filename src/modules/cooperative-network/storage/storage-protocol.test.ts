import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStorageMessage } from "@/types/application/cooperative-network/browser-storage-message";
import { describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { generateFragmentId } from "./fragment-crypto";
import { encryptFragment, generateStorageKey } from "./fragment-crypto";
import {
  MAX_CIPHERTEXT_BASE64_CHARS,
  MAX_INVENTORY_ENTRIES,
  MAX_STORAGE_MESSAGE_CHARS,
  MAX_STORAGE_TTL_MS,
  STORAGE_PROTOCOL_NAME,
  encodeSignedStorageEnvelope,
  parseStorageEnvelope,
  signStorageEnvelope,
  storageSigningPayload,
  validateStorageManifest,
  verifyStorageEnvelope,
} from "./storage-protocol";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const NODE_A = "nb_peer_storage_a";
const NODE_B = "nb_peer_storage_b";

async function makePeer(nodeId: string) {
  const key = await generateDeviceKey();
  return { nodeId, privateKey: key.privateKey, publicJwk: key.publicJwk };
}

async function makeFragment(
  ownerNodeId: string,
  createdAt = NOW,
  ttlMs = 60_000,
  plaintext = "fragmento de teste",
) {
  const key = await generateStorageKey();
  const encrypted = await encryptFragment({
    key,
    ownerNodeId,
    fragmentId: generateFragmentId(),
    createdAt,
    expiresAt: createdAt + ttlMs,
    plaintext: new TextEncoder().encode(plaintext),
  });
  return { key, manifest: encrypted.manifest, ciphertext: encrypted.ciphertextBase64Url };
}

function putMessage(
  fromNodeId: string,
  toNodeId: string,
  manifest: BrowserStorageManifest,
  ciphertextBase64Url: string,
  issuedAt = NOW,
): BrowserStorageMessage {
  return {
    type: "PUT",
    requestId: `st_${generateFragmentId().slice(5)}`,
    fromNodeId,
    toNodeId,
    issuedAt,
    expiresAt: issuedAt + 60_000,
    fragmentId: manifest.fragmentId,
    manifest,
    ciphertextBase64Url,
    status: null,
    errorCode: null,
    fragments: null,
  };
}

describe("storage-protocol (enois-storage:v1)", () => {
  it("assina, serializa, interpreta e verifica um PUT autêntico entre pares", async () => {
    const peer = await makePeer(NODE_A);
    const fragment = await makeFragment(NODE_A);
    const message = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);

    const envelope = await signStorageEnvelope(message, peer.privateKey);
    expect(envelope.v).toBe(1);
    expect(envelope.protocol).toBe(STORAGE_PROTOCOL_NAME);
    expect(envelope.signature).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(storageSigningPayload(message)).toContain(STORAGE_PROTOCOL_NAME);

    const raw = await encodeSignedStorageEnvelope(message, peer.privateKey);
    const parsed = parseStorageEnvelope(raw);
    expect(parsed.body).toEqual(message);

    const verified = await verifyStorageEnvelope(parsed, {
      peerJwk: peer.publicJwk,
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
      nowMs: NOW + 1_000,
    });
    expect(verified).toEqual(message);
  });

  it("recusa assinatura adulterada, chave errada e origem/destino trocados", async () => {
    const peer = await makePeer(NODE_A);
    const rogue = await makePeer(NODE_A);
    const fragment = await makeFragment(NODE_A);
    const message = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);
    const raw = await encodeSignedStorageEnvelope(message, peer.privateKey);

    const tampered = parseStorageEnvelope(raw);
    tampered.body.issuedAt += 1;
    await expect(
      verifyStorageEnvelope(tampered, {
        peerJwk: peer.publicJwk,
        fromNodeId: NODE_A,
        toNodeId: NODE_B,
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_SIGNATURE_INVALID" });

    const signedByRogue = parseStorageEnvelope(
      await encodeSignedStorageEnvelope(message, rogue.privateKey),
    );
    await expect(
      verifyStorageEnvelope(signedByRogue, {
        peerJwk: peer.publicJwk,
        fromNodeId: NODE_A,
        toNodeId: NODE_B,
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_SIGNATURE_INVALID" });

    const valid = parseStorageEnvelope(raw);
    await expect(
      verifyStorageEnvelope(valid, {
        peerJwk: peer.publicJwk,
        fromNodeId: NODE_B,
        toNodeId: NODE_B,
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_MESSAGE_INVALID" });
    await expect(
      verifyStorageEnvelope(valid, {
        peerJwk: peer.publicJwk,
        fromNodeId: NODE_A,
        toNodeId: NODE_A,
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_MESSAGE_INVALID" });
  });

  it("rejeita mensagem expirada, emitida no futuro, TTL longo demais e manifesto expirado", async () => {
    const peer = await makePeer(NODE_A);
    const fragment = await makeFragment(NODE_A);

    const expiredMessage = putMessage(
      NODE_A,
      NODE_B,
      fragment.manifest,
      fragment.ciphertext,
      NOW - 120_000,
    );
    expiredMessage.expiresAt = NOW - 60_000;
    const expiredRaw = await encodeSignedStorageEnvelope(expiredMessage, peer.privateKey);
    await expect(
      verifyStorageEnvelope(parseStorageEnvelope(expiredRaw), {
        peerJwk: peer.publicJwk,
        fromNodeId: NODE_A,
        toNodeId: NODE_B,
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_MESSAGE_EXPIRED" });

    const futureMessage = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);
    await expect(
      verifyStorageEnvelope(
        parseStorageEnvelope(await encodeSignedStorageEnvelope(futureMessage, peer.privateKey)),
        {
          peerJwk: peer.publicJwk,
          fromNodeId: NODE_A,
          toNodeId: NODE_B,
          nowMs: NOW - 200_000,
        },
      ),
    ).rejects.toMatchObject({ code: "STORAGE_MESSAGE_INVALID" });

    const longTtl = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);
    longTtl.expiresAt = longTtl.issuedAt + MAX_STORAGE_TTL_MS + 1;
    await expect(
      verifyStorageEnvelope(
        parseStorageEnvelope(await encodeSignedStorageEnvelope(longTtl, peer.privateKey)),
        {
          peerJwk: peer.publicJwk,
          fromNodeId: NODE_A,
          toNodeId: NODE_B,
          nowMs: NOW,
        },
      ),
    ).rejects.toMatchObject({ code: "STORAGE_MESSAGE_INVALID" });

    const shortFragment = await makeFragment(NODE_A, NOW, 1_000);
    const messageAfterFragmentExpiry = putMessage(
      NODE_A,
      NODE_B,
      shortFragment.manifest,
      shortFragment.ciphertext,
      NOW + 2_000,
    );
    await expect(
      verifyStorageEnvelope(
        parseStorageEnvelope(
          await encodeSignedStorageEnvelope(messageAfterFragmentExpiry, peer.privateKey),
        ),
        {
          peerJwk: peer.publicJwk,
          fromNodeId: NODE_A,
          toNodeId: NODE_B,
          nowMs: NOW + 2_000,
        },
      ),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_EXPIRED" });
  });

  it("recusa envelopes fora do contrato: JSON inválido, protocolo errado, campos extras e mensagem grande demais", () => {
    expect(() => parseStorageEnvelope("")).toThrowError();
    expect(() => parseStorageEnvelope("{")).toThrowError();
    expect(() => parseStorageEnvelope("a".repeat(MAX_STORAGE_MESSAGE_CHARS + 1))).toThrowError();
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({ v: 2, protocol: STORAGE_PROTOCOL_NAME, body: {}, signature: "abc" }),
      ),
    ).toThrowError();
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: "enois-storage:v2",
          body: {},
          signature: "abc",
        }),
      ),
    ).toThrowError();
  });

  it("valida manifesto: campos exatos, SHA-256 de 32 bytes, IV de 12 bytes e TTL máximo de 30 dias", async () => {
    const fragment = await makeFragment(NODE_A);
    expect(validateStorageManifest(fragment.manifest)).toEqual(fragment.manifest);

    const invalidCases: unknown[] = [
      { ...fragment.manifest, extra: true },
      { ...fragment.manifest, fragmentId: "curto" },
      { ...fragment.manifest, ownerNodeId: "x" },
      { ...fragment.manifest, digestBase64Url: "AAAA" },
      { ...fragment.manifest, byteLength: 15 },
      { ...fragment.manifest, byteLength: 32_785 },
      { ...fragment.manifest, byteLength: 20.5 },
      { ...fragment.manifest, ivBase64Url: "AAAA" },
      { ...fragment.manifest, cipher: "AES-CBC" },
      { ...fragment.manifest, createdAt: 0 },
      { ...fragment.manifest, expiresAt: fragment.manifest.createdAt },
      {
        ...fragment.manifest,
        expiresAt: fragment.manifest.createdAt + 30 * 24 * 60 * 60 * 1000 + 1,
      },
    ];
    for (const candidate of invalidCases) {
      expect(() => validateStorageManifest(candidate)).toThrowError();
      try {
        validateStorageManifest(candidate);
      } catch (error) {
        expect(error).toMatchObject({ code: "STORAGE_MESSAGE_INVALID" });
      }
    }
  });

  it("valida formas por tipo: PUT de dono alheio, ACK incoerente, DATA de outro dono e inventário inválido", async () => {
    const peer = await makePeer(NODE_A);
    const fragment = await makeFragment(NODE_A);
    const base = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);

    const foreignOwner = {
      ...base,
      manifest: { ...fragment.manifest, ownerNodeId: NODE_B },
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: foreignOwner,
          signature: "A",
        }),
      ),
    ).toThrowError();

    const invalidAck = {
      ...base,
      type: "ACK",
      status: "STORED",
      errorCode: "STORAGE_FAILED",
      manifest: null,
      ciphertextBase64Url: null,
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({ v: 1, protocol: STORAGE_PROTOCOL_NAME, body: invalidAck, signature: "A" }),
      ),
    ).toThrowError();

    const failedAckWithoutError = {
      ...base,
      type: "ACK",
      status: "FAILED",
      errorCode: null,
      manifest: null,
      ciphertextBase64Url: null,
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: failedAckWithoutError,
          signature: "A",
        }),
      ),
    ).toThrowError();

    const dataFromWrongOwner = {
      ...base,
      type: "DATA",
      status: "OK",
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: dataFromWrongOwner,
          signature: "A",
        }),
      ),
    ).toThrowError();

    const inventoryBase = {
      ...base,
      type: "INVENTORY_RESULT",
      fragmentId: null,
      manifest: null,
      ciphertextBase64Url: null,
      status: "OK",
      errorCode: null,
      fragments: [fragment.manifest],
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: inventoryBase,
          signature: "A",
        }),
      ),
    ).toThrowError();

    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: { ...inventoryBase, fragments: [fragment.manifest, fragment.manifest] },
          signature: "A",
        }),
      ),
    ).toThrowError();

    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: {
            ...inventoryBase,
            fragments: Array.from({ length: MAX_INVENTORY_ENTRIES + 1 }, () => fragment.manifest),
          },
          signature: "A",
        }),
      ),
    ).toThrowError();

    const tooLongCiphertext = {
      ...base,
      ciphertextBase64Url: "A".repeat(MAX_CIPHERTEXT_BASE64_CHARS + 1),
    };
    expect(() =>
      parseStorageEnvelope(
        JSON.stringify({
          v: 1,
          protocol: STORAGE_PROTOCOL_NAME,
          body: tooLongCiphertext,
          signature: "A",
        }),
      ),
    ).toThrowError();

    const validInventory = {
      ...inventoryBase,
      fromNodeId: NODE_B,
      toNodeId: NODE_A,
      fragments: [fragment.manifest],
    };
    const parsed = parseStorageEnvelope(
      JSON.stringify({
        v: 1,
        protocol: STORAGE_PROTOCOL_NAME,
        body: validInventory,
        signature: "A",
      }),
    );
    expect(parsed.body.fragments).toHaveLength(1);
    void peer;
  });

  it("rejeita mensagem cujo corpo tem campo a mais ou faltando", async () => {
    const peer = await makePeer(NODE_A);
    const fragment = await makeFragment(NODE_A);
    const message = putMessage(NODE_A, NODE_B, fragment.manifest, fragment.ciphertext);
    const envelope = await signStorageEnvelope(message, peer.privateKey);

    const withExtra = {
      ...envelope,
      body: { ...envelope.body, extra: true },
    };
    expect(() => parseStorageEnvelope(JSON.stringify(withExtra))).toThrowError();

    const missingKey = { ...message } as Record<string, unknown>;
    delete missingKey.status;
    const withMissing = { ...envelope, body: missingKey };
    expect(() => parseStorageEnvelope(JSON.stringify(withMissing))).toThrowError();
  });
});
