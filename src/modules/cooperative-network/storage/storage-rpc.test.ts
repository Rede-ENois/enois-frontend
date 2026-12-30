import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserStorageManifest } from "@/types/application/cooperative-network/browser-storage-manifest";
import type { BrowserStorageMessage } from "@/types/application/cooperative-network/browser-storage-message";
import type { BrowserStorageResponse } from "@/types/application/cooperative-network/browser-storage-response";
import { describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import { CooperativeNetworkError } from "../runtime/cooperative-error";
import {
  encryptFragment,
  generateFragmentId,
  generateRequestId,
  generateStorageKey,
} from "./fragment-crypto";
import { encodeSignedStorageEnvelope, parseStorageEnvelope } from "./storage-protocol";
import { StorageRpc } from "./storage-rpc";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const NODE_A = "nb_rpc_peer_a";
const NODE_B = "nb_rpc_peer_b";
const NODE_C = "nb_rpc_peer_c";

async function makePeer(nodeId: string) {
  const key = await generateDeviceKey();
  return { nodeId, privateKey: key.privateKey, publicJwk: key.publicJwk };
}

async function createLinkedPair(options: {
  handlerB: (fromNodeId: string, message: BrowserStorageMessage) => Promise<BrowserStorageResponse>;
  now?: () => number;
  timeoutMs?: number;
}) {
  const a = await makePeer(NODE_A);
  const b = await makePeer(NODE_B);
  const jwks = new Map<string, BrowserPublicJwk>([
    [NODE_A, a.publicJwk],
    [NODE_B, b.publicJwk],
  ]);
  const receivedByB: BrowserStorageMessage[] = [];
  const errorsA: string[] = [];
  const errorsB: string[] = [];
  let rpcB: StorageRpc | null = null;
  const rpcA = new StorageRpc({
    getLocal: () => ({ nodeId: NODE_A, privateKey: a.privateKey }),
    getPeerJwk: (nodeId) => jwks.get(nodeId) ?? null,
    sendFrame: (peerNodeId, payload) => {
      if (peerNodeId !== NODE_B || !rpcB) return false;
      const target = rpcB;
      queueMicrotask(() => {
        void target.handleFrame(NODE_A, payload);
      });
      return true;
    },
    now: options.now ?? (() => NOW),
    timeoutMs: options.timeoutMs,
    onRequest: async () => {
      throw new Error("A não deveria receber requisição neste teste.");
    },
    onError: (code) => errorsA.push(code),
  });
  rpcB = new StorageRpc({
    getLocal: () => ({ nodeId: NODE_B, privateKey: b.privateKey }),
    getPeerJwk: (nodeId) => jwks.get(nodeId) ?? null,
    sendFrame: (peerNodeId, payload) => {
      if (peerNodeId !== NODE_A) return false;
      queueMicrotask(() => {
        void rpcA.handleFrame(NODE_B, payload);
      });
      return true;
    },
    now: options.now ?? (() => NOW),
    timeoutMs: options.timeoutMs,
    onRequest: async (fromNodeId, message) => {
      receivedByB.push(message);
      return options.handlerB(fromNodeId, message);
    },
    onError: (code) => errorsB.push(code),
  });
  return { a, b, rpcA, rpcB: rpcB!, receivedByB, errorsA, errorsB };
}

async function makePutEnvelope(input: {
  fromNodeId: string;
  toNodeId: string;
  signingKey: CryptoKey;
  issuedAt: number;
  expiresAt: number;
  fragmentCreatedAt: number;
  fragmentExpiresAt: number;
}) {
  const key = await generateStorageKey();
  const fragmentId = generateFragmentId();
  const encrypted = await encryptFragment({
    key,
    ownerNodeId: input.fromNodeId,
    fragmentId,
    createdAt: input.fragmentCreatedAt,
    expiresAt: input.fragmentExpiresAt,
    plaintext: new TextEncoder().encode("conteúdo do envelope de teste"),
  });
  const message: BrowserStorageMessage = {
    type: "PUT",
    requestId: generateRequestId(),
    fromNodeId: input.fromNodeId,
    toNodeId: input.toNodeId,
    issuedAt: input.issuedAt,
    expiresAt: input.expiresAt,
    fragmentId,
    manifest: encrypted.manifest,
    ciphertextBase64Url: encrypted.ciphertextBase64Url,
    status: null,
    errorCode: null,
    fragments: null,
  };
  const raw = await encodeSignedStorageEnvelope(message, input.signingKey);
  return {
    raw,
    manifest: encrypted.manifest as BrowserStorageManifest,
    fragmentId,
  };
}

describe("StorageRpc (canal storage assinado)", () => {
  it("troca requisição e resposta assinadas entre dois pares conectados", async () => {
    const linked = await createLinkedPair({
      handlerB: async () => ({
        type: "INVENTORY_RESULT",
        status: "OK",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
        errorCode: null,
        fragments: [],
      }),
    });

    const response = await linked.rpcA.request(NODE_B, {
      type: "INVENTORY",
      fragmentId: null,
      manifest: null,
      ciphertextBase64Url: null,
    });

    expect(response.type).toBe("INVENTORY_RESULT");
    expect(response.status).toBe("OK");
    expect(response.fragments).toEqual([]);
    expect(linked.receivedByB).toHaveLength(1);
    expect(linked.receivedByB[0]).toMatchObject({
      type: "INVENTORY",
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
    });
    expect(linked.errorsA).toEqual([]);
    expect(linked.errorsB).toEqual([]);
  });

  it("propaga falha assinada do par (sem confiar em erro local)", async () => {
    const linked = await createLinkedPair({
      handlerB: async () => {
        throw new CooperativeNetworkError("STORAGE_FRAGMENT_NOT_FOUND", "não existe");
      },
    });

    await expect(
      linked.rpcA.request(NODE_B, {
        type: "GET",
        fragmentId: "frag_AAAAAAAAAAAAAAAA",
        manifest: null,
        ciphertextBase64Url: null,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_FRAGMENT_NOT_FOUND" });
    expect(linked.errorsB).toContain("STORAGE_FRAGMENT_NOT_FOUND");
  });

  it("estoura timeout quando o par não responde e recusa par desconectado sem esperar", async () => {
    const peer = await makePeer(NODE_B);
    const errors: string[] = [];
    const silent = new StorageRpc({
      getLocal: () => ({ nodeId: NODE_A, privateKey: peer.privateKey }),
      getPeerJwk: (nodeId) => (nodeId === NODE_B ? peer.publicJwk : null),
      sendFrame: () => true,
      now: () => NOW,
      timeoutMs: 25,
      onRequest: async () => {
        throw new Error("não recebe");
      },
      onError: (code) => errors.push(code),
    });

    await expect(
      silent.request(NODE_B, {
        type: "INVENTORY",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_TIMEOUT" });

    const disconnected = new StorageRpc({
      getLocal: () => ({ nodeId: NODE_A, privateKey: peer.privateKey }),
      getPeerJwk: () => null,
      sendFrame: () => false,
      now: () => NOW,
      onRequest: async () => {
        throw new Error("não recebe");
      },
      onError: (code) => errors.push(code),
    });
    await expect(
      disconnected.request(NODE_B, {
        type: "INVENTORY",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_PEER_UNAVAILABLE" });
    expect(errors).toEqual([]);
  });

  it("pausar rejeita pendências e bloqueia novas requisições até retomar", async () => {
    const peer = await makePeer(NODE_B);
    const rpc = new StorageRpc({
      getLocal: () => ({ nodeId: NODE_A, privateKey: peer.privateKey }),
      getPeerJwk: (nodeId) => (nodeId === NODE_B ? peer.publicJwk : null),
      sendFrame: () => true,
      now: () => NOW,
      timeoutMs: 60_000,
      onRequest: async () => {
        throw new Error("não recebe");
      },
      onError: () => undefined,
    });

    const pending = rpc
      .request(NODE_B, {
        type: "INVENTORY",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
      })
      .catch((error: unknown) => error);
    await Promise.resolve();
    rpc.pause("STORAGE_INACTIVE", "aba oculta");
    expect(await pending).toMatchObject({ code: "STORAGE_INACTIVE" });
    expect(rpc.isActive()).toBe(false);
    await expect(
      rpc.request(NODE_B, {
        type: "INVENTORY",
        fragmentId: null,
        manifest: null,
        ciphertextBase64Url: null,
      }),
    ).rejects.toMatchObject({ code: "STORAGE_INACTIVE" });
    rpc.resume();
    expect(rpc.isActive()).toBe(true);
  });

  it("bloqueia replay de requisição com resposta assinada STORAGE_REPLAY e processa uma vez só", async () => {
    const a = await makePeer(NODE_A);
    const b = await makePeer(NODE_B);
    const sent: string[] = [];
    const errors: string[] = [];
    let requests = 0;
    const rpcB = new StorageRpc({
      getLocal: () => ({ nodeId: NODE_B, privateKey: b.privateKey }),
      getPeerJwk: (nodeId) => (nodeId === NODE_A ? a.publicJwk : null),
      sendFrame: (_peerNodeId, payload) => {
        sent.push(payload);
        return true;
      },
      now: () => NOW,
      onRequest: async (_fromNodeId, message) => {
        requests += 1;
        return {
          type: "ACK",
          status: "STORED",
          fragmentId: message.fragmentId,
          manifest: null,
          ciphertextBase64Url: null,
          errorCode: null,
          fragments: null,
        };
      },
      onError: (code) => errors.push(code),
    });
    const envelope = await makePutEnvelope({
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
      signingKey: a.privateKey,
      issuedAt: NOW,
      expiresAt: NOW + 60_000,
      fragmentCreatedAt: NOW,
      fragmentExpiresAt: NOW + 300_000,
    });

    await rpcB.handleFrame(NODE_A, envelope.raw);
    await rpcB.handleFrame(NODE_A, envelope.raw);

    expect(requests).toBe(1);
    expect(sent).toHaveLength(2);
    expect(parseStorageEnvelope(sent[0]).body).toMatchObject({
      type: "ACK",
      status: "STORED",
      fragmentId: envelope.fragmentId,
    });
    expect(parseStorageEnvelope(sent[1]).body).toMatchObject({
      type: "ACK",
      status: "FAILED",
      errorCode: "STORAGE_REPLAY",
    });
    expect(errors).toContain("STORAGE_REPLAY");
  });

  it("recusa assinatura adulterada, envelope expirado, destino trocado, chave errada e par desconhecido", async () => {
    const a = await makePeer(NODE_A);
    const rogue = await makePeer(NODE_A);
    const b = await makePeer(NODE_B);
    const sent: string[] = [];
    const errors: string[] = [];
    const rpcB = new StorageRpc({
      getLocal: () => ({ nodeId: NODE_B, privateKey: b.privateKey }),
      getPeerJwk: (nodeId) => (nodeId === NODE_A ? a.publicJwk : null),
      sendFrame: (_peerNodeId, payload) => {
        sent.push(payload);
        return true;
      },
      now: () => NOW,
      onRequest: async () => {
        throw new Error("não deveria processar mensagem inválida");
      },
      onError: (code) => errors.push(code),
    });

    const valid = await makePutEnvelope({
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
      signingKey: a.privateKey,
      issuedAt: NOW,
      expiresAt: NOW + 60_000,
      fragmentCreatedAt: NOW,
      fragmentExpiresAt: NOW + 300_000,
    });

    const tamperedObject = JSON.parse(valid.raw) as { body: { issuedAt: number } };
    tamperedObject.body.issuedAt += 1;
    await rpcB.handleFrame(NODE_A, JSON.stringify(tamperedObject));

    const expired = await makePutEnvelope({
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
      signingKey: a.privateKey,
      issuedAt: NOW - 120_000,
      expiresAt: NOW - 60_000,
      fragmentCreatedAt: NOW,
      fragmentExpiresAt: NOW + 300_000,
    });
    await rpcB.handleFrame(NODE_A, expired.raw);

    const wrongDestination = await makePutEnvelope({
      fromNodeId: NODE_A,
      toNodeId: NODE_C,
      signingKey: a.privateKey,
      issuedAt: NOW,
      expiresAt: NOW + 60_000,
      fragmentCreatedAt: NOW,
      fragmentExpiresAt: NOW + 300_000,
    });
    await rpcB.handleFrame(NODE_A, wrongDestination.raw);

    const wrongKey = await makePutEnvelope({
      fromNodeId: NODE_A,
      toNodeId: NODE_B,
      signingKey: rogue.privateKey,
      issuedAt: NOW,
      expiresAt: NOW + 60_000,
      fragmentCreatedAt: NOW,
      fragmentExpiresAt: NOW + 300_000,
    });
    await rpcB.handleFrame(NODE_A, wrongKey.raw);

    await rpcB.handleFrame("nb_rpc_peer_desconhecido", valid.raw);

    expect(sent).toEqual([]);
    expect(errors).toEqual([
      "STORAGE_SIGNATURE_INVALID",
      "STORAGE_MESSAGE_EXPIRED",
      "STORAGE_MESSAGE_INVALID",
      "STORAGE_SIGNATURE_INVALID",
      "STORAGE_PEER_UNAUTHORIZED",
    ]);
  });
});
