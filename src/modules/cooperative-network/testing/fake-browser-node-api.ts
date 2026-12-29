import type { BrowserCredential } from "@/types/application/cooperative-network/browser-credential";
import type { BrowserNode } from "@/types/application/cooperative-network/browser-node";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";

import { base64UrlDecode, canonicalChallengePayload, thumbprintOf } from "../identity/device-key";

function apiError(status: number, code: string, message: string): Error {
  return Object.assign(new Error(message), { status, code });
}

async function verifyProof(
  publicKey: BrowserPublicJwk,
  payload: string,
  signature: string,
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: publicKey.kty, crv: publicKey.crv, x: publicKey.x, y: publicKey.y, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    base64UrlDecode(signature),
    new TextEncoder().encode(payload),
  );
}

function cloneNode(node: BrowserNode): BrowserNode {
  return {
    ...node,
    limits: { ...node.limits },
    capabilities: { ...node.capabilities },
  };
}

/**
 * Servidor falso dos contratos BROWSER para testes do runtime e da tela: guarda desafios de uso
 * único, confere assinatura P1363 de verdade com WebCrypto, rotaciona credencial ao renovar e
 * bloqueia operações depois da revogação. Espelha as regras de `BrowserNodeService` (V409).
 */
export function createFakeBrowserNodeApi(now: () => number) {
  const calls: string[] = [];
  const challenges = new Map<
    string,
    {
      purpose: "REGISTER" | "RENEW";
      nodeId: string | null;
      thumbprint: string;
      expiresAt: string;
      payload: string;
      used: boolean;
    }
  >();
  const nodes = new Map<string, BrowserNode>();
  const credentials = new Map<string, { nodeId: string; expiresAt: string }>();
  let sequence = 0;
  let tokenSequence = 0;
  let verifiedProofs = 0;

  function issueCredential(nodeId: string): BrowserCredential {
    for (const [token, record] of credentials) {
      if (record.nodeId === nodeId) credentials.delete(token);
    }
    tokenSequence += 1;
    const token = `bnc_fake_${tokenSequence}`;
    const expiresAt = new Date(now() + 900_000).toISOString();
    credentials.set(token, { nodeId, expiresAt });
    const node = nodes.get(nodeId);
    if (node) node.credentialExpiresAt = expiresAt;
    return { token, prefix: "bnc_fake_", expiresAt };
  }

  function requireNode(nodeId: string | undefined | null): BrowserNode {
    const node = nodeId ? nodes.get(nodeId) : undefined;
    if (!node) throw apiError(404, "BROWSER_NODE_UNKNOWN", "Dispositivo não encontrado.");
    return node;
  }

  const api: BrowserNodeApi = {
    async challenge(input) {
      calls.push(`challenge:${input.purpose}`);
      if (input.purpose === "RENEW") {
        if (!input.nodeId) {
          throw apiError(400, "BROWSER_NODE_ID_REQUIRED", "nodeId obrigatório para renovar.");
        }
        const node = requireNode(input.nodeId);
        if (node.status === "REVOKED") {
          throw apiError(403, "BROWSER_NODE_REVOKED", "Dispositivo revogado.");
        }
        if (node.status !== "ACTIVE") {
          throw apiError(403, "BROWSER_NODE_INACTIVE", "Dispositivo não está ativo.");
        }
        const thumbprint = await thumbprintOf(input.publicKey);
        if (node.keyThumbprint !== thumbprint) {
          throw apiError(401, "BROWSER_PROOF_INVALID", "Chave não corresponde ao dispositivo.");
        }
      } else if (input.nodeId) {
        throw apiError(400, "BROWSER_CHALLENGE_INVALID", "Desafio de registro não aceita nodeId.");
      }

      sequence += 1;
      const challengeId = `ch-${sequence}`;
      const nonce = `nonce-${sequence}`;
      const thumbprint = await thumbprintOf(input.publicKey);
      const expiresAt = new Date(now() + 120_000).toISOString();
      const payload = canonicalChallengePayload({
        purpose: input.purpose,
        challengeId,
        nonce,
        keyThumbprint: thumbprint,
        nodeId: input.nodeId ?? null,
        expiresAt,
      });
      challenges.set(challengeId, {
        purpose: input.purpose,
        nodeId: input.nodeId ?? null,
        thumbprint,
        expiresAt,
        payload,
        used: false,
      });
      return {
        challengeId,
        purpose: input.purpose,
        nonce,
        nodeId: input.nodeId ?? null,
        keyThumbprint: thumbprint,
        expiresAt,
        payload,
      };
    },

    async register(input) {
      calls.push("register");
      const challenge = challenges.get(input.challengeId);
      if (!challenge) throw apiError(404, "BROWSER_CHALLENGE_UNKNOWN", "Desafio desconhecido.");
      if (challenge.used) {
        throw apiError(409, "BROWSER_CHALLENGE_REPLAY", "Desafio já utilizado.");
      }
      const thumbprint = await thumbprintOf(input.publicKey);
      if (challenge.purpose !== "REGISTER" || challenge.thumbprint !== thumbprint) {
        throw apiError(
          409,
          "BROWSER_CHALLENGE_INVALID",
          "Desafio não corresponde a esta operação.",
        );
      }
      if (Date.parse(challenge.expiresAt) <= now()) {
        throw apiError(409, "BROWSER_CHALLENGE_EXPIRED", "Desafio expirado; peça outro.");
      }
      if (!(await verifyProof(input.publicKey, challenge.payload, input.signature))) {
        throw apiError(401, "BROWSER_PROOF_INVALID", "Assinatura do dispositivo inválida.");
      }
      if ([...nodes.values()].some((node) => node.keyThumbprint === thumbprint)) {
        throw apiError(
          409,
          "BROWSER_KEY_ALREADY_REGISTERED",
          "Chave do dispositivo já registrada; gere uma chave nova ou renove o dispositivo existente.",
        );
      }
      challenge.used = true;
      verifiedProofs += 1;
      sequence += 1;
      const nodeId = `nb_${sequence}`;
      const node: BrowserNode = {
        id: nodeId,
        displayName: input.displayName,
        status: "ACTIVE",
        keyThumbprint: thumbprint,
        limits: { ...input.limits },
        capabilities: { ...input.capabilities },
        runtimeVersion: input.runtimeVersion,
        lastSeenAt: null,
        createdAt: new Date(now()).toISOString(),
        credentialExpiresAt: null,
      };
      nodes.set(nodeId, node);
      const credential = issueCredential(nodeId);
      return {
        nodeId,
        status: node.status,
        keyThumbprint: thumbprint,
        publicKey: input.publicKey,
        credential,
        limits: { ...node.limits },
        capabilities: { ...node.capabilities },
        createdAt: node.createdAt,
      };
    },

    async renew(input) {
      calls.push("renew");
      const node = requireNode(input.nodeId);
      if (node.status === "REVOKED") {
        throw apiError(403, "BROWSER_NODE_REVOKED", "Dispositivo revogado.");
      }
      if (node.status !== "ACTIVE") {
        throw apiError(403, "BROWSER_NODE_INACTIVE", "Dispositivo não está ativo.");
      }
      const thumbprint = await thumbprintOf(input.publicKey);
      if (node.keyThumbprint !== thumbprint) {
        throw apiError(401, "BROWSER_PROOF_INVALID", "Chave não corresponde ao dispositivo.");
      }
      const challenge = challenges.get(input.challengeId);
      if (!challenge) throw apiError(404, "BROWSER_CHALLENGE_UNKNOWN", "Desafio desconhecido.");
      if (challenge.used) {
        throw apiError(409, "BROWSER_CHALLENGE_REPLAY", "Desafio já utilizado.");
      }
      if (
        challenge.purpose !== "RENEW" ||
        challenge.thumbprint !== thumbprint ||
        challenge.nodeId !== input.nodeId
      ) {
        throw apiError(
          409,
          "BROWSER_CHALLENGE_INVALID",
          "Desafio não corresponde a esta operação.",
        );
      }
      if (Date.parse(challenge.expiresAt) <= now()) {
        throw apiError(409, "BROWSER_CHALLENGE_EXPIRED", "Desafio expirado; peça outro.");
      }
      if (!(await verifyProof(input.publicKey, challenge.payload, input.signature))) {
        throw apiError(401, "BROWSER_PROOF_INVALID", "Assinatura do dispositivo inválida.");
      }
      challenge.used = true;
      verifiedProofs += 1;
      return issueCredential(node.id);
    },

    async heartbeat(token, runtimeVersion) {
      calls.push("heartbeat");
      const record = credentials.get(token);
      if (!record || Date.parse(record.expiresAt) <= now()) {
        throw apiError(
          401,
          "BROWSER_CREDENTIAL_INVALID",
          "Credencial de navegador inválida ou expirada.",
        );
      }
      const node = nodes.get(record.nodeId);
      if (!node) {
        throw apiError(
          401,
          "BROWSER_CREDENTIAL_INVALID",
          "Credencial de navegador inválida ou expirada.",
        );
      }
      if (node.status === "REVOKED") {
        throw apiError(403, "BROWSER_NODE_REVOKED", "Dispositivo revogado.");
      }
      if (node.status !== "ACTIVE") {
        throw apiError(403, "BROWSER_NODE_INACTIVE", "Dispositivo não está ativo.");
      }
      node.runtimeVersion = runtimeVersion;
      node.lastSeenAt = new Date(now()).toISOString();
      return {
        nodeId: node.id,
        status: node.status,
        serverTime: new Date(now()).toISOString(),
        limits: { ...node.limits },
        capabilities: { ...node.capabilities },
        runtimeVersion: node.runtimeVersion,
        lastSeenAt: node.lastSeenAt,
      };
    },

    async list() {
      calls.push("list");
      return [...nodes.values()].map(cloneNode);
    },

    async updateLimits(nodeId, patch) {
      calls.push("updateLimits");
      const node = requireNode(nodeId);
      if (node.status === "REVOKED") {
        throw apiError(409, "BROWSER_NODE_REVOKED", "Dispositivo revogado não muda.");
      }
      if (patch.storageMb !== undefined) node.limits.storageMb = patch.storageMb;
      if (patch.bandwidthMbps !== undefined) node.limits.bandwidthMbps = patch.bandwidthMbps;
      if (patch.processingEnabled !== undefined) {
        node.limits.processingEnabled = patch.processingEnabled;
      }
      if (patch.storageEnabled !== undefined) node.limits.storageEnabled = patch.storageEnabled;
      return cloneNode(node);
    },

    async revoke(nodeId) {
      calls.push("revoke");
      const node = requireNode(nodeId);
      if (node.status !== "REVOKED") {
        node.status = "REVOKED";
        node.credentialExpiresAt = null;
        for (const [token, record] of credentials) {
          if (record.nodeId === nodeId) credentials.delete(token);
        }
      }
      return cloneNode(node);
    },
  };

  return {
    api,
    calls,
    state: { challenges, nodes, credentials },
    verifiedProofs: () => verifiedProofs,
  };
}
