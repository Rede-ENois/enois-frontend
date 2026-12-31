import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "./api-client";
import { registerPeerCacheProvider } from "./continuity-bridge";

function keyOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input) return String(input.url);
  return String(input);
}

function installCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const putSpy = vi.fn();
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
          putSpy(name);
          own.set(keyOf(key), response.clone());
        }),
        match: vi.fn(async (key: unknown) => own.get(keyOf(key))?.clone()),
        keys: vi.fn(async () => [...own.keys()].map((url) => ({ url }))),
        delete: vi.fn(async (key: unknown) => own.delete(keyOf(key))),
      };
    }),
    keys: vi.fn(async () => [...stores.keys()]),
    delete: vi.fn(async (name: string) => stores.delete(name)),
  };
  vi.stubGlobal("caches", caches);
  return { stores, caches, putSpy };
}

describe("cliente de API com continuidade entre pares", () => {
  const fetchMock = vi.fn();
  let values: Map<string, string>;
  let unregister: (() => void) | null = null;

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
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    installCaches();
  });

  afterEach(() => {
    unregister?.();
    unregister = null;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("usa a leitura pública de um par quando a rede falha e o cache local está vazio", async () => {
    const provider = vi.fn(async () => JSON.stringify({ id: "ana", name: "Ana" }));
    unregister = registerPeerCacheProvider(provider);
    fetchMock.mockRejectedValue(new TypeError("offline"));

    await expect(api.get("/users/ana")).resolves.toEqual({ id: "ana", name: "Ana" });
    expect(provider).toHaveBeenCalledWith("/users/ana");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("usa o par também quando a API responde 5xx em leitura pública", async () => {
    const provider = vi.fn(async () => JSON.stringify({ id: "ana" }));
    unregister = registerPeerCacheProvider(provider);
    fetchMock.mockResolvedValueOnce(
      Response.json({ code: "UNAVAILABLE", message: "fora do ar" }, { status: 503 }),
    );

    await expect(api.get("/users/ana")).resolves.toEqual({ id: "ana" });
    expect(provider).toHaveBeenCalledWith("/users/ana");
  });

  it("nunca pede ao par rota privada ou fora do cache público", async () => {
    const provider = vi.fn(async () => JSON.stringify({ secreto: true }));
    unregister = registerPeerCacheProvider(provider);
    fetchMock.mockRejectedValue(new TypeError("offline"));

    await expect(api.get("/me")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    await expect(api.get("/feed")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    await expect(api.get("/notifications")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(provider).not.toHaveBeenCalled();
  });

  it("devolve erro de rede quando o par também não tem a leitura", async () => {
    const provider = vi.fn(async () => null);
    unregister = registerPeerCacheProvider(provider);
    fetchMock.mockRejectedValue(new TypeError("offline"));

    await expect(api.get("/users/ana")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
    expect(provider).toHaveBeenCalledWith("/users/ana");
  });

  it("deixa de consultar pares depois de remover o provedor", async () => {
    const provider = vi.fn(async () => JSON.stringify({ id: "ana" }));
    const remove = registerPeerCacheProvider(provider);
    remove();
    fetchMock.mockRejectedValue(new TypeError("offline"));

    await expect(api.get("/users/ana")).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(provider).not.toHaveBeenCalled();
  });
});
