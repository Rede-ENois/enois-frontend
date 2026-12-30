import { CooperativeNetworkError } from "../runtime/cooperative-error";

const ICE_URL_PATTERN = /^(stun|stuns|turn|turns):[^\s]+$/i;

/**
 * Lê a lista de servidores ICE de `VITE_WEBRTC_ICE_SERVERS` (array JSON de `RTCIceServer`).
 * Vazio por padrão: o navegador usa só candidatos locais e nunca fala com STUN/TURN de terceiros
 * sem configuração explícita. TURN configurado aqui é o fallback de relay quando não há caminho
 * direto. Credenciais de TURN são visíveis ao cliente por natureza (limitação documentada).
 */
export function parseIceServers(raw: string | undefined): RTCIceServer[] {
  if (raw == null || !raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CooperativeNetworkError(
      "WEBRTC_CONFIG_INVALID",
      "VITE_WEBRTC_ICE_SERVERS não é um JSON válido.",
    );
  }
  if (!Array.isArray(parsed)) {
    throw new CooperativeNetworkError(
      "WEBRTC_CONFIG_INVALID",
      "VITE_WEBRTC_ICE_SERVERS precisa ser uma lista de servidores ICE.",
    );
  }
  const servers: RTCIceServer[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new CooperativeNetworkError("WEBRTC_CONFIG_INVALID", "Servidor ICE inválido.");
    }
    const record = item as Record<string, unknown>;
    const rawUrls =
      typeof record.urls === "string"
        ? [record.urls]
        : Array.isArray(record.urls)
          ? record.urls
          : null;
    if (!rawUrls || rawUrls.length === 0) {
      throw new CooperativeNetworkError(
        "WEBRTC_CONFIG_INVALID",
        "Servidor ICE sem URLs stun:/turn:.",
      );
    }
    const urls: string[] = [];
    for (const url of rawUrls) {
      if (typeof url !== "string" || !ICE_URL_PATTERN.test(url)) {
        throw new CooperativeNetworkError(
          "WEBRTC_CONFIG_INVALID",
          "URL de servidor ICE fora dos esquemas stun:/stuns:/turn:/turns:.",
        );
      }
      urls.push(url);
    }
    const server: RTCIceServer = { urls: urls.length === 1 ? urls[0] : urls };
    if (typeof record.username === "string" && record.username) server.username = record.username;
    if (typeof record.credential === "string" && record.credential) {
      server.credential = record.credential;
    }
    servers.push(server);
  }
  return servers;
}

/** Lê a configuração do ambiente sem derrubar o app por variável malformada. */
export function configuredIceServers(raw: string | undefined): RTCIceServer[] {
  try {
    return parseIceServers(raw);
  } catch {
    return [];
  }
}

export function envIceServers(): RTCIceServer[] {
  const raw = import.meta.env.VITE_WEBRTC_ICE_SERVERS as string | undefined;
  return configuredIceServers(raw);
}
