/**
 * Service worker do Énóis.
 *
 * Estratégia para permitir abrir o app (PWA/TWA) sem rede sem servir bundle antigo online:
 * - navegação: network-first **com `cache: "no-store"`**; online o HTML do deploy atual sempre
 *   vence. Cada documento 200 é guardado como shell no cache `-shell` e, offline (ou com 5xx do
 *   servidor), é servido de volta com um nonce de CSP novo — o HTML guardado não vira documento
 *   autenticado de outra sessão. Sem shell para a rota, cai na página offline;
 * - estáticos (script/style/imagem/fonte): stale-while-revalidate — são versionados por hash no
 *   nome, então o cache não fica velho por muito tempo;
 * - API (/api e requisições não-GET): nunca passa pelo cache do service worker. O cache offline
 *   de dados do app vive em `src/lib/offline-cache.ts`, com allowlist de GET e escopo por sessão;
 * - `enois:session-cleared` (enviado ao sair/encerrar sessão) apaga os caches `-shell` e `-data`.
 *
 * IMPORTANTE: ao mudar este arquivo, incremente VERSION. O `activate` apaga os caches antigos e o
 * cliente recarrega sozinho quando o novo SW assume (ver src/lib/pwa.ts).
 */

const VERSION = "enois-v17";
const STATIC_CACHE = `${VERSION}-static`;
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = `${VERSION}-data`;
const SHELL_MAX_ENTRIES = 24;
const NAVIGATION_TIMEOUT_MS = 10000;
const SHELL_EXCLUDED_PATHS = ["/auth", "/entrar", "/responsavel"];
const SENSITIVE_QUERY_PARAMS = [
  "token",
  "code",
  "state",
  "push",
  "n",
  "convite",
  "invite",
  "email",
];
const SHELL_DROPPED_HEADERS = ["content-encoding", "content-length", "transfer-encoding", "vary"];

const PRECACHE = [
  "/offline.html",
  "/brand/mark-primary.svg",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/favicon.svg",
  "/icons/brand-icon-192.png",
  "/icons/brand-icon-512.png",
  "/icons/brand-icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const STATIC_DESTINATIONS = ["script", "style", "image", "font"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isApiRequest(url) {
  return url.pathname.startsWith("/api/") || url.pathname.includes("/api/");
}

function createNonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function shellKey(url) {
  return `${url.origin}${url.pathname}`;
}

function isShellCacheable(url) {
  if (url.origin !== self.location.origin) return false;
  if (
    SHELL_EXCLUDED_PATHS.some(
      (path) => url.pathname === path || url.pathname.startsWith(`${path}/`),
    )
  ) {
    return false;
  }
  return !SENSITIVE_QUERY_PARAMS.some((name) => url.searchParams.has(name));
}

/** Cache API guarda o corpo já decodificado; cabeçalhos de compressão não valem para o HTML remontado. */
function cleanShellHeaders(response) {
  const headers = new Headers(response.headers);
  for (const name of SHELL_DROPPED_HEADERS) headers.delete(name);
  return headers;
}

async function storeShell(request, response) {
  try {
    if (response.status !== 200) return;
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) return;
    const url = new URL(request.url);
    if (!isShellCacheable(url)) return;
    const html = await response.clone().text();
    const cache = await caches.open(SHELL_CACHE);
    await cache.put(
      shellKey(url),
      new Response(html, {
        status: 200,
        statusText: response.statusText,
        headers: cleanShellHeaders(response),
      }),
    );
    const keys = await cache.keys();
    if (keys.length > SHELL_MAX_ENTRIES) {
      const excess = keys.slice(0, keys.length - SHELL_MAX_ENTRIES);
      await Promise.all(excess.map((key) => cache.delete(key)));
    }
  } catch {
    // Cache é melhor esforço: falha de armazenamento não impede a navegação online.
  }
}

/**
 * O HTML guardado carrega o nonce da requisição original no CSP e nos scripts inline. Ao servir
 * offline trocamos os dois lados pelo mesmo nonce novo, para o documento continuar executando sem
 * reaproveitar o nonce de outra visita.
 */
async function cachedShell(request) {
  try {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(shellKey(new URL(request.url)));
    if (!cached) return undefined;
    const html = await cached.text();
    const headers = cleanShellHeaders(cached);
    const csp = headers.get("content-security-policy") || "";
    const match = csp.match(/'nonce-([^']+)'/);
    let body = html;
    if (match) {
      const oldNonce = match[1];
      const newNonce = createNonce();
      headers.set(
        "content-security-policy",
        csp.split(`'nonce-${oldNonce}'`).join(`'nonce-${newNonce}'`),
      );
      body = html.split(oldNonce).join(newNonce);
    }
    return new Response(body, {
      status: cached.status,
      statusText: cached.statusText,
      headers,
    });
  } catch {
    return undefined;
  }
}

async function offlinePage() {
  return (
    (await caches.match("/offline.html")) ||
    new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } })
  );
}

async function fetchNavigation(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);
  try {
    return await fetch(request, { cache: "no-store", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "enois:session-cleared") return;
  const work = caches
    .keys()
    .then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.endsWith("-shell") || key.endsWith("-data"))
          .map((key) => caches.delete(key)),
      ),
    )
    .then(() => undefined)
    .catch(() => undefined);
  if (typeof event.waitUntil === "function") event.waitUntil(work);
});

/**
 * Web Push. O backend manda { title, body, url }; mostramos a notificacao e, no clique,
 * levamos para a tela certa (o post/perfil/conversa de origem).
 */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Énóis";
  const url = data.url || "/notificacoes";

  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/brand-icon-192.png",
      badge: "/icons/brand-icon-192.png",
      // The id lets the app mark the notification read when the person opens it from here.
      data: { url, notificationId: data.notificationId || null },
      // Mensagens de uma conversa chegam com a mesma tag: o push novo substitui o anterior na
      // bandeja em vez de empilhar, e `renotify` faz o substituto avisar de novo.
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
    }),
  );
});

/**
 * O navegador trocou a inscricao (limpeza do servico de push, troca de conta no aparelho). Recria
 * e avisa a aba para registrar a nova no backend.
 *
 * A chave vem do proprio evento: o Chrome entrega a inscricao nova pronta (`newSubscription`) e o
 * Firefox entrega a antiga, cuja chave ainda serve. Nao da para buscar a chave no servidor daqui:
 * em producao a API mora em outro host (`VITE_API_BACKEND`) e este arquivo nao conhece a URL.
 * Sem chave nenhuma nada e recriado — o proximo carregamento do app ve que nao ha inscricao, mostra
 * "desligado" e a pessoa liga de novo (`syncPushSubscription` em src/lib/push.ts).
 */
self.addEventListener("pushsubscriptionchange", (event) => {
  const renovada = event.newSubscription
    ? Promise.resolve(event.newSubscription)
    : Promise.resolve(event.oldSubscription?.options?.applicationServerKey).then((chave) =>
        chave
          ? self.registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: chave,
            })
          : null,
      );

  event.waitUntil(
    renovada
      .then((subscription) => {
        if (!subscription) return undefined;
        return self.clients
          .matchAll({ type: "window", includeUncontrolled: true })
          .then((clients) => {
            for (const client of clients) {
              client.postMessage({
                type: "enois:push-subscription",
                subscription: subscription.toJSON(),
              });
            }
          });
      })
      .catch(() => undefined),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/feed";
  const notificationId = event.notification.data?.notificationId || null;

  // O href do backend nao e sempre um caminho de API: ha hrefs do app ("/configuracoes/seguranca")
  // que nao sao rota do front — a rota certa esta na tabela do app (src/utils/navigation.ts), que
  // o service worker nao conhece. Navegar direto abriria a API ("/api/feed/posts/xxx") ou um
  // caminho inexistente (404). Entao o worker nunca decide sozinho: entrega o href para a aba,
  // que traduz pela mesma tabela da notificacao interna.
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Se o app ja esta aberto, so foca e entrega o href (evita abrir outra aba).
      for (const client of clients) {
        if ("focus" in client) {
          client.focus();
          if ("postMessage" in client) {
            client.postMessage({
              type: "enois:navigate",
              href: url,
              ...(notificationId ? { notificationId } : {}),
            });
          }
          return undefined;
        }
      }
      // Sem aba aberta nao ha quem traduza: abre o app com o destino na query e ele navega pela
      // tabela. O caminho sozinho nao serve porque pode nao ser rota do front.
      const read = notificationId ? `&n=${encodeURIComponent(notificationId)}` : "";
      return self.clients.openWindow(`/?push=${encodeURIComponent(url)}${read}`);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Só lidamos com o próprio host; terceiros (fontes, backend) passam direto.
  if (url.origin !== self.location.origin) return;
  if (isApiRequest(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        let response;
        try {
          response = await fetchNavigation(request);
        } catch {
          return (await cachedShell(request)) || (await offlinePage());
        }
        if (response.status >= 500) {
          const cached = await cachedShell(request);
          if (cached) return cached;
        }
        if (response.status === 200) {
          const storing = storeShell(request, response.clone());
          if (typeof event.waitUntil === "function") event.waitUntil(storing);
          else void storing;
        }
        return response;
      })(),
    );
    return;
  }

  // Figurinhas e reações oficiais da É Nóis: cache-first sem revalidar na rede a cada uso.
  if (url.pathname.startsWith("/emojis/enois/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  if (STATIC_DESTINATIONS.includes(request.destination)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
