// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
}));

vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();
  return { ...actual, api: apiMocks };
});

const { ApiError } = await import("@/lib/api-client");
const { HttpBrowserNodeApi } = await import("./http-browser-node-api");

const LIMITS = {
  storageMb: 256,
  bandwidthMbps: 5,
  processingEnabled: false,
  storageEnabled: false,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  apiMocks.post.mockReset();
  apiMocks.get.mockReset();
  apiMocks.patch.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HttpBrowserNodeApi", () => {
  it("manda desafio público sem cookie de sessão, com origem declarada e sem Authorization", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        body: {
          challengeId: "ch_1",
          purpose: "REGISTER",
          nonce: "n",
          nodeId: null,
          keyThumbprint: "tp",
          expiresAt: "2026-12-29T12:02:00.000Z",
          payload: "payload",
        },
      }),
    );
    const api = new HttpBrowserNodeApi();

    const challenge = await api.challenge({
      purpose: "REGISTER",
      publicKey: { kty: "EC", crv: "P-256", x: "x", y: "y" },
    });

    expect(challenge.challengeId).toBe("ch_1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/challenge");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    const headers = init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Authorization).toBeUndefined();
    expect(headers["X-Client-Origin"]).toBe(window.location.origin);
    expect(JSON.parse(String(init.body))).toEqual({
      purpose: "REGISTER",
      publicKey: { kty: "EC", crv: "P-256", x: "x", y: "y" },
    });
  });

  it("manda heartbeat público com Bearer do dispositivo e sem cookie de sessão", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        nodeId: "nb_1",
        status: "ACTIVE",
        serverTime: "2026-12-29T12:00:00.000Z",
        limits: LIMITS,
        capabilities: {},
        runtimeVersion: "0.1.0",
        lastSeenAt: "2026-12-29T12:00:00.000Z",
      }),
    );
    const api = new HttpBrowserNodeApi();

    const heartbeat = await api.heartbeat("bnc_token", "0.1.0");

    expect(heartbeat.nodeId).toBe("nb_1");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/heartbeat");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
    expect(JSON.parse(String(init.body))).toEqual({ runtimeVersion: "0.1.0" });
  });

  it("traduz erro HTTP do servidor em ApiError com status e código", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ code: "BROWSER_NODE_REVOKED", message: "Dispositivo revogado." }, 403),
    );
    const api = new HttpBrowserNodeApi();

    await expect(api.heartbeat("bnc_token", "0.1.0")).rejects.toMatchObject({
      status: 403,
      code: "BROWSER_NODE_REVOKED",
      message: "Dispositivo revogado.",
    });
    await expect(api.heartbeat("bnc_token", "0.1.0")).rejects.toBeInstanceOf(ApiError);
  });

  it("traduz falha de rede em ApiError 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const api = new HttpBrowserNodeApi();

    await expect(
      api.challenge({
        purpose: "REGISTER",
        publicKey: { kty: "EC", crv: "P-256", x: "x", y: "y" },
      }),
    ).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("usa o cliente de sessão nas rotas da conta (registro, lista, limites e revogação)", async () => {
    apiMocks.post.mockResolvedValueOnce({ nodeId: "nb_1" });
    apiMocks.get.mockResolvedValueOnce([{ id: "nb_1" }]);
    apiMocks.patch.mockResolvedValueOnce({ id: "nb_1" });
    apiMocks.post.mockResolvedValueOnce({ id: "nb_1", status: "REVOKED" });
    const api = new HttpBrowserNodeApi();

    await api.register({
      displayName: "Notebook",
      publicKey: { kty: "EC", crv: "P-256", x: "x", y: "y" },
      challengeId: "ch_1",
      signature: "sig",
      runtimeVersion: "0.1.0",
      limits: LIMITS,
      capabilities: {
        webCrypto: true,
        indexedDb: true,
        opfs: false,
        webRtc: false,
        webWorker: false,
        wasm: false,
      },
    });
    await api.list();
    await api.updateLimits("nb_1", { storageMb: 64 });
    await api.revoke("nb_1");

    expect(apiMocks.post).toHaveBeenNthCalledWith(1, "/network/browser-nodes", expect.any(Object));
    expect(apiMocks.get).toHaveBeenCalledWith("/network/browser-nodes");
    expect(apiMocks.patch).toHaveBeenCalledWith("/network/browser-nodes/nb_1", { storageMb: 64 });
    expect(apiMocks.post).toHaveBeenNthCalledWith(2, "/network/browser-nodes/nb_1/revoke");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa o cliente de sessão para listar permissões de um nó", async () => {
    apiMocks.get.mockResolvedValueOnce([
      {
        id: "bp_1",
        nodeId: "nb_1",
        scope: "TASK_EXECUTE",
        generation: 1,
        status: "ACTIVE",
        expiresAt: "2026-12-29T12:05:00.000Z",
        createdAt: "2026-12-29T12:00:00.000Z",
        revokedAt: null,
        revokedBy: null,
        revokedReason: null,
      },
    ]);
    const api = new HttpBrowserNodeApi();

    const permissions = await api.permissions("nb_1");

    expect(permissions).toHaveLength(1);
    expect(permissions[0].scope).toBe("TASK_EXECUTE");
    expect(apiMocks.get).toHaveBeenCalledWith("/network/browser-nodes/nb_1/permissions");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa o cliente de sessão para conceder permissão", async () => {
    apiMocks.post.mockResolvedValueOnce({
      id: "bp_1",
      nodeId: "nb_1",
      scope: "TASK_EXECUTE",
      generation: 1,
      status: "ACTIVE",
      expiresAt: "2026-12-29T12:05:00.000Z",
      createdAt: "2026-12-29T12:00:00.000Z",
      revokedAt: null,
      revokedBy: null,
      revokedReason: null,
    });
    const api = new HttpBrowserNodeApi();

    const permission = await api.grantPermission("nb_1", "TASK_EXECUTE", 300);

    expect(permission.scope).toBe("TASK_EXECUTE");
    expect(permission.generation).toBe(1);
    expect(apiMocks.post).toHaveBeenCalledWith("/network/browser-nodes/nb_1/permissions", {
      scope: "TASK_EXECUTE",
      ttlSeconds: 300,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa o cliente de sessão para revogar permissão", async () => {
    apiMocks.post.mockResolvedValueOnce({
      id: "bp_1",
      nodeId: "nb_1",
      scope: "TASK_EXECUTE",
      generation: 1,
      status: "REVOKED",
      expiresAt: "2026-12-29T12:05:00.000Z",
      createdAt: "2026-12-29T12:00:00.000Z",
      revokedAt: "2026-12-29T12:01:00.000Z",
      revokedBy: "user-1",
      revokedReason: "OWNER_REVOKED",
    });
    const api = new HttpBrowserNodeApi();

    const permission = await api.revokePermission("nb_1", "bp_1");

    expect(permission.status).toBe("REVOKED");
    expect(apiMocks.post).toHaveBeenCalledWith(
      "/network/browser-nodes/nb_1/permissions/bp_1/revoke",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("manda myPermissions público com Bearer do dispositivo e sem cookie de sessão", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        body: [
          {
            id: "bp_1",
            nodeId: "nb_1",
            scope: "TASK_EXECUTE",
            generation: 1,
            status: "ACTIVE",
            expiresAt: "2026-12-29T12:05:00.000Z",
            createdAt: "2026-12-29T12:00:00.000Z",
            revokedAt: null,
            revokedBy: null,
            revokedReason: null,
          },
        ],
      }),
    );
    const api = new HttpBrowserNodeApi();

    const permissions = await api.myPermissions("bnc_token");

    expect(permissions).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/permissions");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
  });

  it("lista e busca pares com Bearer curto e sem cookie", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          nodeId: "nb_2",
          displayName: "Outro",
          publicKey: { kty: "EC", crv: "P-256", x: "x", y: "y" },
          keyThumbprint: "tp",
          capabilities: { webRtc: true },
          runtimeVersion: "1",
          lastSeenAt: "2026-12-29T12:00:00.000Z",
        },
      ]),
    );
    const api = new HttpBrowserNodeApi();

    const peers = await api.listPeers("bnc_token");
    expect(peers).toHaveLength(1);
    let [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/peers");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");

    fetchMock.mockResolvedValue(jsonResponse(peers[0]));
    await api.getPeer("bnc_token", "nb_2");
    [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/peers/nb_2");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
  });

  it("envia, consulta e confirma sinais de sinalização com Bearer curto", async () => {
    const signal = {
      id: "nbs_1",
      fromNodeId: "nb_1",
      toNodeId: "nb_2",
      sessionId: "sess_1234567890abcdef",
      kind: "OFFER",
      payload: '{"type":"offer","sdp":"v=0"}',
      createdAt: "2026-12-29T12:00:00.000Z",
      expiresAt: "2026-12-29T12:02:00.000Z",
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(signal));
    const api = new HttpBrowserNodeApi();

    await api.sendSignal("bnc_token", {
      toNodeId: "nb_2",
      sessionId: signal.sessionId,
      kind: "OFFER",
      payload: signal.payload,
    });
    let [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/signals");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
    expect(JSON.parse(String(init.body))).toEqual({
      toNodeId: "nb_2",
      sessionId: signal.sessionId,
      kind: "OFFER",
      payload: signal.payload,
    });

    fetchMock.mockResolvedValueOnce(jsonResponse([signal]));
    const polled = await api.pollSignals("bnc_token", signal.sessionId);
    expect(polled).toHaveLength(1);
    [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("/signals?sessionId=sess_1234567890abcdef");
    expect(init.method).toBe("GET");

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await api.ackSignal("bnc_token", "nbs_1");
    [url, init] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/signals/nbs_1");
    expect(init.method).toBe("DELETE");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
  });

  it("manda consumePermission público com Bearer do dispositivo", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        body: {
          permissionId: "bp_1",
          nodeId: "nb_1",
          scope: "TASK_EXECUTE",
          generation: 1,
          expiresAt: "2026-12-29T12:05:00.000Z",
          useNonce: "use-1",
          usedAt: "2026-12-29T12:00:01.000Z",
          serverTime: "2026-12-29T12:00:01.000Z",
        },
      }),
    );
    const api = new HttpBrowserNodeApi();

    const consumed = await api.consumePermission("bnc_token", {
      permissionId: "bp_1",
      scope: "TASK_EXECUTE",
      generation: 1,
      useNonce: "use-1",
    });

    expect(consumed.permissionId).toBe("bp_1");
    expect(consumed.scope).toBe("TASK_EXECUTE");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/network/browser-nodes/me/permissions/consume");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer bnc_token");
    expect(JSON.parse(String(init.body))).toEqual({
      permissionId: "bp_1",
      scope: "TASK_EXECUTE",
      generation: 1,
      useNonce: "use-1",
    });
  });
});
