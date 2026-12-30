/**
 * Leitura do escopo de sessão para o cache offline.
 *
 * Fica na camada de stores porque só ela acessa o `localStorage` diretamente; o cache em si
 * (src/lib/offline-cache.ts) só conhece o dono da sessão como string opaca.
 */

function read(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function offlineSessionActive(): boolean {
  if (read("session_active") !== "1") return false;
  const refreshExpiresAt = read("refresh_expires_at");
  if (!refreshExpiresAt) return true;
  const expiresAt = Date.parse(refreshExpiresAt);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export function offlineSessionUserId(): string | null {
  const raw = read("current_user");
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "id" in parsed &&
      typeof parsed.id === "string" &&
      parsed.id
    ) {
      return parsed.id;
    }
  } catch {
    return null;
  }
  return null;
}

export function offlineCacheScope(): string {
  if (!offlineSessionActive()) return "anon";
  return offlineSessionUserId() ?? "session";
}
