import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserIdentityStore } from "@/types/application/cooperative-network/browser-identity-store";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import { afterEach, describe, expect, it } from "vitest";

import { MemoryBrowserIdentityStore } from "../identity/memory-identity-store";
import { createFakeBrowserNodeApi } from "../testing/fake-browser-node-api";
import { BrowserNodeRuntime, validateLimits } from "./browser-node-runtime";
import { CooperativeNetworkError } from "./cooperative-error";

const CAPABILITIES: BrowserCapabilities = {
  webCrypto: true,
  indexedDb: true,
  opfs: false,
  webRtc: false,
  webWorker: false,
  wasm: false,
};

const LIMITS: BrowserNodeLimits = {
  storageMb: 512,
  bandwidthMbps: 10,
  processingEnabled: true,
  storageEnabled: true,
};

const OWNER = "user-1";

const runtimes: BrowserNodeRuntime[] = [];

function setup(
  overrides: {
    visible?: boolean;
    capabilities?: BrowserCapabilities;
    store?: BrowserIdentityStore;
    api?: BrowserNodeApi;
    heartbeatIntervalMs?: number;
  } = {},
) {
  let nowMs = Date.parse("2026-12-29T12:00:00.000Z");
  let visible = overrides.visible ?? true;
  const now = () => nowMs;
  const fake = createFakeBrowserNodeApi(now);
  const store = overrides.store ?? new MemoryBrowserIdentityStore();
  const runtime = new BrowserNodeRuntime({
    api: overrides.api ?? fake.api,
    store,
    capabilities: overrides.capabilities ?? CAPABILITIES,
    now,
    runtimeVersion: "test-runtime-1",
    heartbeatIntervalMs: overrides.heartbeatIntervalMs ?? 3_600_000,
    renewWindowMs: 120_000,
    isVisible: () => visible,
  });
  runtimes.push(runtime);
  return {
    runtime,
    fake,
    store,
    advance: (ms: number) => {
      nowMs += ms;
    },
    setVisible: (value: boolean) => {
      visible = value;
    },
  };
}

afterEach(() => {
  while (runtimes.length > 0) runtimes.pop()!.dispose();
});

describe("runtime do Browser Node", () => {
  it("não registra nem chama a rede antes de ativação explícita", async () => {
    const { runtime, fake } = setup();

    const snapshot = await runtime.bootstrap(OWNER);

    expect(snapshot.phase).toBe("inactive");
    expect(snapshot.ownerUserId).toBe(OWNER);
    expect(snapshot.nodeId).toBeNull();
    expect(fake.calls).toEqual([]);

    await runtime.tick();
    expect(fake.calls).toEqual([]);
  });

  it("ativa gerando chave não exportável, assinando o desafio e registrando com limites e capabilities", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);

    const snapshot = await runtime.activate(OWNER, {
      displayName: "  Notebook de casa  ",
      limits: LIMITS,
    });

    expect(snapshot.phase).toBe("active");
    expect(snapshot.nodeId).toMatch(/^nb_/);
    expect(snapshot.displayName).toBe("Notebook de casa");
    expect(snapshot.thumbprint).toHaveLength(43);
    expect(snapshot.serverStatus).toBe("ACTIVE");
    expect(snapshot.limits).toEqual(LIMITS);
    expect(snapshot.lastHeartbeatAt).toBeTruthy();
    expect(fake.calls).toEqual(["challenge:REGISTER", "register", "heartbeat"]);
    expect(fake.verifiedProofs()).toBe(1);

    const identity = await store.load(OWNER);
    expect(identity).not.toBeNull();
    expect(identity!.privateKey.extractable).toBe(false);
    expect(identity!.publicJwk).not.toHaveProperty("d");
    expect(identity!.publicJwk.kty).toBe("EC");
    expect(identity!.publicJwk.crv).toBe("P-256");
    expect(identity!.optedIn).toBe(true);
    expect(identity!.credential?.token).toMatch(/^bnc_fake_/);

    const node = fake.state.nodes.get(snapshot.nodeId!);
    expect(node?.limits).toEqual(LIMITS);
    expect(node?.capabilities).toEqual(CAPABILITIES);
    expect(node?.runtimeVersion).toBe("test-runtime-1");
  });

  it("recusa limites inválidos antes de gerar chave ou chamar a API", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);

    await expect(
      runtime.activate(OWNER, { limits: { ...LIMITS, storageMb: -1 } }),
    ).rejects.toMatchObject({ code: "LIMITS_INVALID" });
    await expect(
      runtime.activate(OWNER, { limits: { ...LIMITS, bandwidthMbps: 1.5 } }),
    ).rejects.toMatchObject({ code: "LIMITS_INVALID" });
    await expect(
      runtime.activate(OWNER, { limits: { ...LIMITS, storageMb: 1_048_577 } }),
    ).rejects.toMatchObject({ code: "LIMITS_INVALID" });

    expect(fake.calls).toEqual([]);
    expect(await store.load(OWNER)).toBeNull();
    expect(validateLimits({ ...LIMITS, bandwidthMbps: 0 }).bandwidthMbps).toBe(0);
  });

  it("renova a credencial curta antes de expirar, com novo desafio RENEW assinado e rotação", async () => {
    const { runtime, fake, advance } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    const firstToken = runtime.getIdentityForTests()!.credential!.token;
    const firstExpiry = runtime.getIdentityForTests()!.credential!.expiresAt;

    advance(800_000);
    await runtime.tick();

    const identity = runtime.getIdentityForTests()!;
    expect(identity.credential!.token).not.toBe(firstToken);
    expect(Date.parse(identity.credential!.expiresAt)).toBeGreaterThan(Date.parse(firstExpiry));
    expect(fake.calls.filter((call) => call === "challenge:REGISTER")).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "challenge:RENEW")).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "renew")).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(2);
    expect(fake.verifiedProofs()).toBe(2);
    expect(fake.state.credentials.has(firstToken)).toBe(false);
    expect(fake.state.credentials.has(identity.credential!.token)).toBe(true);
    expect(runtime.getSnapshot().credentialExpiresAt).toBe(identity.credential!.expiresAt);
    expect(runtime.getSnapshot().nodeId).toBe(active.nodeId);
  });

  it("renova e repete o heartbeat quando o servidor responde 401 para a credencial", async () => {
    const { runtime, fake } = setup();
    await runtime.bootstrap(OWNER);
    await runtime.activate(OWNER, { limits: LIMITS });
    const staleToken = runtime.getIdentityForTests()!.credential!.token;
    fake.state.credentials.delete(staleToken);

    await runtime.tick();

    expect(runtime.getSnapshot().errorCode).toBeNull();
    expect(fake.calls.filter((call) => call === "challenge:RENEW")).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "renew")).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(3);
    expect(runtime.getIdentityForTests()!.credential!.token).not.toBe(staleToken);
    expect(fake.state.credentials.has(runtime.getIdentityForTests()!.credential!.token)).toBe(true);
  });

  it("desativa localmente, retira consentimentos no servidor e para de enviar heartbeat", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { displayName: "Sala", limits: LIMITS });
    const heartbeatsBefore = fake.calls.filter((call) => call === "heartbeat").length;

    await runtime.deactivate(OWNER);

    const snapshot = runtime.getSnapshot();
    expect(snapshot.phase).toBe("inactive");
    expect(snapshot.nodeId).toBe(active.nodeId);
    expect(snapshot.limits).toMatchObject({ processingEnabled: false, storageEnabled: false });
    expect(snapshot.serverStatus).toBe("ACTIVE");
    expect(fake.calls).not.toContain("revoke");
    expect(fake.state.nodes.get(active.nodeId!)?.limits).toMatchObject({
      processingEnabled: false,
      storageEnabled: false,
    });

    const identity = await store.load(OWNER);
    expect(identity?.optedIn).toBe(false);
    expect(identity?.limits).toMatchObject({ processingEnabled: false, storageEnabled: false });

    const callsAfterDeactivate = fake.calls.length;
    await runtime.tick();
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(heartbeatsBefore);
    expect(fake.calls).toHaveLength(callsAfterDeactivate);
  });

  it("reativa o mesmo dispositivo sem gerar chave nova nem registrar de novo", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);
    const first = await runtime.activate(OWNER, { displayName: "Sala", limits: LIMITS });
    const firstKey = runtime.getIdentityForTests()!.privateKey;
    await runtime.deactivate(OWNER);

    const resumed = await runtime.activate(OWNER, {
      limits: { storageMb: 128, bandwidthMbps: 2, processingEnabled: true, storageEnabled: false },
    });

    expect(resumed.phase).toBe("active");
    expect(resumed.nodeId).toBe(first.nodeId);
    expect(resumed.thumbprint).toBe(first.thumbprint);
    expect(resumed.displayName).toBe("Sala");
    expect(resumed.limits).toEqual({
      storageMb: 128,
      bandwidthMbps: 2,
      processingEnabled: true,
      storageEnabled: false,
    });
    expect(runtime.getIdentityForTests()!.privateKey).toBe(firstKey);
    expect(fake.calls.filter((call) => call === "register")).toHaveLength(1);
    expect(fake.verifiedProofs()).toBe(1);
    expect((await store.load(OWNER))?.optedIn).toBe(true);
  });

  it("atualiza limites e consentimentos do dispositivo ativo", async () => {
    const { runtime, fake } = setup();
    await runtime.bootstrap(OWNER);
    await runtime.activate(OWNER, { limits: LIMITS });

    const updated = await runtime.updateLimits(OWNER, {
      storageMb: 64,
      bandwidthMbps: 3,
      processingEnabled: false,
      storageEnabled: true,
    });

    expect(updated.limits).toEqual({
      storageMb: 64,
      bandwidthMbps: 3,
      processingEnabled: false,
      storageEnabled: true,
    });
    expect(runtime.getSnapshot().limits).toEqual(updated.limits);
    expect(fake.calls.filter((call) => call === "updateLimits")).toHaveLength(1);

    await expect(runtime.updateLimits(OWNER, { ...LIMITS, storageMb: -5 })).rejects.toMatchObject({
      code: "LIMITS_INVALID",
    });
  });

  it("revoga o dispositivo local, apaga a chave do navegador e bloqueia novas operações", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });

    const revoked = await runtime.revoke(OWNER, active.nodeId!);

    expect(revoked.status).toBe("REVOKED");
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(runtime.getSnapshot().nodeId).toBeNull();
    expect(runtime.getIdentityForTests()).toBeNull();
    expect(await store.load(OWNER)).toBeNull();
    expect(fake.state.credentials.size).toBe(0);
    expect(fake.calls).toContain("revoke");

    const callsAfterRevoke = fake.calls.length;
    await runtime.tick();
    expect(fake.calls).toHaveLength(callsAfterRevoke);
  });

  it("revogar outro dispositivo da conta não apaga a identidade local", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    fake.state.nodes.set("nb_other", {
      id: "nb_other",
      displayName: "Outro",
      status: "ACTIVE",
      keyThumbprint: "other-thumbprint",
      limits: { ...LIMITS },
      capabilities: {},
      runtimeVersion: null,
      lastSeenAt: null,
      createdAt: new Date().toISOString(),
      credentialExpiresAt: null,
    });

    const revoked = await runtime.revoke(OWNER, "nb_other");

    expect(revoked.status).toBe("REVOKED");
    expect(runtime.getSnapshot().phase).toBe("active");
    expect(runtime.getSnapshot().nodeId).toBe(active.nodeId);
    expect(await store.load(OWNER)).not.toBeNull();
  });

  it("descobre revogação no heartbeat, entra em revoked e só volta após limpar os dados locais", async () => {
    const { runtime, fake, store } = setup();
    await runtime.bootstrap(OWNER);
    const active = await runtime.activate(OWNER, { limits: LIMITS });
    fake.state.nodes.get(active.nodeId!)!.status = "REVOKED";

    await runtime.tick();

    expect(runtime.getSnapshot().phase).toBe("revoked");
    expect(runtime.getSnapshot().serverStatus).toBe("REVOKED");
    expect(runtime.getSnapshot().errorCode).toBe("BROWSER_NODE_REVOKED");
    expect(runtime.getSnapshot().credentialExpiresAt).toBeNull();
    expect(runtime.getIdentityForTests()!.optedIn).toBe(false);
    expect(runtime.getIdentityForTests()!.credential).toBeNull();
    expect((await store.load(OWNER))?.serverStatus).toBe("REVOKED");

    const callsAtRevoked = fake.calls.length;
    await runtime.tick();
    await expect(runtime.activate(OWNER, { limits: LIMITS })).rejects.toMatchObject({
      code: "REVOKED",
    });
    expect(fake.calls).toHaveLength(callsAtRevoked);

    await runtime.discardLocal(OWNER);
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(await store.load(OWNER)).toBeNull();

    const fresh = await runtime.activate(OWNER, { limits: LIMITS });
    expect(fresh.phase).toBe("active");
    expect(fresh.nodeId).not.toBe(active.nodeId);
    expect(fresh.thumbprint).not.toBe(active.thumbprint);
  });

  it("para quando o navegador não tem WebCrypto/IndexedDB e não chama a rede", async () => {
    const { runtime: noCrypto, fake: fakeA } = setup({
      capabilities: { ...CAPABILITIES, webCrypto: false },
    });
    const snapshotA = await noCrypto.bootstrap(OWNER);
    expect(snapshotA.phase).toBe("unsupported");
    await expect(noCrypto.activate(OWNER, { limits: LIMITS })).rejects.toMatchObject({
      code: "UNSUPPORTED",
    });
    expect(fakeA.calls).toEqual([]);

    const { runtime: noIndexedDb, fake: fakeB } = setup({
      capabilities: { ...CAPABILITIES, indexedDb: false },
    });
    expect((await noIndexedDb.bootstrap(OWNER)).phase).toBe("unsupported");
    expect(fakeB.calls).toEqual([]);
  });

  it("expõe erro de armazenamento indisponível sem cair em registro silencioso", async () => {
    const brokenStore: BrowserIdentityStore = {
      load: async () => {
        throw new Error("IndexedDB bloqueado");
      },
      save: async () => undefined,
      clear: async () => undefined,
    };
    const { runtime, fake } = setup({ store: brokenStore });

    const snapshot = await runtime.bootstrap(OWNER);
    expect(snapshot.phase).toBe("error");
    expect(snapshot.errorCode).toBe("STORE_UNAVAILABLE");

    await expect(runtime.activate(OWNER, { limits: LIMITS })).rejects.toMatchObject({
      code: "STORE_UNAVAILABLE",
    });
    expect(fake.calls).toEqual([]);
  });

  it("propaga erro de desafio/registro sem gravar identidade parcial", async () => {
    const { api: realApi, calls } = createFakeBrowserNodeApi(() =>
      Date.parse("2026-12-29T12:00:00.000Z"),
    );
    const wrongChallenge: BrowserNodeApi = {
      ...realApi,
      async challenge(input) {
        const challenge = await realApi.challenge(input);
        return { ...challenge, keyThumbprint: "outra-chave" };
      },
    };
    const { runtime, store } = setup({ api: wrongChallenge });
    await runtime.bootstrap(OWNER);

    await expect(runtime.activate(OWNER, { limits: LIMITS })).rejects.toMatchObject({
      code: "CHALLENGE_MISMATCH",
    });
    expect(calls).not.toContain("register");
    expect(await store.load(OWNER)).toBeNull();
    expect(runtime.getSnapshot().phase).toBe("inactive");
    expect(runtime.getSnapshot().errorCode).toBe("CHALLENGE_MISMATCH");
  });

  it("pede socorro à API quando o registro devolve erro e não guarda chave local", async () => {
    const { api: realApi } = createFakeBrowserNodeApi(() => Date.parse("2026-12-29T12:00:00.000Z"));
    const failing: BrowserNodeApi = {
      ...realApi,
      async register() {
        throw Object.assign(new Error("Assinatura do dispositivo inválida."), {
          status: 401,
          code: "BROWSER_PROOF_INVALID",
        });
      },
    };
    const { runtime, store } = setup({ api: failing });
    await runtime.bootstrap(OWNER);

    await expect(runtime.activate(OWNER, { limits: LIMITS })).rejects.toMatchObject({
      code: "BROWSER_PROOF_INVALID",
    });
    expect(await store.load(OWNER)).toBeNull();
    expect(runtime.getSnapshot().phase).toBe("inactive");
  });

  it("respeita aba em segundo plano e suspensão: sem heartbeat enquanto invisível ou suspenso", async () => {
    const { runtime, fake, setVisible } = setup({ visible: false });
    await runtime.bootstrap(OWNER);

    const snapshot = await runtime.activate(OWNER, { limits: LIMITS });
    expect(snapshot.phase).toBe("active");
    expect(snapshot.lastHeartbeatAt).toBeNull();
    expect(fake.calls).toEqual(["challenge:REGISTER", "register"]);

    await runtime.tick();
    expect(fake.calls).toEqual(["challenge:REGISTER", "register"]);

    setVisible(true);
    await runtime.tick();
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(1);

    runtime.suspend();
    await runtime.tick();
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(1);

    await runtime.bootstrap(OWNER);
    expect(fake.calls.filter((call) => call === "heartbeat")).toHaveLength(2);
    expect(runtime.getSnapshot().phase).toBe("active");
  });

  it("quando a API falha no heartbeat, mantém a fase ativa e expõe o código do erro", async () => {
    const { api: realApi } = createFakeBrowserNodeApi(() => Date.parse("2026-12-29T12:00:00.000Z"));
    let failHeartbeat = false;
    const flaky: BrowserNodeApi = {
      ...realApi,
      async heartbeat(token, runtimeVersion) {
        if (failHeartbeat) {
          throw Object.assign(new Error("Servidor fora do ar."), {
            status: 503,
            code: "HEARTBEAT_UNAVAILABLE",
          });
        }
        return realApi.heartbeat(token, runtimeVersion);
      },
    };
    const { runtime } = setup({ api: flaky });
    await runtime.bootstrap(OWNER);
    await runtime.activate(OWNER, { limits: LIMITS });

    failHeartbeat = true;
    await runtime.tick();

    expect(runtime.getSnapshot().phase).toBe("active");
    expect(runtime.getSnapshot().errorCode).toBe("HEARTBEAT_UNAVAILABLE");
  });

  it("erro do tipo CooperativeNetworkError mantém código estável", () => {
    const error = new CooperativeNetworkError("LIMITS_INVALID", "Limites inválidos.");
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe("LIMITS_INVALID");
    expect(error.message).toBe("Limites inválidos.");
  });
});
