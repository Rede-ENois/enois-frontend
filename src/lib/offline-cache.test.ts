import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  OFFLINE_CACHE_VERSION,
  OFFLINE_DATA_CACHE,
  OFFLINE_SESSION_CLEARED_MESSAGE,
  OFFLINE_SHELL_CACHE,
  clearOfflineCache,
  isOfflineCacheablePath,
  isPeerShareablePath,
  readOfflineResponse,
  readSharedOfflineBody,
  storeOfflineResponse,
  storeSharedOfflineBody,
} from "./offline-cache";

function keyOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input) return String(input.url);
  return String(input);
}

function makeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const deleteSpy = vi.fn(async (name: string) => stores.delete(name));
  const cacheFor = (name: string) => {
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
  };
  const cacheObjects = new Map<string, ReturnType<typeof cacheFor>>();
  const caches = {
    open: vi.fn(async (name: string) => {
      let cache = cacheObjects.get(name);
      if (!cache) {
        cache = cacheFor(name);
        cacheObjects.set(name, cache);
      }
      return cache;
    }),
    keys: vi.fn(async () => [...stores.keys()]),
    delete: deleteSpy,
  };
  return { stores, cacheObjects, caches, deleteSpy };
}

describe("cache offline de dados", () => {
  let storage: Map<string, string>;
  let fake: ReturnType<typeof makeCaches>;

  beforeEach(() => {
    storage = new Map([
      ["session_active", "1"],
      ["current_user", JSON.stringify({ id: "u1" })],
    ]);
    const localStorageStub = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    };
    vi.stubGlobal("window", {
      location: { origin: "https://enois.ia.br" },
      localStorage: localStorageStub,
    });
    vi.stubGlobal("localStorage", localStorageStub);
    fake = makeCaches();
    vi.stubGlobal("caches", fake.caches);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("só aceita leituras da allowlist de navegação offline", () => {
    expect(isOfflineCacheablePath("/feed?limit=20&tab=FOR_YOU")).toBe(true);
    expect(isOfflineCacheablePath("/feed/corporate")).toBe(true);
    expect(isOfflineCacheablePath("/feed/posts/post_1")).toBe(true);
    expect(isOfflineCacheablePath("/feed/posts/post_1/comments?limit=20")).toBe(true);
    expect(isOfflineCacheablePath("/feed/posts/post_1/reactions")).toBe(true);
    expect(isOfflineCacheablePath("/users/ana")).toBe(true);
    expect(isOfflineCacheablePath("/users/ana/posts")).toBe(true);
    expect(isOfflineCacheablePath("/users/ana/pin")).toBe(true);
    expect(isOfflineCacheablePath("/users/ana/replies")).toBe(true);
    expect(isOfflineCacheablePath("/users/ana/diario")).toBe(true);
    expect(isOfflineCacheablePath("/users/by-id/u1")).toBe(true);
    expect(isOfflineCacheablePath("/network/summary")).toBe(true);
    expect(isOfflineCacheablePath("/network/participant/nodes")).toBe(true);
    expect(isOfflineCacheablePath("/notifications?limit=20")).toBe(true);
    expect(isOfflineCacheablePath("/communities")).toBe(true);
    expect(isOfflineCacheablePath("/communities/c1")).toBe(true);
    expect(isOfflineCacheablePath("/communities/c1/feed")).toBe(true);
    expect(isOfflineCacheablePath("/communities/c1/channels")).toBe(true);
    expect(isOfflineCacheablePath("/communities/c1/channels/ch1/posts")).toBe(true);
    expect(isOfflineCacheablePath("/me")).toBe(true);
    expect(isOfflineCacheablePath("/auth/me")).toBe(true);

    expect(isOfflineCacheablePath("/mensagens?limit=20")).toBe(false);
    expect(isOfflineCacheablePath("/conversations")).toBe(false);
    expect(isOfflineCacheablePath("/carteira/rbu")).toBe(false);
    expect(isOfflineCacheablePath("/auth/login")).toBe(false);
    expect(isOfflineCacheablePath("/auth/refresh")).toBe(false);
    expect(isOfflineCacheablePath("/admin/network")).toBe(false);
    expect(isOfflineCacheablePath("/feed/drafts")).toBe(false);
    expect(isOfflineCacheablePath("/feed/draft")).toBe(false);
    expect(isOfflineCacheablePath("/feed/saved")).toBe(false);
    expect(isOfflineCacheablePath("/feed/scheduled")).toBe(false);
    expect(isOfflineCacheablePath("/feed/posts")).toBe(false);
    expect(isOfflineCacheablePath("/users/search?q=ana")).toBe(false);
    expect(isOfflineCacheablePath("/users/ana/followers")).toBe(false);
    expect(isOfflineCacheablePath("/users/ana/connections")).toBe(false);
    expect(isOfflineCacheablePath("/users/ana/presence")).toBe(false);
    expect(isOfflineCacheablePath("/me/age-state")).toBe(false);
    expect(isOfflineCacheablePath("/communities/search")).toBe(false);
    expect(isOfflineCacheablePath("/communities/c1/moderation")).toBe(false);
    expect(isOfflineCacheablePath("/network/blocks")).toBe(false);
    expect(isOfflineCacheablePath("/network/participant/join")).toBe(false);
    expect(isOfflineCacheablePath("/network/participant/nodes/nd_1/disconnect")).toBe(false);
    expect(isOfflineCacheablePath("/network/participant/storage/quota")).toBe(false);
  });

  it("guarda e devolve a resposta JSON do mesmo caminho e escopo", async () => {
    await storeOfflineResponse("/feed?limit=20", Response.json({ body: { items: [1, 2] } }));

    const cached = await readOfflineResponse("/feed?limit=20");

    expect(cached).not.toBeNull();
    expect(cached!.headers.get("x-enois-offline")).toBe("1");
    expect(await cached!.json()).toEqual({ body: { items: [1, 2] } });
    expect(await readOfflineResponse("/feed?limit=50")).toBeNull();
  });

  it("não guarda rotas fora da allowlist, respostas grandes nem conteúdo não JSON", async () => {
    await storeOfflineResponse("/mensagens", Response.json({ body: [] }));
    await storeOfflineResponse(
      "/feed",
      new Response("x".repeat(500_001), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    await storeOfflineResponse(
      "/feed",
      new Response("texto", { status: 200, headers: { "content-type": "text/plain" } }),
    );
    await storeOfflineResponse("/feed", Response.json({ code: "ERRO" }, { status: 500 }));
    await storeOfflineResponse(
      "/feed",
      new Response(JSON.stringify({ body: { ok: true } }), {
        status: 200,
        headers: { "content-type": "application/json", "x-enois-offline": "1" },
      }),
    );

    expect(fake.stores.get(OFFLINE_DATA_CACHE)?.size ?? 0).toBe(0);
  });

  it("descarta entrada corrompida em vez de devolver JSON inválido", async () => {
    await storeOfflineResponse("/feed", Response.json({ body: { ok: true } }));
    const store = fake.stores.get(OFFLINE_DATA_CACHE)!;
    const key = [...store.keys()][0];
    store.set(
      key,
      new Response("{corrompido", {
        status: 200,
        headers: {
          "content-type": "application/json",
          "x-enois-offline-cached-at": String(Date.now()),
        },
      }),
    );

    expect(await readOfflineResponse("/feed")).toBeNull();
    expect(store.size).toBe(0);
  });

  it("limita a quantidade de respostas guardadas e descarta as mais antigas", async () => {
    for (let i = 0; i < 61; i += 1) {
      await storeOfflineResponse(`/feed?page=${i}`, Response.json({ body: { page: i } }));
    }

    expect(fake.stores.get(OFFLINE_DATA_CACHE)?.size).toBe(60);
    expect(await readOfflineResponse("/feed?page=0")).toBeNull();
    expect(await (await readOfflineResponse("/feed?page=1"))?.json()).toEqual({
      body: { page: 1 },
    });
    expect(await (await readOfflineResponse("/feed?page=60"))?.json()).toEqual({
      body: { page: 60 },
    });
  });

  it("respeita o limite total do cache descartando as respostas mais antigas", async () => {
    const chunk = "x".repeat(480_000);
    for (let i = 0; i < 10; i += 1) {
      await storeOfflineResponse(`/feed?page=${i}`, Response.json({ body: { chunk, page: i } }));
    }

    expect(await readOfflineResponse("/feed?page=0")).toBeNull();
    expect(await readOfflineResponse("/feed?page=1")).toBeNull();
    expect(await readOfflineResponse("/feed?page=2")).not.toBeNull();
    expect(await readOfflineResponse("/feed?page=9")).not.toBeNull();
  });

  it("não guarda rota privada de comunidade sem sessão ativa", async () => {
    storage.delete("session_active");
    storage.delete("current_user");

    await storeOfflineResponse(
      "/communities/c1/channels",
      Response.json({ body: [{ id: "ch1" }] }),
    );
    await storeOfflineResponse("/communities/c1", Response.json({ body: { id: "c1" } }));

    expect(await readOfflineResponse("/communities/c1/channels")).toBeNull();
    expect(await (await readOfflineResponse("/communities/c1"))?.json()).toEqual({
      body: { id: "c1" },
    });
  });

  it("rota privada exige sessão ativa; rota pública funciona sem sessão", async () => {
    storage.delete("session_active");
    storage.delete("current_user");

    await storeOfflineResponse("/feed", Response.json({ body: { items: [] } }));
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));

    expect(await readOfflineResponse("/feed")).toBeNull();
    expect(await (await readOfflineResponse("/users/ana"))?.json()).toEqual({
      body: { id: "ana" },
    });
  });

  it("não lê rota privada quando a sessão local já venceu", async () => {
    storage.set("refresh_expires_at", new Date(Date.now() - 1_000).toISOString());
    await storeOfflineResponse("/feed", Response.json({ body: { items: [] } }));
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));

    expect(await readOfflineResponse("/feed")).toBeNull();
    expect(await (await readOfflineResponse("/users/ana"))?.json()).toEqual({
      body: { id: "ana" },
    });
  });

  it("guarda os servidores do participante no cache privado sem compartilhar com pares", async () => {
    await storeOfflineResponse(
      "/network/participant/nodes",
      Response.json({ body: [{ id: "nd_1", displayName: "vps-casa" }] }),
    );

    expect(await (await readOfflineResponse("/network/participant/nodes"))?.json()).toEqual({
      body: [{ id: "nd_1", displayName: "vps-casa" }],
    });
    expect(await readSharedOfflineBody("/network/participant/nodes")).toBeNull();
    expect(isPeerShareablePath("/network/participant/nodes")).toBe(false);

    storage.set("current_user", JSON.stringify({ id: "u2" }));
    expect(await readOfflineResponse("/network/participant/nodes")).toBeNull();

    storage.delete("session_active");
    storage.delete("current_user");
    expect(await readOfflineResponse("/network/participant/nodes")).toBeNull();
  });

  it("isola o cache por dono da sessão", async () => {
    await storeOfflineResponse("/feed", Response.json({ body: { owner: "u1" } }));

    storage.set("current_user", JSON.stringify({ id: "u2" }));
    expect(await readOfflineResponse("/feed")).toBeNull();

    storage.set("current_user", JSON.stringify({ id: "u1" }));
    expect(await (await readOfflineResponse("/feed"))?.json()).toEqual({
      body: { owner: "u1" },
    });
  });

  it("expira a resposta depois do prazo e apaga a entrada vencida", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));

    now.mockReturnValue(1_000_000 + 7 * 24 * 60 * 60 * 1000 + 1);

    expect(await readOfflineResponse("/users/ana")).toBeNull();
    expect(fake.stores.get(OFFLINE_DATA_CACHE)?.size ?? 0).toBe(0);
  });

  it("limpa caches de dados e shell, avisa o service worker e preserva estáticos", async () => {
    const postMessage = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { controller: { postMessage } } });
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));
    fake.stores.set(OFFLINE_SHELL_CACHE, new Map());
    fake.stores.set("enois-v17-static", new Map());

    await clearOfflineCache();

    expect(postMessage).toHaveBeenCalledWith({ type: OFFLINE_SESSION_CLEARED_MESSAGE });
    expect(fake.stores.has(OFFLINE_DATA_CACHE)).toBe(false);
    expect(fake.stores.has(OFFLINE_SHELL_CACHE)).toBe(false);
    expect(fake.stores.has("enois-v17-static")).toBe(true);
  });

  it("só compartilha com pares o feed público, o perfil público e posts públicos", () => {
    expect(isPeerShareablePath("/feed/public")).toBe(true);
    expect(isPeerShareablePath("/feed/public?limit=20")).toBe(true);
    expect(isPeerShareablePath("/users/ana")).toBe(true);
    expect(isPeerShareablePath("/feed/posts/p1")).toBe(true);
    expect(isPeerShareablePath("/feed/posts/p1/comments")).toBe(false);
    expect(isPeerShareablePath("/feed/posts/p1/reactions")).toBe(false);
    for (const path of [
      "/feed",
      "/feed/corporate",
      "/feed/posts/p1/comments",
      "/me",
      "/auth/me",
      "/notifications",
      "/network/summary",
      "/users/search?q=ana",
      "/users/by-id/u1",
      "/users/ana/followers",
      "/users/ana/posts",
      "/communities/c1",
      "/communities/c1/channels",
      "/mensagens",
    ]) {
      expect(isPeerShareablePath(path)).toBe(false);
    }
  });

  it("guarda cópia pública compartilhada de perfil/feed público e deixa rota privada fora", async () => {
    await storeOfflineResponse("/users/ana", Response.json({ body: { id: "ana" } }));
    await storeOfflineResponse("/feed", Response.json({ body: { owner: "u1" } }));
    const cache = fake.stores.get(OFFLINE_DATA_CACHE)!;
    const sharedKeys = [...cache.keys()].filter((key) => key.includes("scope=shared"));
    expect(sharedKeys).toHaveLength(1);
    expect(sharedKeys[0]).toContain("path=%2Fusers%2Fana");
    expect(await readSharedOfflineBody("/users/ana")).toContain('"ana"');
    expect(await readSharedOfflineBody("/feed")).toBeNull();

    // Outra conta do mesmo aparelho aproveita o perfil público compartilhado, mas nunca o /feed.
    storage.set("current_user", JSON.stringify({ id: "u2" }));
    expect(await (await readOfflineResponse("/users/ana"))?.json()).toEqual({
      body: { id: "ana" },
    });
    expect(await readOfflineResponse("/feed")).toBeNull();
  });

  it("compartilha post público sanitizado e recusa post privado, de comunidade ou repost", async () => {
    const postPublico = {
      body: {
        id: "p1",
        visibility: "PUBLIC",
        content: "oi",
        communityId: null,
        repostOf: null,
        myNote: { id: "n1", body: "nota minha" },
        currentUserReaction: "LIKE",
        currentUserReposted: true,
        poll: { options: ["a", "b"], counts: [1, 0], myVotes: [1], totalVotes: 1 },
      },
    };
    await storeOfflineResponse("/feed/posts/p1", Response.json(postPublico));

    const shared = JSON.parse((await readSharedOfflineBody("/feed/posts/p1")) ?? "null");
    expect(shared.body).toMatchObject({
      id: "p1",
      visibility: "PUBLIC",
      myNote: null,
      currentUserReaction: null,
      currentUserReposted: false,
    });
    expect(shared.body.poll.myVotes).toEqual([]);
    const local = await readOfflineResponse("/feed/posts/p1");
    expect(local).not.toBeNull();
    expect((await local!.json()).body.myNote).toEqual({ id: "n1", body: "nota minha" });

    for (const privado of [
      { id: "p2", visibility: "CONNECTIONS" },
      { id: "p3", visibility: "PUBLIC", communityId: "c1" },
      { id: "p4", visibility: "PUBLIC", repostOf: "p1" },
    ]) {
      const path = `/feed/posts/${privado.id}`;
      await storeOfflineResponse(path, Response.json({ body: privado }));
      expect(await readSharedOfflineBody(path)).toBeNull();
      expect(await storeSharedOfflineBody(path, JSON.stringify({ body: privado }))).toBe(false);
      expect(await readOfflineResponse(path)).not.toBeNull();
    }
  });

  it("recebe e valida corpo público de um par no escopo compartilhado com expiração curta", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(2_000_000);
    expect(await storeSharedOfflineBody("/feed/public", JSON.stringify({ items: [1] }))).toBe(true);
    expect(await readSharedOfflineBody("/feed/public")).toBe(JSON.stringify({ items: [1] }));
    expect(await storeSharedOfflineBody("/me", "{}")).toBe(false);
    expect(await storeSharedOfflineBody("/feed/public", "{quebrado")).toBe(false);
    expect(
      await storeSharedOfflineBody("/feed/public", JSON.stringify({ texto: "x".repeat(32_001) })),
    ).toBe(false);
    expect(await readSharedOfflineBody("/feed/public")).toBe(JSON.stringify({ items: [1] }));

    now.mockReturnValue(2_000_000 + 24 * 60 * 60 * 1000 + 1);
    expect(await readSharedOfflineBody("/feed/public")).toBeNull();
  });

  it("não compartilha resposta pública grande demais para o quadro entre pares", async () => {
    const big = JSON.stringify({ texto: "x".repeat(40_000) });
    await storeOfflineResponse(
      "/feed/public",
      new Response(big, { status: 200, headers: { "content-type": "application/json" } }),
    );
    expect(await readSharedOfflineBody("/feed/public")).toBeNull();
    expect(await (await readOfflineResponse("/feed/public"))?.text()).toBe(big);
  });

  it("limpar o cache offline também apaga a cópia compartilhada entre pares", async () => {
    await storeSharedOfflineBody("/users/ana", JSON.stringify({ id: "ana" }));
    await clearOfflineCache();
    expect(fake.stores.has(OFFLINE_DATA_CACHE)).toBe(false);
  });

  it("mantém a versão e a mensagem em sincronia com public/sw.js", () => {
    const sw = readFileSync(fileURLToPath(new URL("../../public/sw.js", import.meta.url)), "utf8");
    expect(sw).toContain(`const VERSION = "${OFFLINE_CACHE_VERSION}";`);
    expect(sw).toContain(OFFLINE_SESSION_CLEARED_MESSAGE);
  });
});
