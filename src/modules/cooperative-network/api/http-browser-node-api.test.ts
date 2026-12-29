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
});
