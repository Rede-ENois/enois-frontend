import type { CallJoin } from "@/types/application/call/call-join";
import { afterEach, describe, expect, it, vi } from "vitest";

import { callEmbedUrlWithFallback } from "./call-host-fallback";

const JOIN: CallJoin = {
  callId: "call_1",
  kind: "AUDIO",
  modality: "DIRECT",
  host: "https://meet.enois.ia.br",
  tokenTtlSeconds: 7200,
  room: "sala-sem-nome-deusuario",
  jwt: "token.assinado",
  call: {
    id: "call_1",
    kind: "AUDIO",
    modality: "DIRECT",
    conversationId: "conv",
    groupId: null,
    topicId: null,
    eventId: null,
    initiatorId: "u1",
    displayName: "Ana",
    state: "ACTIVE",
    createdAt: "2026-11-03T12:00:00Z",
    answeredAt: null,
    endedAt: null,
    endReason: null,
    expiresAt: null,
    participantCount: 2,
    isInitiator: true,
    myState: "JOINED",
  },
};

/** Fetch de mentira com a resposta que o teste quiser: resolve, lança ou fica pendurado. */
function stubFetch(answer: "ok" | "error" | "hang") {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (answer === "ok") return Promise.resolve(new Response("ok"));
    if (answer === "error") return Promise.reject(new TypeError("Failed to fetch"));
    return new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("The operation was aborted.", "AbortError")),
      );
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("callEmbedUrlWithFallback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("com o servidor principal respondendo, a sala abre na origem da credencial", async () => {
    const fetchMock = stubFetch("ok");
    const url = await callEmbedUrlWithFallback(JOIN);
    expect(new URL(url).origin).toBe("https://meet.enois.ia.br");
    expect(new URL(url).pathname).toBe("/sala-sem-nome-deusuario");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://meet.enois.ia.br/healthz",
      expect.objectContaining({ method: "HEAD", mode: "no-cors" }),
    );
  });

  it("quando o principal estoura os 3 segundos, troca só o endereço", async () => {
    vi.useFakeTimers();
    stubFetch("hang");
    const pending = callEmbedUrlWithFallback(JOIN);
    await vi.advanceTimersByTimeAsync(3_000);
    const fallback = new URL(await pending);
    const primary = new URL(
      "https://meet.enois.ia.br/sala-sem-nome-deusuario?jwt=token.assinado" +
        "#config.p2p.enabled=false&config.startWithVideoMuted=true&config.prejoinConfig.enabled=false&config.disableDeepLinking=true",
    );
    expect(fallback.origin).toBe("https://meet-epapo.vercel.app");
    expect(fallback.pathname).toBe(primary.pathname);
    expect(fallback.search).toBe(primary.search);
    expect(fallback.hash).toBe(primary.hash);
  });

  it("falha de rede no principal também cai no espelho", async () => {
    stubFetch("error");
    const url = new URL(await callEmbedUrlWithFallback(JOIN));
    expect(url.origin).toBe("https://meet-epapo.vercel.app");
    expect(url.searchParams.get("jwt")).toBe("token.assinado");
  });

  it("host que não é o principal não é sondado nem virado no espelho", async () => {
    const fetchMock = stubFetch("ok");
    await expect(
      callEmbedUrlWithFallback({ ...JOIN, host: "https://outro-servidor.example" }),
    ).rejects.toThrow("untrusted call host");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
