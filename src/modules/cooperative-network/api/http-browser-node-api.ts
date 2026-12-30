import type { BrowserConsumedPermission } from "@/types/application/cooperative-network/browser-consumed-permission";
import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserPermission } from "@/types/application/cooperative-network/browser-permission";
import type { BrowserPermissionScope } from "@/types/application/cooperative-network/browser-permission-scope";

import { ApiError, api, apiUrl } from "@/lib/api-client";
import { clientOriginHeader } from "@/lib/api/client-origin";

function parseJson(raw: string): unknown {
  if (!raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function unwrap<T>(data: unknown): T {
  if (data && typeof data === "object" && "body" in data) {
    return (data as { body: T }).body;
  }
  return data as T;
}

/**
 * Rotas públicas do dispositivo (desafio, renovação, heartbeat e permissões) NÃO usam o cliente
 * `api` de sessão: vão sem cookies (`credentials: "omit"`), com origem declarada e, quando
 * preciso, a credencial bearer curta do próprio nó. Isso impede que a sessão do navegador viaje
 * junto por acidente e deixa explícito que a autorização ali é a prova de posse do dispositivo.
 */
async function publicPost<T>(path: string, body: unknown, bearerToken?: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...clientOriginHeader(),
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: "POST",
      credentials: "omit",
      headers,
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.",
      path,
    );
  }
  const data = parseJson(await response.text());
  if (!response.ok) {
    const failure = data as { code?: string; message?: string } | null;
    throw new ApiError(
      response.status,
      failure?.code,
      failure?.message ?? "Não foi possível concluir a operação do dispositivo.",
      path,
    );
  }
  return unwrap<T>(data);
}

async function publicGet<T>(path: string, bearerToken?: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...clientOriginHeader(),
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: "GET",
      credentials: "omit",
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.",
      path,
    );
  }
  const data = parseJson(await response.text());
  if (!response.ok) {
    const failure = data as { code?: string; message?: string } | null;
    throw new ApiError(
      response.status,
      failure?.code,
      failure?.message ?? "Não foi possível concluir a operação do dispositivo.",
      path,
    );
  }
  return unwrap<T>(data);
}

async function publicDelete(path: string, bearerToken: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: "DELETE",
      credentials: "omit",
      headers: {
        Accept: "application/json",
        ...clientOriginHeader(),
        Authorization: `Bearer ${bearerToken}`,
      },
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.",
      path,
    );
  }
  if (!response.ok) {
    const failure = parseJson(await response.text()) as { code?: string; message?: string } | null;
    throw new ApiError(
      response.status,
      failure?.code,
      failure?.message ?? "Não foi possível confirmar o sinal recebido.",
      path,
    );
  }
}

/** Implementação HTTP dos contratos de identidade BROWSER (backend Etapa B, V409). */
export class HttpBrowserNodeApi implements BrowserNodeApi {
  challenge(input: Parameters<BrowserNodeApi["challenge"]>[0]) {
    return publicPost<Awaited<ReturnType<BrowserNodeApi["challenge"]>>>(
      "/network/browser-nodes/challenge",
      input,
    );
  }

  register(input: Parameters<BrowserNodeApi["register"]>[0]) {
    return api.post<Awaited<ReturnType<BrowserNodeApi["register"]>>>(
      "/network/browser-nodes",
      input,
    );
  }

  renew(input: Parameters<BrowserNodeApi["renew"]>[0]) {
    return publicPost<Awaited<ReturnType<BrowserNodeApi["renew"]>>>(
      "/network/browser-nodes/me/credential",
      input,
    );
  }

  heartbeat(token: string, runtimeVersion: string) {
    return publicPost<Awaited<ReturnType<BrowserNodeApi["heartbeat"]>>>(
      "/network/browser-nodes/me/heartbeat",
      { runtimeVersion },
      token,
    );
  }

  list() {
    return api.get<Awaited<ReturnType<BrowserNodeApi["list"]>>>("/network/browser-nodes");
  }

  updateLimits(nodeId: string, patch: Partial<BrowserNodeLimits>) {
    return api.patch<Awaited<ReturnType<BrowserNodeApi["updateLimits"]>>>(
      `/network/browser-nodes/${encodeURIComponent(nodeId)}`,
      patch,
    );
  }

  revoke(nodeId: string) {
    return api.post<Awaited<ReturnType<BrowserNodeApi["revoke"]>>>(
      `/network/browser-nodes/${encodeURIComponent(nodeId)}/revoke`,
    );
  }

  permissions(nodeId: string) {
    return api.get<Awaited<ReturnType<BrowserNodeApi["permissions"]>>>(
      `/network/browser-nodes/${encodeURIComponent(nodeId)}/permissions`,
    );
  }

  grantPermission(nodeId: string, scope: BrowserPermissionScope, ttlSeconds?: number) {
    return api.post<Awaited<ReturnType<BrowserNodeApi["grantPermission"]>>>(
      `/network/browser-nodes/${encodeURIComponent(nodeId)}/permissions`,
      { scope, ttlSeconds },
    );
  }

  revokePermission(nodeId: string, permissionId: string) {
    return api.post<Awaited<ReturnType<BrowserNodeApi["revokePermission"]>>>(
      `/network/browser-nodes/${encodeURIComponent(nodeId)}/permissions/${encodeURIComponent(permissionId)}/revoke`,
    );
  }

  myPermissions(token: string) {
    return publicGet<Awaited<ReturnType<BrowserNodeApi["myPermissions"]>>>(
      "/network/browser-nodes/me/permissions",
      token,
    );
  }

  consumePermission(token: string, input: Parameters<BrowserNodeApi["consumePermission"]>[1]) {
    return publicPost<Awaited<ReturnType<BrowserNodeApi["consumePermission"]>>>(
      "/network/browser-nodes/me/permissions/consume",
      input,
      token,
    );
  }

  /** Etapa F: diretório de pares e caixa de sinalização WebRTC, sempre com bearer curto. */
  listPeers(token: string) {
    return publicGet<Awaited<ReturnType<BrowserNodeApi["listPeers"]>>>(
      "/network/browser-nodes/me/peers",
      token,
    );
  }

  getPeer(token: string, peerNodeId: string) {
    return publicGet<Awaited<ReturnType<BrowserNodeApi["getPeer"]>>>(
      `/network/browser-nodes/me/peers/${encodeURIComponent(peerNodeId)}`,
      token,
    );
  }

  sendSignal(token: string, input: Parameters<BrowserNodeApi["sendSignal"]>[1]) {
    return publicPost<Awaited<ReturnType<BrowserNodeApi["sendSignal"]>>>(
      "/network/browser-nodes/me/signals",
      input,
      token,
    );
  }

  pollSignals(token: string, sessionId?: string) {
    const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
    return publicGet<Awaited<ReturnType<BrowserNodeApi["pollSignals"]>>>(
      `/network/browser-nodes/me/signals${query}`,
      token,
    );
  }

  async ackSignal(token: string, signalId: string) {
    await publicDelete(`/network/browser-nodes/me/signals/${encodeURIComponent(signalId)}`, token);
  }
}
