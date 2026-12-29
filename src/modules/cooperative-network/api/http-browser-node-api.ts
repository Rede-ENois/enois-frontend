import type { BrowserNodeApi } from "@/types/application/cooperative-network/browser-node-api";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";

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
 * Rotas públicas do dispositivo (desafio, renovação e heartbeat) NÃO usam o cliente `api` de
 * sessão: vão sem cookies (`credentials: "omit"`), com origem declarada e, quando preciso, a
 * credencial bearer curta do próprio nó. Isso impede que a sessão do navegador viaje junto por
 * acidente e deixa explícito que a autorização ali é a prova de posse do dispositivo.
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
}
