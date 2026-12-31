import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, clearSession } from "./api-client";

function keyOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input) return String(input.url);
  return String(input);
}

function installCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const deleteSpy = vi.fn(async (name: string) => stores.delete(name));
  const caches = {
    open: vi.fn(async (name: string) => {
      let store = stores.get(name);
      if (!store) {
        store = new Map<string, Response>();
        stores.set(name, store);
      }
      const own = store;
      return {
        put: vi.fn(async (key: unknown, response: Response) => {
          own.set(keyOf(key), response.clone());
        }),
        match: vi.fn(async (key: unknown) => own.get(keyOf(key))?.clone()),
        keys: vi.fn(async () => [...own.keys()].map((url) => ({ url }))),
        delete: vi.fn(async (key: unknown) => own.delete(keyOf(key))),
      };
    }),
    keys: vi.fn(async () => [...stores.keys()]),
    delete: deleteSpy,
  };
  vi.stubGlobal("caches", caches);
  return { stores, caches, deleteSpy };
}

describe("cliente de API com cache offline", () => {
  const fetchMock = vi.fn();
  let values: Map<string, string>;
  let fake: ReturnType<typeof installCaches>;

  beforeEach(() => {
    vi.clearAllMocks();
    values = new Map([
      ["session_active", "1"],
      ["current_user", JSON.stringify({ id: "u1" })],
      ["session_expires_at", new Date(Date.now() + 3_600_000).toISOString()],
    ]);
    const localStorageStub = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    };
    vi.stubGlobal("window", {
      location: { origin: "https://enois.ia.br", href: "/feed" },
      localStorage: localStorageStub,
    });
    vi.stubGlobal("localStorage", localStorageStub);
    vi.stubGlobal("fetch", fetchMock);
    fake = installCaches();
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("devolve o último GET permitido quando a rede falha", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ body: { items: [{ id: "p1" }] } }));
    await expect(api.get("/feed?limit=20")).resolves.toEqual({ items: [{ id: "p1" }] });

    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(api.get("/feed?limit=20")).resolves.toEqual({ items: [{ id: "p1" }] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("não serve cache para rota fora da allowlist nem para escrita", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ body: { items: [] } }));
    await api.get("/mensagens");
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(api.get("/mensagens")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });

    vi.useFakeTimers();
    fetchMock.mockRejectedValue(new TypeError("offline"));
    const write = api.post("/feed/posts", { content: "oi" });
    const assertion = expect(write).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
    await vi.advanceTimersByTimeAsync(2500);
    await assertion;
    vi.useRealTimers();
  });

  it("mantém /rede operacional offline com os servidores do participante em cache", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ body: [{ id: "nd_1", displayName: "vps-casa" }] }),
    );
    await expect(api.get("/network/participant/nodes")).resolves.toEqual([
      { id: "nd_1", displayName: "vps-casa" },
    ]);

    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(api.get("/network/participant/nodes")).resolves.toEqual([
      { id: "nd_1", displayName: "vps-casa" },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("usa o cache quando o servidor responde 5xx em leitura permitida", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ body: { id: "ana" } }));
    await api.get("/users/ana");

    fetchMock.mockResolvedValueOnce(
      Response.json({ code: "UNAVAILABLE", message: "fora do ar" }, { status: 503 }),
    );
    await expect(api.get("/users/ana")).resolves.toEqual({ id: "ana" });
  });

  it("não renova o prazo do cache quando a resposta vem do próprio cache", async () => {
    vi.useFakeTimers();
    try {
      const start = Date.parse("2026-01-01T00:00:00.000Z");
      vi.setSystemTime(start);
      values.set("session_expires_at", new Date(start + 90 * 86_400_000).toISOString());
      values.set("refresh_expires_at", new Date(start + 180 * 86_400_000).toISOString());
      fetchMock.mockResolvedValueOnce(Response.json({ body: { items: ["ok"] } }));
      await api.get("/feed?limit=20");

      vi.setSystemTime(start + 6 * 86_400_000);
      fetchMock.mockRejectedValueOnce(new TypeError("offline"));
      await expect(api.get("/feed?limit=20")).resolves.toEqual({ items: ["ok"] });

      vi.setSystemTime(start + 7 * 86_400_000 + 1);
      fetchMock.mockRejectedValueOnce(new TypeError("offline"));
      await expect(api.get("/feed?limit=20")).rejects.toMatchObject({
        status: 0,
        code: "NETWORK_ERROR",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("usa o cache quando a renovação da sessão fica indisponível", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ body: { items: ["cache"] } }));
    await api.get("/feed?limit=20");

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ code: "UNAUTHORIZED" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));

    await expect(api.get("/feed?limit=20")).resolves.toEqual({ items: ["cache"] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("encerrar a sessão limpa o cache offline", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ body: { id: "ana" } }));
    await api.get("/users/ana");
    expect(fake.stores.size).toBe(1);

    clearSession();
    await vi.waitFor(() => expect(fake.stores.size).toBe(0));

    expect(fake.deleteSpy).toHaveBeenCalled();
  });
});
