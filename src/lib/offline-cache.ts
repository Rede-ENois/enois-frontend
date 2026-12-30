/**
 * Cache offline de dados do app (PWA/TWA).
 *
 * O service worker guarda o shell das páginas visitadas e os estáticos; aqui ficam as respostas
 * JSON que o app já baixou para continuar navegando sem rede (inclusive dentro do TWA). Só entra
 * uma allowlist de leitura e só por GET: escrita, sessão, mensagens, carteira e rotas
 * administrativas nunca são guardadas. O cache é separado por dono da sessão, expira e é apagado
 * ao encerrar a sessão (aparelho compartilhado não herda dado de quem saiu).
 */
import { offlineCacheScope, offlineSessionActive } from "@/stores/offline-cache.store";

export const OFFLINE_CACHE_VERSION = "enois-v17";
export const OFFLINE_DATA_CACHE = `${OFFLINE_CACHE_VERSION}-data`;
export const OFFLINE_SHELL_CACHE = `${OFFLINE_CACHE_VERSION}-shell`;
export const OFFLINE_SESSION_CLEARED_MESSAGE = "enois:session-cleared";

const OFFLINE_DATA_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CACHED_BODY_CHARS = 500_000;
const MAX_CACHED_RESPONSES = 60;
const MAX_CACHED_TOTAL_CHARS = 4_000_000;

/** Perfil público, publicações e seções que a tela de perfil consulta. */
const USER_PROFILE_PATH =
  /^\/users\/(?!search$|by-id$|by-id\/)[^/]+(?:\/(?:posts|pin|replies|diario|experiences|projects|seals|apoiador))?$/;
const USER_PROFILE_BY_ID_PATH = /^\/users\/by-id\/[^/]+$/;
const FEED_POST_PATH = /^\/feed\/posts\/[^/]+(?:\/.*)?$/;
const COMMUNITY_PATH =
  /^\/communities(?:\/(?!search(?:\/|$))[^/]+(?:\/(?:feed|pin|members|channels))?|\/(?!search(?:\/|$))[^/]+\/channels\/[^/]+\/posts)?$/;
const COMMUNITY_CHANNEL_PATH = /^\/communities\/[^/]+\/channels(?:\/.*)?$/;

function cacheAvailable(): boolean {
  return typeof caches !== "undefined" && typeof caches.open === "function";
}

function pathnameOf(path: string): string {
  return path.split("?")[0];
}

/**
 * Rotas de leitura cujo último resultado ajuda a abrir o app offline. Qualquer outra rota — em
 * especial mensagens, carteira, admin e autenticação — fica de fora, inclusive as que só mudam
 * por prefixo parecido (busca de usuários, seguidores, rascunhos).
 */
export function isOfflineCacheablePath(path: string): boolean {
  const pathname = pathnameOf(path);
  if (pathname === "/auth/me" || pathname === "/me") return true;
  if (pathname === "/feed" || pathname === "/feed/public" || pathname === "/feed/corporate") {
    return true;
  }
  if (FEED_POST_PATH.test(pathname)) return true;
  if (USER_PROFILE_PATH.test(pathname) || USER_PROFILE_BY_ID_PATH.test(pathname)) return true;
  if (COMMUNITY_PATH.test(pathname)) return true;
  if (
    pathname === "/network/summary" ||
    pathname === "/network/users" ||
    pathname === "/network/suggestions" ||
    pathname === "/network/requests"
  ) {
    return true;
  }
  if (pathname === "/notifications" || pathname === "/notifications/unread-summary") return true;
  return false;
}

function isPrivatePath(path: string): boolean {
  const pathname = pathnameOf(path);
  if (pathname === "/auth/me" || pathname === "/me") return true;
  if (pathname === "/feed" || pathname === "/feed/corporate") return true;
  if (pathname.startsWith("/notifications")) return true;
  if (pathname.startsWith("/network/")) return true;
  if (
    pathname === "/communities/mine" ||
    pathname === "/communities/favorites" ||
    pathname === "/communities/local" ||
    COMMUNITY_CHANNEL_PATH.test(pathname)
  ) {
    return true;
  }
  return false;
}

function offlineCacheKey(path: string): string {
  const origin =
    (typeof window !== "undefined" && window.location?.origin) || "https://enois.ia.br";
  const url = new URL("/__enois-offline-data", origin);
  url.searchParams.set("scope", offlineCacheScope());
  url.searchParams.set("path", path);
  return url.href;
}

/** Os mais antigos saem primeiro; a entrada recém-gravada fica no fim. */
async function trimCache(cache: Cache): Promise<void> {
  const keys = await cache.keys();
  const excess = keys.slice(0, Math.max(0, keys.length - MAX_CACHED_RESPONSES));
  await Promise.all(excess.map((key) => cache.delete(key)));
  const kept = keys.slice(excess.length);
  const entries: { key: Request | string; size: number }[] = [];
  let total = 0;
  for (const key of kept) {
    const response = await cache.match(key);
    const size = Number(response?.headers.get("x-enois-offline-size") ?? "0") || 0;
    entries.push({ key, size });
    total += size;
  }
  while (total > MAX_CACHED_TOTAL_CHARS && entries.length > 0) {
    const oldest = entries.shift();
    if (!oldest) break;
    await cache.delete(oldest.key);
    total -= oldest.size;
  }
}

/** Guarda uma resposta GET bem-sucedida para uso offline. Falha de cache nunca quebra a tela. */
export async function storeOfflineResponse(path: string, response: Response): Promise<void> {
  if (!cacheAvailable() || !isOfflineCacheablePath(path)) return;
  if (isPrivatePath(path) && !offlineSessionActive()) return;
  if (response.headers.get("x-enois-offline") === "1") return;
  try {
    if (response.status !== 200) return;
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) return;
    const body = await response.clone().text();
    if (!body || body.length > MAX_CACHED_BODY_CHARS) return;
    const cache = await caches.open(OFFLINE_DATA_CACHE);
    const key = offlineCacheKey(path);
    const headers = new Headers({
      "content-type": "application/json",
      "x-enois-offline-cached-at": String(Date.now()),
      "x-enois-offline-size": String(body.length),
    });
    await cache.delete(key);
    await cache.put(key, new Response(body, { status: 200, headers }));
    await trimCache(cache);
  } catch {
    // Sem Cache Storage (ou cota estourada) o app continua online normalmente.
  }
}

/** Devolve a resposta guardada para o caminho, respeitando dono da sessão e validade. */
export async function readOfflineResponse(path: string): Promise<Response | null> {
  if (!cacheAvailable() || !isOfflineCacheablePath(path)) return null;
  if (isPrivatePath(path) && !offlineSessionActive()) return null;
  try {
    const cache = await caches.open(OFFLINE_DATA_CACHE);
    const key = offlineCacheKey(path);
    const cached = await cache.match(key);
    if (!cached) return null;
    const cachedAt = Number(cached.headers.get("x-enois-offline-cached-at") ?? "");
    if (!Number.isFinite(cachedAt) || Date.now() - cachedAt > OFFLINE_DATA_TTL_MS) {
      await cache.delete(key);
      return null;
    }
    const body = await cached.text();
    if (!body) {
      await cache.delete(key);
      return null;
    }
    try {
      JSON.parse(body);
    } catch {
      await cache.delete(key);
      return null;
    }
    return new Response(body, {
      status: 200,
      headers: { "content-type": "application/json", "x-enois-offline": "1" },
    });
  } catch {
    return null;
  }
}

/**
 * Apaga os dados e o shell offline. Chamado ao sair, trocar de conta ou quando a sessão morre:
 * o service worker também é avisado para limpar o que ele guardou.
 */
export async function clearOfflineCache(): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({ type: OFFLINE_SESSION_CLEARED_MESSAGE });
    } catch {
      // Sem service worker ativo não há shell para limpar.
    }
  }
  if (!cacheAvailable()) return;
  try {
    const keys = await caches.keys();
    const offline = keys.filter((key) => key.endsWith("-data") || key.endsWith("-shell"));
    await Promise.all(offline.map((key) => caches.delete(key)));
  } catch {
    // Limpeza é melhor esforço; a nova sessão usa outro escopo e não lê o cache antigo.
  }
}
