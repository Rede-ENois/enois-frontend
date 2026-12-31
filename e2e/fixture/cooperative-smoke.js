import * as offlineCache from "/src/lib/offline-cache.ts";
import { IndexedDbBrowserDiscoveryStore } from "/src/modules/cooperative-network/discovery/indexeddb-discovery-store.ts";
import {
  generateDeviceKey,
  signDevicePayload,
  verifyDeviceSignature,
} from "/src/modules/cooperative-network/identity/device-key.ts";
import { IndexedDbBrowserIdentityStore } from "/src/modules/cooperative-network/identity/indexeddb-identity-store.ts";
import { createWebRtcTransportFactory } from "/src/modules/cooperative-network/p2p/web-rtc-transport.ts";
import {
  encryptFragment,
  generateFragmentId,
  generateStorageKey,
} from "/src/modules/cooperative-network/storage/fragment-crypto.ts";
import { OpfsBrowserFragmentStore } from "/src/modules/cooperative-network/storage/opfs-fragment-store.ts";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runOpfs() {
  if (!OpfsBrowserFragmentStore.isAvailable()) {
    throw new Error("OPFS indisponível neste navegador");
  }
  const store = new OpfsBrowserFragmentStore();
  const key = await generateStorageKey();
  const ownerNodeId = "nd_smoke_opfs";
  const fragmentId = generateFragmentId();
  const now = Date.now();
  const plaintext = new TextEncoder().encode("enois-smoke-opfs-segredo");
  const encrypted = await encryptFragment({
    key,
    ownerNodeId,
    fragmentId,
    createdAt: now,
    expiresAt: now + 60_000,
    plaintext,
  });
  const stored = {
    manifest: encrypted.manifest,
    ciphertextBase64Url: encrypted.ciphertextBase64Url,
  };
  await store.put(ownerNodeId, stored);
  const read = await store.get(ownerNodeId, fragmentId);
  if (!read || read.ciphertextBase64Url !== stored.ciphertextBase64Url) {
    throw new Error("OPFS não devolveu o fragmento gravado");
  }
  const listed = await store.list(ownerNodeId);
  if (listed.length !== 1 || listed[0].digestBase64Url !== stored.manifest.digestBase64Url) {
    throw new Error("OPFS list não reconheceu o manifesto");
  }
  const root = await navigator.storage.getDirectory();
  const ownerDir = await (
    await root.getDirectoryHandle("enois-fragments")
  ).getDirectoryHandle(ownerNodeId);
  const rawFile = await (await ownerDir.getFileHandle(`${fragmentId}.json`)).getFile();
  const rawText = await rawFile.text();
  if (!rawText.includes(stored.manifest.digestBase64Url) || rawText.includes("enois-smoke-opfs")) {
    throw new Error("arquivo OPFS não guarda só o ciphertext");
  }
  const removed = await store.delete(ownerNodeId, fragmentId);
  const afterDelete = await store.get(ownerNodeId, fragmentId);
  await store.clearAll();
  if (!removed || afterDelete !== null || (await store.count()) !== 0) {
    throw new Error("OPFS não apagou o fragmento");
  }
  return {
    backend: "opfs",
    bytes: stored.manifest.byteLength,
    digest: stored.manifest.digestBase64Url,
  };
}

async function runIndexedDb() {
  const key = await generateDeviceKey();
  const ownerUserId = "user_smoke_idb";
  const capabilities = {
    webCrypto: Boolean(globalThis.crypto?.subtle),
    indexedDb: "indexedDB" in globalThis,
    opfs: OpfsBrowserFragmentStore.isAvailable(),
    webRtc: typeof globalThis.RTCPeerConnection === "function",
    webWorker: typeof globalThis.Worker === "function",
    wasm: typeof globalThis.WebAssembly === "object",
  };
  const identity = {
    version: 1,
    ownerUserId,
    privateKey: key.privateKey,
    publicKey: key.publicKey,
    publicJwk: key.publicJwk,
    thumbprint: key.thumbprint,
    nodeId: null,
    displayName: null,
    credential: null,
    limits: {
      storageMb: 256,
      bandwidthMbps: 5,
      processingEnabled: false,
      storageEnabled: false,
    },
    capabilities,
    runtimeVersion: "smoke",
    optedIn: false,
    serverStatus: null,
    registeredAt: null,
    lastHeartbeatAt: null,
  };
  const identities = new IndexedDbBrowserIdentityStore();
  await identities.save(identity);
  const loaded = await identities.load(ownerUserId);
  if (
    !loaded ||
    loaded.thumbprint !== key.thumbprint ||
    loaded.privateKey.extractable !== false ||
    loaded.publicJwk.x !== key.publicJwk.x
  ) {
    throw new Error("IndexedDB não preservou a identidade não exportável");
  }
  const payload = "enois-smoke-idb";
  const signature = await signDevicePayload(loaded.privateKey, payload);
  const valid = await verifyDeviceSignature(loaded.publicJwk, payload, signature);
  if (!valid) {
    throw new Error("chave privada carregada do IndexedDB não assina");
  }
  await identities.clear(ownerUserId);
  if ((await identities.load(ownerUserId)) !== null) {
    throw new Error("IndexedDB não apagou a identidade");
  }

  const discovery = new IndexedDbBrowserDiscoveryStore();
  const state = { version: 1, trusted: [], entries: [], updatedAt: Date.now() };
  await discovery.save(ownerUserId, state);
  const loadedState = await discovery.load(ownerUserId);
  if (!loadedState || loadedState.updatedAt !== state.updatedAt) {
    throw new Error("IndexedDB de descoberta não preservou o estado");
  }
  await discovery.clear(ownerUserId);
  if ((await discovery.load(ownerUserId)) !== null) {
    throw new Error("IndexedDB de descoberta não apagou o estado");
  }
  return {
    thumbprint: loaded.thumbprint,
    privateKeyExtractable: loaded.privateKey.extractable,
    signatureValid: valid,
    capabilities,
  };
}

async function runCache() {
  if (typeof globalThis.caches === "undefined") {
    throw new Error("Cache Storage indisponível neste navegador");
  }
  globalThis.localStorage.setItem("session_active", "1");
  globalThis.localStorage.setItem("current_user", JSON.stringify({ id: "user_smoke_cache" }));
  const path = "/feed/public";
  const payload = { items: [{ id: "post_smoke", title: "Enóis" }] };
  await offlineCache.storeOfflineResponse(
    path,
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
  const cached = await offlineCache.readOfflineResponse(path);
  const body = cached ? await cached.json() : null;
  const cacheNames = await caches.keys();
  const cache = await caches.open(offlineCache.OFFLINE_DATA_CACHE);
  const keys = await cache.keys();
  const shared = await offlineCache.readSharedOfflineBody(path);
  await offlineCache.clearOfflineCache();
  const namesAfterClear = await caches.keys();
  globalThis.localStorage.removeItem("session_active");
  globalThis.localStorage.removeItem("current_user");
  if (
    !cached ||
    cached.headers.get("x-enois-offline") !== "1" ||
    JSON.stringify(body) !== JSON.stringify(payload) ||
    !cacheNames.includes(offlineCache.OFFLINE_DATA_CACHE) ||
    keys.length === 0 ||
    !shared ||
    JSON.stringify(JSON.parse(shared)) !== JSON.stringify(payload) ||
    namesAfterClear.includes(offlineCache.OFFLINE_DATA_CACHE)
  ) {
    throw new Error("Cache Storage não devolveu/limpou a resposta offline");
  }
  return { cache: offlineCache.OFFLINE_DATA_CACHE, entries: keys.length, cleared: true };
}

async function runWebRtc() {
  if (typeof globalThis.RTCPeerConnection !== "function") {
    throw new Error("RTCPeerConnection indisponível neste navegador");
  }
  const factory = createWebRtcTransportFactory({ iceServers: [] });
  if (!factory.supported) {
    throw new Error("fábrica WebRTC não suportada neste navegador");
  }
  const initiator = factory.create({
    remoteNodeId: "peer_b",
    sessionId: "sess_smoke_00000001",
    role: "initiator",
  });
  const responder = factory.create({
    remoteNodeId: "peer_a",
    sessionId: "sess_smoke_00000001",
    role: "responder",
  });
  let openA = false;
  let openB = false;
  let receivedByA = "";
  let receivedByB = "";
  const pendingForA = [];
  const pendingForB = [];
  const flush = async () => {
    const toA = pendingForA.splice(0);
    for (const candidate of toA) {
      try {
        await initiator.addIceCandidate(candidate);
      } catch {
        pendingForA.push(candidate);
      }
    }
    const toB = pendingForB.splice(0);
    for (const candidate of toB) {
      try {
        await responder.addIceCandidate(candidate);
      } catch {
        pendingForB.push(candidate);
      }
    }
  };
  initiator.setHandlers({
    onIceCandidate: (candidate) => pendingForB.push(candidate),
    onOpen: () => {
      openA = true;
    },
    onMessage: (text) => {
      receivedByA = text;
    },
    onClose: () => {},
  });
  responder.setHandlers({
    onIceCandidate: (candidate) => pendingForA.push(candidate),
    onOpen: () => {
      openB = true;
    },
    onMessage: (text) => {
      receivedByB = text;
      if (text === "ping-enois-smoke") responder.send("pong-enois-smoke");
    },
    onClose: () => {},
  });
  const offer = await initiator.createOffer();
  const answer = await responder.acceptOffer(offer);
  await initiator.acceptAnswer(answer);
  const deadline = Date.now() + 15_000;
  while ((!openA || !openB) && Date.now() < deadline) {
    await flush();
    await delay(50);
  }
  await flush();
  if (!openA || !openB) {
    initiator.close();
    responder.close();
    throw new Error("Data Channel WebRTC não abriu no prazo");
  }
  if (!initiator.send("ping-enois-smoke")) {
    throw new Error("send WebRTC recusou o quadro");
  }
  while ((!receivedByB || !receivedByA) && Date.now() < deadline) {
    await flush();
    await delay(50);
  }
  const path = await initiator.getPath();
  initiator.close();
  responder.close();
  if (receivedByB !== "ping-enois-smoke" || receivedByA !== "pong-enois-smoke") {
    throw new Error("Data Channel WebRTC não entregou as mensagens nos dois sentidos");
  }
  return { open: true, receivedByB, receivedByA, path };
}

globalThis.__enoisCoopSmoke = { runOpfs, runIndexedDb, runCache, runWebRtc };
