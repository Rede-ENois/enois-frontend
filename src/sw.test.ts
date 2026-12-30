import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const SW_SOURCE = readFileSync(fileURLToPath(new URL("../public/sw.js", import.meta.url)), "utf8");

function keyOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && "url" in input) return String(input.url);
  return String(input);
}

/** Runs public/sw.js against a fake worker scope with an in-memory Cache Storage. */
function loadWorker(network: () => Promise<Response>, windows: unknown[] = []) {
  const listeners: Record<
    string,
    (event: {
      request?: { method: string; url: string; mode: string; destination: string };
      respondWith?: (response: Promise<Response>) => void;
      waitUntil?: (promise: Promise<unknown>) => void;
      data?: unknown;
      notification?: { close: () => void; data?: { url?: string; notificationId?: string } };
    }) => void
  > = {};
  const cacheStores = new Map<string, Map<string, Response>>();
  const put = vi.fn();
  const offline = new Response("offline page");
  const deleteSpy = vi.fn();

  function storeFor(name: string) {
    let store = cacheStores.get(name);
    if (!store) {
      store = new Map<string, Response>();
      cacheStores.set(name, store);
    }
    return store;
  }

  function cacheFor(name: string) {
    const store = storeFor(name);
    return {
      put: vi.fn(async (key: unknown, response: Response) => {
        put(name, keyOf(key), response);
        store.set(keyOf(key), response.clone());
      }),
      addAll: vi.fn(async () => undefined),
      match: vi.fn(async (key: unknown) => {
        if (keyOf(key) === "/offline.html" && name !== "enois-v17-shell") return offline;
        return store.get(keyOf(key))?.clone();
      }),
      keys: vi.fn(async () => [...store.keys()].map((url) => ({ url }))),
      delete: vi.fn(async (key: unknown) => store.delete(keyOf(key))),
    };
  }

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
    match: vi.fn(async (key: unknown) => {
      if (keyOf(key) === "/offline.html") return offline;
      for (const [name, cache] of cacheObjects) {
        const hit = await cache.match(key);
        if (hit) return hit;
        void name;
      }
      return undefined;
    }),
    keys: vi.fn(async () => [...cacheStores.keys()]),
    delete: vi.fn(async (name: string) => {
      deleteSpy(name);
      return cacheStores.delete(name);
    }),
  };
  const openWindow = vi.fn(async () => null);
  const self = {
    location: { origin: "https://enois.ia.br" },
    addEventListener: (type: string, handler: (typeof listeners)[string]) => {
      listeners[type] = handler;
    },
    clients: { matchAll: vi.fn(async () => windows), openWindow },
  };
  new Function("self", "caches", "fetch", SW_SOURCE)(self, caches, vi.fn(network));
  return {
    onFetch: listeners.fetch,
    listeners,
    caches,
    cacheStores,
    cacheObjects,
    put,
    offline,
    openWindow,
    deleteSpy,
  };
}

async function navigate(
  worker: ReturnType<typeof loadWorker>,
  url = "https://enois.ia.br/feed",
): Promise<Response> {
  let responded: Promise<Response> | undefined;
  const pending: Promise<unknown>[] = [];
  worker.onFetch({
    request: { method: "GET", url, mode: "navigate", destination: "" },
    respondWith: (response) => {
      responded = response;
    },
    waitUntil: (promise) => {
      pending.push(promise);
    },
  });
  const response = await responded!;
  await Promise.all(pending);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return response;
}

function htmlResponse(
  body: string,
  nonce = "nonce-antigo==",
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": `default-src 'self'; script-src 'self' 'nonce-${nonce}'`,
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

describe("service worker — navegação e shell offline", () => {
  it("online sempre usa o HTML novo e guarda o shell sem alterar a resposta", async () => {
    const worker = loadWorker(async () => htmlResponse("<html>deploy atual</html>"));

    const response = await navigate(worker);

    expect(await response.text()).toBe("<html>deploy atual</html>");
    expect(worker.put).toHaveBeenCalledWith(
      "enois-v17-shell",
      "https://enois.ia.br/feed",
      expect.any(Response),
    );
  });

  it("offline serve o shell guardado com nonce de CSP novo, sem reusar o nonce antigo", async () => {
    let online = true;
    const worker = loadWorker(async () => {
      if (!online) throw new TypeError("offline");
      return htmlResponse(
        '<html><head><script nonce="nonce-antigo==">window.__ok=1</script></head></html>',
      );
    });

    await navigate(worker);
    online = false;
    const offlineResponse = await navigate(worker);

    expect(offlineResponse.status).toBe(200);
    const csp = offlineResponse.headers.get("content-security-policy") ?? "";
    const html = await offlineResponse.text();
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(nonce).not.toBe("nonce-antigo==");
    expect(csp).not.toContain("nonce-antigo==");
    expect(html).toContain(`nonce="${nonce}"`);
    expect(html).not.toContain("nonce-antigo==");
    expect(html).toContain("window.__ok=1");
  });

  it("sem rede e sem shell para a rota cai na página offline", async () => {
    const worker = loadWorker(async () => {
      throw new TypeError("offline");
    });

    expect(await navigate(worker, "https://enois.ia.br/rota-nunca-visitada")).toBe(worker.offline);
    expect(worker.caches.match).toHaveBeenCalledWith("/offline.html");
  });

  it("servidor respondendo 5xx usa o shell guardado como fallback de continuidade", async () => {
    let failing = false;
    const worker = loadWorker(async () => {
      if (failing) return new Response("indisponível", { status: 503 });
      return htmlResponse("<html>shell salvo</html>");
    });

    await navigate(worker);
    failing = true;
    const response = await navigate(worker);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("shell salvo");
  });

  it("não guarda respostas de navegação que não sejam HTML 200", async () => {
    const worker = loadWorker(async () => new Response("não é html", { status: 500 }));

    const response = await navigate(worker);

    expect(response.status).toBe(500);
    expect(worker.put).not.toHaveBeenCalled();
  });

  it("não guarda shell de autenticação, convite nem de URL com parâmetro sensível", async () => {
    const worker = loadWorker(async () => htmlResponse("<html>shell</html>"));

    await navigate(worker, "https://enois.ia.br/auth/callback?code=segredo&state=x");
    await navigate(worker, "https://enois.ia.br/responsavel?token=segredo");
    await navigate(worker, "https://enois.ia.br/feed?push=%2Ffeed");
    expect(worker.put).not.toHaveBeenCalled();

    await navigate(worker, "https://enois.ia.br/feed?tab=ALL");
    expect(worker.put).toHaveBeenCalledTimes(1);
  });

  it("remove cabeçalhos de compressão do shell guardado e do servido offline", async () => {
    let online = true;
    const worker = loadWorker(async () => {
      if (!online) throw new TypeError("offline");
      return htmlResponse('<html><script nonce="n1">ok</script></html>', "n1", {
        "content-encoding": "gzip",
        "content-length": "1234",
        vary: "Accept-Encoding",
      });
    });

    await navigate(worker);
    const stored = worker.cacheStores.get("enois-v17-shell")?.get("https://enois.ia.br/feed");
    expect(stored?.headers.has("content-encoding")).toBe(false);
    expect(stored?.headers.has("content-length")).toBe(false);
    expect(stored?.headers.has("vary")).toBe(false);

    online = false;
    const offlineResponse = await navigate(worker);
    expect(offlineResponse.headers.has("content-encoding")).toBe(false);
    expect(offlineResponse.headers.has("content-length")).toBe(false);
    expect(await offlineResponse.text()).toContain("<html>");
  });

  it("usa o mesmo shell da rota quando a navegação só muda a query", async () => {
    let online = true;
    const worker = loadWorker(async () => {
      if (!online) throw new TypeError("offline");
      return htmlResponse("<html>shell salvo</html>");
    });

    await navigate(worker, "https://enois.ia.br/feed?tab=ALL");
    online = false;
    const response = await navigate(worker, "https://enois.ia.br/feed?tab=FOLLOWING");

    expect(await response.text()).toBe("<html>shell salvo</html>");
  });

  it("não intercepta nem guarda chamadas de API", async () => {
    const worker = loadWorker(async () => Response.json({ ok: true }));
    let responded = false;

    worker.onFetch({
      request: {
        method: "GET",
        url: "https://enois.ia.br/api/feed",
        mode: "cors",
        destination: "",
      },
      respondWith: () => {
        responded = true;
      },
    });

    expect(responded).toBe(false);
    expect(worker.put).not.toHaveBeenCalled();
  });

  it("apaga os caches de shell e dados quando a sessão é encerrada, mantendo os estáticos", async () => {
    const worker = loadWorker(async () => htmlResponse("<html>shell</html>"));
    await navigate(worker);
    worker.cacheStores.set("enois-v17-static", new Map());
    worker.cacheStores.set("enois-v17-data", new Map());

    let work: Promise<unknown> | undefined;
    worker.listeners.message({
      data: { type: "enois:session-cleared" },
      waitUntil: (promise) => {
        work = promise;
      },
    });
    await work;

    expect(worker.cacheStores.has("enois-v17-shell")).toBe(false);
    expect(worker.cacheStores.has("enois-v17-data")).toBe(false);
    expect(worker.cacheStores.has("enois-v17-static")).toBe(true);
  });
});

describe("clique na notificação push", () => {
  /** Dispara `notificationclick` e espera o trabalho do worker terminar. */
  async function click(
    listener: (event: never) => void,
    url: string,
    notificationId?: string,
  ): Promise<void> {
    let trabalho: Promise<unknown> | undefined;
    listener({
      notification: { close: vi.fn(), data: { url, notificationId } },
      waitUntil: (promise: Promise<unknown>) => {
        trabalho = promise;
      },
    } as never);
    await trabalho;
  }

  it("entrega o href do app para a aba traduzir, sem navegar sozinho", async () => {
    const janela = { focus: vi.fn(), postMessage: vi.fn(), navigate: vi.fn() };
    const { listeners } = loadWorker(async () => new Response(""), [janela]);

    await click(listeners.notificationclick, "/configuracoes/seguranca");

    expect(janela.postMessage).toHaveBeenCalledWith({
      type: "enois:navigate",
      href: "/configuracoes/seguranca",
    });
    expect(janela.navigate).not.toHaveBeenCalled();
  });

  it("sem aba aberta, abre o app com o destino na query", async () => {
    const { listeners, openWindow } = loadWorker(async () => new Response(""), []);

    await click(listeners.notificationclick, "/api/feed/posts/post_1");

    expect(openWindow).toHaveBeenCalledWith("/?push=%2Fapi%2Ffeed%2Fposts%2Fpost_1");
  });

  it("passes the notification id along so the app marks it read", async () => {
    const janela = { focus: vi.fn(), postMessage: vi.fn(), navigate: vi.fn() };
    const aberta = loadWorker(async () => new Response(""), [janela]);
    await click(aberta.listeners.notificationclick, "/feed", "notification_1");
    expect(janela.postMessage).toHaveBeenCalledWith({
      type: "enois:navigate",
      href: "/feed",
      notificationId: "notification_1",
    });

    const fechada = loadWorker(async () => new Response(""), []);
    await click(fechada.listeners.notificationclick, "/feed", "notification_1");
    expect(fechada.openWindow).toHaveBeenCalledWith("/?push=%2Ffeed&n=notification_1");
  });
});
