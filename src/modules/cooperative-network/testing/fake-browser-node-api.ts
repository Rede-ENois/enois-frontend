import type { BrowserConsumedPermission } from "@/types/application/cooperative-network/browser-consumed-permission";
import type { BrowserCredential } from "@/types/application/cooperative-network/browser-credential";
import type { BrowserNode } from "@/types/application/cooperative-network/browser-node";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserPeer } from "@/types/application/cooperative-network/browser-peer";
import type { BrowserPermission } from "@/types/application/cooperative-network/browser-permission";
import type { BrowserPermissionScope } from "@/types/application/cooperative-network/browser-permission-scope";
import type { BrowserPublicJwk } from "@/types/application/cooperative-network/browser-public-jwk";
import type { BrowserSignal } from "@/types/application/cooperative-network/browser-signal";
import type { BrowserSignalKind } from "@/types/application/cooperative-network/browser-signal-kind";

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

function clonePermission(permission: BrowserPermission): BrowserPermission {
  return { ...permission };
}

const USE_NONCE = /^[A-Za-z0-9._:-]{1,128}$/;
const SESSION_ID = /^[A-Za-z0-9_-]{16,64}$/;
const SIGNAL_KINDS: BrowserSignalKind[] = ["OFFER", "ANSWER", "ICE"];
const SIGNAL_TTL_MS = 120_000;
const MAX_SIGNAL_PAYLOAD_CHARS = 32 * 1024;
const MAX_PENDING_SIGNALS = 100;
const PEER_STALE_AFTER_MS = 180_000;

/**
 * Servidor falso dos contratos BROWSER para testes do runtime e da tela: guarda desafios de uso
 * único, confere assinatura P1363 de verdade com WebCrypto, rotaciona credencial ao renovar e
 * bloqueia operações depois da revogação. Espelha as regras de `BrowserNodeService` (V409) e do
 * `BrowserPermissionService` (etapa D).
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
  const publicKeys = new Map<string, BrowserPublicJwk>();
  const credentials = new Map<string, { nodeId: string; expiresAt: string }>();
  const permissions = new Map<string, BrowserPermission[]>();
  const permissionUses = new Map<string, Set<string>>(); // permissionId -> nonces
  const signals = new Map<string, BrowserSignal>();
  let sequence = 0;
  let tokenSequence = 0;
  let permissionSequence = 0;
  let signalSequence = 0;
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

  function permissionView(permission: BrowserPermission): BrowserPermission {
    return clonePermission(permission);
  }

  function requireUsableNode(node: BrowserNode): void {
    if (node.status === "REVOKED") {
      throw apiError(409, "BROWSER_NODE_REVOKED", "Dispositivo revogado.");
    }
    if (node.status !== "ACTIVE") {
      throw apiError(403, "BROWSER_NODE_INACTIVE", "Dispositivo não está ativo.");
    }
  }

  function requireScopeEligible(node: BrowserNode, scope: BrowserPermissionScope): void {
    const capabilities = node.capabilities ?? {};
    if (scope === "TASK_EXECUTE") {
      if (!node.limits.processingEnabled) {
        throw apiError(
          409,
          "BROWSER_PERMISSION_CONSENT_REQUIRED",
          "Processamento cooperativo desligado pelo dono.",
        );
      }
      if (capabilities.webWorker !== true || capabilities.webCrypto !== true) {
        throw apiError(
          409,
          "BROWSER_PERMISSION_CAPABILITY_MISSING",
          "Dispositivo não declarou webWorker e webCrypto.",
        );
      }
      return;
    }
    if (!node.limits.storageEnabled || (node.limits.storageMb ?? 0) <= 0) {
      throw apiError(
        409,
        "BROWSER_PERMISSION_CONSENT_REQUIRED",
        "Armazenamento cooperativo desligado ou sem cota.",
      );
    }
    if (capabilities.indexedDb !== true) {
      throw apiError(
        409,
        "BROWSER_PERMISSION_CAPABILITY_MISSING",
        "Dispositivo não declarou indexedDb.",
      );
    }
  }

  function requireNode(nodeId: string | undefined | null): BrowserNode {
    const node = nodeId ? nodes.get(nodeId) : undefined;
    if (!node) throw apiError(404, "BROWSER_NODE_UNKNOWN", "Dispositivo não encontrado.");
    return node;
  }

  function requireDevice(token: string | undefined | null): BrowserNode {
    const record = token ? credentials.get(token) : undefined;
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
    return node;
  }

  function requireAuthorizedPeer(caller: BrowserNode, peerNodeId: string): BrowserNode {
    if (typeof peerNodeId !== "string" || !peerNodeId.trim()) {
      throw apiError(400, "BROWSER_SIGNAL_INVALID", "Destinatário ausente.");
    }
    if (peerNodeId === caller.id) {
      throw apiError(400, "BROWSER_SIGNAL_SELF", "Não há sinalização para o próprio dispositivo.");
    }
    const peer = nodes.get(peerNodeId);
    if (!peer) throw apiError(404, "BROWSER_PEER_UNKNOWN", "Par não encontrado.");
    if (peer.status !== "ACTIVE") {
      throw apiError(403, "BROWSER_PEER_NOT_AUTHORIZED", "Par não está autorizado a participar.");
    }
    const lastSeen = peer.lastSeenAt ? Date.parse(peer.lastSeenAt) : NaN;
    if (!Number.isFinite(lastSeen) || lastSeen <= now() - PEER_STALE_AFTER_MS) {
      throw apiError(403, "BROWSER_PEER_NOT_AUTHORIZED", "Par sem heartbeat recente.");
    }
    if (peer.capabilities?.webRtc !== true) {
      throw apiError(409, "BROWSER_PEER_UNSUPPORTED", "Par não declarou WebRTC.");
    }
    return peer;
  }

  function peerView(node: BrowserNode): BrowserPeer {
    const publicKey = publicKeys.get(node.id);
    if (!publicKey) throw apiError(404, "BROWSER_PEER_UNKNOWN", "Par não encontrado.");
    return {
      nodeId: node.id,
      displayName: node.displayName,
      publicKey: { ...publicKey },
      keyThumbprint: node.keyThumbprint,
      capabilities: { ...node.capabilities },
      runtimeVersion: node.runtimeVersion,
      lastSeenAt: node.lastSeenAt,
    };
  }

  function permissionById(nodeId: string, permissionId: string): BrowserPermission | undefined {
    return permissions.get(nodeId)?.find((p) => p.id === permissionId);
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
      publicKeys.set(nodeId, input.publicKey);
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
        // Cascata: revoga todas as permissões do dispositivo com NODE_REVOKED.
        const nodePermissions = permissions.get(nodeId) ?? [];
        const nowIso = new Date(now()).toISOString();
        for (const p of nodePermissions) {
          if (!p.revokedAt) {
            p.revokedAt = nowIso;
            p.revokedBy = nodeId;
            p.revokedReason = "NODE_REVOKED";
            p.status = "REVOKED";
          }
        }
      }
      return cloneNode(node);
    },

    async permissions(nodeId) {
      calls.push("permissions");
      requireNode(nodeId);
      return (permissions.get(nodeId) ?? []).map(permissionView);
    },

    async grantPermission(nodeId, scope, ttlSeconds) {
      calls.push("grantPermission");
      const node = requireNode(nodeId);
      requireUsableNode(node);
      if (scope !== "TASK_EXECUTE" && scope !== "STORAGE_STORE") {
        throw apiError(400, "BROWSER_PERMISSION_SCOPE_INVALID", "Escopo de permissão inválido.");
      }
      const ttl = ttlSeconds == null ? 300 : ttlSeconds;
      if (ttl < 30 || ttl > 900) {
        throw apiError(
          400,
          "BROWSER_PERMISSION_TTL_INVALID",
          "Validade fora da faixa permitida (30 a 900 segundos).",
        );
      }
      requireScopeEligible(node, scope);

      // Revoga permissões anteriores do mesmo escopo como SUPERSEDED.
      const nowIso = new Date(now()).toISOString();
      const nodePermissions = permissions.get(nodeId) ?? [];
      for (const p of nodePermissions) {
        if (p.scope === scope && p.status === "ACTIVE") {
          p.revokedAt = nowIso;
          p.revokedBy = nodeId;
          p.revokedReason = "SUPERSEDED";
          p.status = "SUPERSEDED";
        }
      }

      const generation = Math.max(0, ...nodePermissions.map((p) => p.generation), 0) + 1;
      const permission: BrowserPermission = {
        id: `bp_${++permissionSequence}`,
        nodeId,
        scope,
        generation,
        status: "ACTIVE",
        expiresAt: new Date(now() + ttl * 1000).toISOString(),
        createdAt: nowIso,
        revokedAt: null,
        revokedBy: null,
        revokedReason: null,
      };
      nodePermissions.push(permission);
      permissions.set(nodeId, nodePermissions);
      return permissionView(permission);
    },

    async revokePermission(nodeId, permissionId) {
      calls.push("revokePermission");
      requireNode(nodeId);
      const permission = permissionById(nodeId, permissionId);
      if (!permission) {
        throw apiError(404, "BROWSER_PERMISSION_UNKNOWN", "Permissão não encontrada.");
      }
      if (permission.revokedAt) {
        return permissionView(permission);
      }
      const nowIso = new Date(now()).toISOString();
      permission.revokedAt = nowIso;
      permission.revokedBy = nodeId;
      permission.revokedReason = "OWNER_REVOKED";
      permission.status = "REVOKED";
      return permissionView(permission);
    },

    async myPermissions(token) {
      calls.push("myPermissions");
      const node = requireDevice(token);
      return (permissions.get(node.id) ?? []).map(permissionView);
    },

    async consumePermission(token, input) {
      calls.push("consumePermission");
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

      const { permissionId, scope, generation, useNonce } = input;
      if (!permissionId) {
        throw apiError(400, "BROWSER_PERMISSION_REQUIRED", "permissionId obrigatório.");
      }
      if (scope !== "TASK_EXECUTE" && scope !== "STORAGE_STORE") {
        throw apiError(400, "BROWSER_PERMISSION_SCOPE_INVALID", "Escopo de permissão inválido.");
      }
      if (!generation || generation < 1) {
        throw apiError(400, "BROWSER_PERMISSION_REQUIRED", "generation obrigatória.");
      }
      if (!useNonce || !USE_NONCE.test(useNonce)) {
        throw apiError(
          400,
          "BROWSER_PERMISSION_USE_INVALID",
          "useNonce obrigatório (1 a 128 caracteres entre letras, números, ponto, dois pontos, hífen e sublinhado).",
        );
      }

      const permission = permissionById(node.id, permissionId);
      if (!permission) {
        throw apiError(404, "BROWSER_PERMISSION_UNKNOWN", "Permissão não encontrada.");
      }
      if (permission.scope !== scope) {
        throw apiError(
          403,
          "BROWSER_PERMISSION_SCOPE_DENIED",
          "Permissão não vale para este escopo.",
        );
      }
      if (permission.generation !== generation) {
        throw apiError(409, "BROWSER_PERMISSION_STALE", "Geração da permissão divergente.");
      }
      if (permission.revokedAt) {
        if (permission.revokedReason === "SUPERSEDED") {
          throw apiError(
            409,
            "BROWSER_PERMISSION_STALE",
            "Permissão superada por uma concessão mais nova.",
          );
        }
        throw apiError(403, "BROWSER_PERMISSION_REVOKED", "Permissão revogada.");
      }
      if (Date.parse(permission.expiresAt!) <= now()) {
        throw apiError(
          409,
          "BROWSER_PERMISSION_EXPIRED",
          "Permissão expirada; peça outra ao dono.",
        );
      }

      requireScopeEligible(node, scope);

      const nonces = permissionUses.get(permissionId) ?? new Set<string>();
      if (nonces.has(useNonce)) {
        throw apiError(
          409,
          "BROWSER_PERMISSION_REPLAY",
          "Uso já consumido; operação repetida bloqueada.",
        );
      }
      nonces.add(useNonce);
      permissionUses.set(permissionId, nonces);

      return {
        permissionId: permission.id,
        nodeId: permission.nodeId,
        scope: permission.scope,
        generation: permission.generation,
        expiresAt: permission.expiresAt!,
        useNonce,
        usedAt: new Date(now()).toISOString(),
        serverTime: new Date(now()).toISOString(),
      };
    },

    async listPeers(token) {
      calls.push("listPeers");
      const caller = requireDevice(token);
      const cutoff = now() - PEER_STALE_AFTER_MS;
      return [...nodes.values()]
        .filter((node) => node.id !== caller.id)
        .filter((node) => node.status === "ACTIVE")
        .filter((node) => {
          const lastSeen = node.lastSeenAt ? Date.parse(node.lastSeenAt) : NaN;
          return Number.isFinite(lastSeen) && lastSeen > cutoff;
        })
        .filter((node) => node.capabilities?.webRtc === true)
        .slice(0, 200)
        .map(peerView);
    },

    async getPeer(token, peerNodeId) {
      calls.push("getPeer");
      const caller = requireDevice(token);
      return peerView(requireAuthorizedPeer(caller, peerNodeId));
    },

    async sendSignal(token, input) {
      calls.push("sendSignal");
      const caller = requireDevice(token);
      if (!input || typeof input.sessionId !== "string" || !SESSION_ID.test(input.sessionId)) {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Sessão P2P inválida.");
      }
      if (!SIGNAL_KINDS.includes(input.kind)) {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Tipo de sinal inválido.");
      }
      if (
        typeof input.payload !== "string" ||
        !input.payload.trim() ||
        input.payload.length > MAX_SIGNAL_PAYLOAD_CHARS
      ) {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Payload do sinal ausente ou grande demais.");
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(input.payload);
      } catch {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Payload do sinal não é JSON válido.");
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Payload do sinal deve ser um objeto JSON.");
      }
      const target = requireAuthorizedPeer(caller, input.toNodeId);
      for (const [id, pending] of signals) {
        if (Date.parse(pending.expiresAt) <= now()) signals.delete(id);
      }
      let pendingCount = 0;
      for (const pending of signals.values()) {
        if (pending.toNodeId === target.id) pendingCount += 1;
      }
      if (pendingCount >= MAX_PENDING_SIGNALS) {
        throw apiError(429, "BROWSER_SIGNAL_QUEUE_FULL", "Caixa de sinalização do par cheia.");
      }
      signalSequence += 1;
      const createdAt = new Date(now()).toISOString();
      const signal: BrowserSignal = {
        id: `nbs_fake_${signalSequence}`,
        fromNodeId: caller.id,
        toNodeId: target.id,
        sessionId: input.sessionId,
        kind: input.kind,
        payload: input.payload,
        createdAt,
        expiresAt: new Date(now() + SIGNAL_TTL_MS).toISOString(),
      };
      signals.set(signal.id, signal);
      return { ...signal };
    },

    async pollSignals(token, sessionId) {
      calls.push("pollSignals");
      const caller = requireDevice(token);
      if (sessionId !== undefined && !SESSION_ID.test(sessionId)) {
        throw apiError(400, "BROWSER_SIGNAL_INVALID", "Sessão P2P inválida.");
      }
      return [...signals.values()]
        .filter((signal) => signal.toNodeId === caller.id)
        .filter((signal) => Date.parse(signal.expiresAt) > now())
        .filter((signal) => sessionId === undefined || signal.sessionId === sessionId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .slice(0, 100)
        .map((signal) => ({ ...signal }));
    },

    async ackSignal(token, signalId) {
      calls.push("ackSignal");
      const caller = requireDevice(token);
      const signal = signals.get(signalId);
      if (!signal || signal.toNodeId !== caller.id) {
        throw apiError(404, "BROWSER_SIGNAL_UNKNOWN", "Sinal desconhecido ou já consumido.");
      }
      signals.delete(signalId);
    },
  };

  return {
    api,
    calls,
    state: { challenges, nodes, publicKeys, credentials, permissions, permissionUses, signals },
    verifiedProofs: () => verifiedProofs,
  };
}
