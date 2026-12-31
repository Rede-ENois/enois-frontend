import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";
import { beforeAll, describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import {
  DISCOVERY_MAX_MESSAGE_TTL_MS,
  DISCOVERY_PROTOCOL,
  MAX_DISCOVERY_MESSAGE_CHARS,
  createSignedDiscoveryEntry,
  createSignedDiscoveryMessage,
  discoveryEntryId,
  parseDiscoveryEnvelope,
  verifyDiscoveryEnvelope,
  verifySignedDiscoveryEntry,
} from "./discovery-protocol";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: true,
  webWorker: true,
  wasm: false,
};

let alice: GeneratedDeviceKey;
let bob: GeneratedDeviceKey;

beforeAll(async () => {
  alice = await generateDeviceKey();
  bob = await generateDeviceKey();
});

async function announcement(
  options: {
    key?: GeneratedDeviceKey;
    nodeId?: string;
    version?: number;
    issuedAt?: number;
    expiresAt?: number;
    displayName?: string;
  } = {},
) {
  const key = options.key ?? alice;
  const issuedAt = options.issuedAt ?? NOW;
  return createSignedDiscoveryEntry({
    privateKey: key.privateKey,
    nodeId: options.nodeId ?? "node-alice",
    version: options.version ?? 1,
    kind: "ANNOUNCE",
    issuedAt,
    expiresAt: options.expiresAt ?? issuedAt + 60_000,
    displayName: options.displayName ?? "Alice",
    publicKey: key.publicJwk,
    keyThumbprint: key.thumbprint,
    capabilities: { webCrypto: true, webRtc: true },
    runtimeVersion: "test-1",
  });
}

describe("protocolo de descoberta (etapa I)", () => {
  it("assina anúncio com id imutável e valida contra a chave confiável", async () => {
    const entry = await announcement();
    expect(entry.body.protocol).toBe(DISCOVERY_PROTOCOL);
    expect(entry.id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await discoveryEntryId(entry.body)).toBe(entry.id);

    const verified = await verifySignedDiscoveryEntry(entry, {
      nodeId: "node-alice",
      trustedJwk: alice.publicJwk,
      now: NOW,
    });
    expect(verified).toEqual(entry);
    expect(verified.body.capabilities).toEqual({ webCrypto: true, webRtc: true });
  });

  it("o id depende do corpo canônico, não da ordem das chaves recebidas", async () => {
    const entry = await announcement();
    const reordered = {
      ...entry,
      body: {
        expiresAt: entry.body.expiresAt,
        issuedAt: entry.body.issuedAt,
        runtimeVersion: entry.body.runtimeVersion,
        capabilities: { webRtc: true, webCrypto: true },
        keyThumbprint: entry.body.keyThumbprint,
        publicKey: {
          y: entry.body.publicKey!.y,
          x: entry.body.publicKey!.x,
          crv: "P-256",
          kty: "EC",
        },
        displayName: entry.body.displayName,
        kind: entry.body.kind,
        version: entry.body.version,
        nodeId: entry.body.nodeId,
        protocol: entry.body.protocol,
      },
    };
    const verified = await verifySignedDiscoveryEntry(reordered, {
      nodeId: "node-alice",
      trustedJwk: alice.publicJwk,
      now: NOW,
    });
    expect(verified.id).toBe(entry.id);
  });

  it("recusa entrada assinada com outra chave ou com thumbprint divergente", async () => {
    const entry = await announcement();
    await expect(
      verifySignedDiscoveryEntry(entry, {
        nodeId: "node-alice",
        trustedJwk: bob.publicJwk,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_KEY_MISMATCH" });

    const wrongThumb = await createSignedDiscoveryEntry({
      privateKey: alice.privateKey,
      nodeId: "node-alice",
      version: 1,
      kind: "ANNOUNCE",
      issuedAt: NOW,
      displayName: "Alice",
      publicKey: alice.publicJwk,
      keyThumbprint: bob.thumbprint,
      capabilities: { webCrypto: true },
      runtimeVersion: "test-1",
    });
    await expect(
      verifySignedDiscoveryEntry(wrongThumb, {
        nodeId: "node-alice",
        trustedJwk: alice.publicJwk,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_KEY_MISMATCH" });
  });

  it("recusa id adulterado, assinatura quebrada, anúncio expirado e emitido no futuro", async () => {
    const entry = await announcement();
    const tamperedBody = { ...entry, body: { ...entry.body, displayName: "Outra" } };
    await expect(
      verifySignedDiscoveryEntry(tamperedBody, {
        nodeId: "node-alice",
        trustedJwk: alice.publicJwk,
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_ENTRY_ID_MISMATCH" });

    const replacement = entry.signature[10] === "A" ? "B" : "A";
    const flipped = `${entry.signature.slice(0, 10)}${replacement}${entry.signature.slice(11)}`;
    await expect(
      verifySignedDiscoveryEntry(
        { ...entry, signature: flipped },
        { nodeId: "node-alice", trustedJwk: alice.publicJwk, now: NOW },
      ),
    ).rejects.toMatchObject({ code: "DISCOVERY_SIGNATURE_INVALID" });

    await expect(
      verifySignedDiscoveryEntry(entry, {
        nodeId: "node-alice",
        trustedJwk: alice.publicJwk,
        now: NOW + 60_001,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_ENTRY_EXPIRED" });

    await expect(
      verifySignedDiscoveryEntry(entry, {
        nodeId: "node-alice",
        trustedJwk: alice.publicJwk,
        now: NOW - 200_000,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_ENTRY_INVALID" });
  });

  it("aceita revogação sem dados de anúncio e recusa anúncio sem campos obrigatórios", async () => {
    const revoke = await createSignedDiscoveryEntry({
      privateKey: alice.privateKey,
      nodeId: "node-alice",
      version: 2,
      kind: "REVOKE",
      issuedAt: NOW,
    });
    expect(revoke.body.kind).toBe("REVOKE");
    expect(revoke.body.displayName).toBeNull();
    expect(revoke.body.publicKey).toBeNull();
    expect(revoke.body.expiresAt).toBeNull();
    await expect(
      verifySignedDiscoveryEntry(revoke, {
        nodeId: "node-alice",
        trustedJwk: alice.publicJwk,
        now: NOW,
      }),
    ).resolves.toEqual(revoke);

    await expect(
      createSignedDiscoveryEntry({
        privateKey: alice.privateKey,
        nodeId: "node-alice",
        version: 1,
        kind: "ANNOUNCE",
        issuedAt: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_ENTRY_INVALID" });
  });

  it("assina e verifica envelope amarrado à sessão, com recusa de destino errado e expiração", async () => {
    const entry = await announcement();
    const raw = await createSignedDiscoveryMessage({
      privateKey: alice.privateKey,
      type: "ANNOUNCE",
      requestId: "dc_request_00000001",
      fromNodeId: "node-alice",
      toNodeId: "node-bob",
      issuedAt: NOW,
      entries: [entry],
    });
    const envelope = parseDiscoveryEnvelope(raw);
    const body = await verifyDiscoveryEnvelope(envelope, {
      peerJwk: alice.publicJwk,
      fromNodeId: "node-alice",
      toNodeId: "node-bob",
      nowMs: NOW,
    });
    expect(body.type).toBe("ANNOUNCE");
    expect(body.entries[0].id).toBe(entry.id);

    await expect(
      verifyDiscoveryEnvelope(envelope, {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-carol",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_MESSAGE_INVALID" });

    await expect(
      verifyDiscoveryEnvelope(envelope, {
        peerJwk: bob.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_SIGNATURE_INVALID" });

    await expect(
      verifyDiscoveryEnvelope(envelope, {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW + 60_001,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_MESSAGE_EXPIRED" });
  });

  it("recusa envelope com TTL acima do teto, tipo inválido, ANNOUNCE alheio e excesso de tamanho", async () => {
    const entry = await announcement();
    const tooLong = await createSignedDiscoveryMessage({
      privateKey: alice.privateKey,
      type: "ANNOUNCE",
      requestId: "dc_request_00000002",
      fromNodeId: "node-alice",
      toNodeId: "node-bob",
      issuedAt: NOW,
      expiresAt: NOW + DISCOVERY_MAX_MESSAGE_TTL_MS + 1,
      entries: [entry],
    });
    await expect(
      verifyDiscoveryEnvelope(parseDiscoveryEnvelope(tooLong), {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_MESSAGE_INVALID" });

    const bobEntry = await announcement({ key: bob, nodeId: "node-bob", displayName: "Bob" });
    await expect(
      createSignedDiscoveryMessage({
        privateKey: alice.privateKey,
        type: "ANNOUNCE",
        requestId: "dc_request_00000003",
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        issuedAt: NOW,
        entries: [bobEntry],
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_MESSAGE_INVALID" });

    await expect(
      createSignedDiscoveryMessage({
        privateKey: alice.privateKey,
        type: "LOG_REQUEST",
        requestId: "dc_request_00000004",
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        issuedAt: NOW,
        entries: [entry],
      }),
    ).rejects.toMatchObject({ code: "DISCOVERY_MESSAGE_INVALID" });

    expect(() => parseDiscoveryEnvelope('{"v":1,"protocol":"outro"}')).toThrow();
    expect(() => parseDiscoveryEnvelope("x".repeat(MAX_DISCOVERY_MESSAGE_CHARS + 1))).toThrow();
  });
});
