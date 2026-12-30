import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OFFLINE_DATA_CACHE, readOfflineResponse, storeOfflineResponse } from "./offline-cache";
import { storeSession } from "./session";

vi.mock("./auth-hint", () => ({ setAuthHint: vi.fn() }));
vi.mock("./pending-rewrap", () => ({ fireSessionStarted: vi.fn() }));
vi.mock("./query-client", () => ({ resetSessionScopedData: vi.fn() }));

function authUser(id: string) {
  return {
    id,
    username: id,
    name: `Pessoa ${id}`,
    headline: "",
    email: `${id}@example.test`,
    emailVerified: true,
    twoFactorEnabled: false,
    identityVerified: true,
    hasPassword: true,
    onboardingCompleted: true,
  };
}

function keyOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input) return String(input.url);
  return String(input);
}

function installCaches() {
  const stores = new Map<string, Map<string, Response>>();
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
    delete: vi.fn(async (name: string) => stores.delete(name)),
  };
  vi.stubGlobal("caches", caches);
  return { stores, caches };
}

describe("sessão e cache offline", () => {
  let storage: Map<string, string>;
  let fake: ReturnType<typeof installCaches>;

  beforeEach(() => {
    vi.clearAllMocks();
    storage = new Map<string, string>();
    const localStorageStub = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    };
    vi.stubGlobal("window", {
      location: { origin: "https://enois.ia.br" },
      localStorage: localStorageStub,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal("localStorage", localStorageStub);
    fake = installCaches();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("apaga o cache ao entrar numa sessão nova", async () => {
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));
    // Perfil público guarda duas entradas: a do dono da sessão e a cópia compartilhável.
    expect(fake.stores.get(OFFLINE_DATA_CACHE)?.size).toBe(2);

    storeSession({ user: authUser("u1"), expiresAt: new Date().toISOString() });
    await vi.waitFor(() => expect(fake.stores.size).toBe(0));
  });

  it("mantém o cache ao renovar a sessão da mesma pessoa", async () => {
    storage.set("session_active", "1");
    storage.set("current_user", JSON.stringify({ id: "u1" }));
    await storeOfflineResponse("/feed", Response.json({ body: { items: [] } }));

    storeSession({ expiresAt: new Date(Date.now() + 3_600_000).toISOString() });

    expect(await readOfflineResponse("/feed")).not.toBeNull();
    expect(fake.stores.get(OFFLINE_DATA_CACHE)?.size).toBe(1);
  });

  it("apaga o cache ao trocar de conta", async () => {
    storage.set("session_active", "1");
    storage.set("current_user", JSON.stringify({ id: "u1" }));
    await storeOfflineResponse("/feed", Response.json({ body: { items: [] } }));

    storeSession({ user: authUser("u2") });

    await vi.waitFor(() => expect(fake.stores.size).toBe(0));
  });
});
