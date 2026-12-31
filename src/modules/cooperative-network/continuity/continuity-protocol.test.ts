import type { GeneratedDeviceKey } from "@/types/application/cooperative-network/generated-device-key";
import { beforeAll, describe, expect, it } from "vitest";

import { generateDeviceKey } from "../identity/device-key";
import {
  CONTINUITY_MAX_MESSAGE_TTL_MS,
  CONTINUITY_PROTOCOL,
  MAX_CONTINUITY_BODY_CHARS,
  MAX_CONTINUITY_MESSAGE_CHARS,
  createSignedContinuityMessage,
  parseContinuityEnvelope,
  verifyContinuityEnvelope,
} from "./continuity-protocol";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");

let alice: GeneratedDeviceKey;
let bob: GeneratedDeviceKey;

beforeAll(async () => {
  alice = await generateDeviceKey();
  bob = await generateDeviceKey();
});

async function request(path = "/feed/public", key = alice) {
  return createSignedContinuityMessage({
    privateKey: key.privateKey,
    type: "CACHE_REQUEST",
    requestId: "cc_request_00000001",
    fromNodeId: "node-alice",
    toNodeId: "node-bob",
    issuedAt: NOW,
    path,
  });
}

async function response(
  options: {
    path?: string;
    status?: "OK" | "MISSING" | "FAILED";
    bodyText?: string | null;
    errorCode?: string | null;
    key?: GeneratedDeviceKey;
  } = {},
) {
  const status = options.status ?? "OK";
  return createSignedContinuityMessage({
    privateKey: (options.key ?? bob).privateKey,
    type: "CACHE_RESPONSE",
    requestId: "cc_request_00000001",
    fromNodeId: "node-bob",
    toNodeId: "node-alice",
    issuedAt: NOW,
    path: options.path ?? "/users/ana",
    status,
    bodyText:
      options.bodyText !== undefined
        ? options.bodyText
        : status === "OK"
          ? JSON.stringify({ id: "ana", name: "Ana" })
          : null,
    errorCode: options.errorCode ?? null,
  });
}

describe("protocolo de continuidade do cache (enois-cache:v1)", () => {
  it("assina e verifica pedido e resposta pública amarrados à sessão", async () => {
    const rawRequest = await request();
    const envelope = parseContinuityEnvelope(rawRequest);
    expect(envelope.protocol).toBe(CONTINUITY_PROTOCOL);
    const body = await verifyContinuityEnvelope(envelope, {
      peerJwk: alice.publicJwk,
      fromNodeId: "node-alice",
      toNodeId: "node-bob",
      nowMs: NOW,
    });
    expect(body).toMatchObject({
      type: "CACHE_REQUEST",
      path: "/feed/public",
      status: null,
      bodyText: null,
      errorCode: null,
    });

    const rawResponse = await response();
    const responseEnvelope = parseContinuityEnvelope(rawResponse);
    const responseBody = await verifyContinuityEnvelope(responseEnvelope, {
      peerJwk: bob.publicJwk,
      fromNodeId: "node-bob",
      toNodeId: "node-alice",
      nowMs: NOW,
    });
    expect(responseBody).toMatchObject({
      type: "CACHE_RESPONSE",
      status: "OK",
      path: "/users/ana",
      errorCode: null,
    });
    expect(JSON.parse(responseBody.bodyText ?? "")).toEqual({ id: "ana", name: "Ana" });
  });

  it("só aceita rotas públicas: recusa feed pessoal, perfil privado, busca, notificações e admin", async () => {
    await expect(request("/users/ana")).resolves.toBeTypeOf("string");
    await expect(request("/feed/public?limit=20")).resolves.toBeTypeOf("string");
    // Post público único entrou na continuidade junto com a sanitização do corpo em offline-cache.
    await expect(request("/feed/posts/p1")).resolves.toBeTypeOf("string");
    for (const path of [
      "/feed",
      "/me",
      "/auth/me",
      "/notifications",
      "/network/summary",
      "/feed/posts/p1/comments",
      "/feed/posts/p1/reactions",
      "/users/search?q=ana",
      "/users/by-id/u1",
      "/users/ana/followers",
      "/users/ana/presence",
      "/communities/c1/channels",
      "/mensagens",
      "/admin/network",
    ]) {
      await expect(request(path)).rejects.toMatchObject({ code: "CONTINUITY_PATH_FORBIDDEN" });
      await expect(response({ path })).rejects.toMatchObject({ code: "CONTINUITY_PATH_FORBIDDEN" });
    }
  });

  it("recusa resposta com corpo inválido, grande demais ou incoerente com o status", async () => {
    await expect(response({ bodyText: "{quebrado" })).rejects.toMatchObject({
      code: "CONTINUITY_MESSAGE_INVALID",
    });
    await expect(
      response({ bodyText: JSON.stringify({ texto: "x".repeat(MAX_CONTINUITY_BODY_CHARS) }) }),
    ).rejects.toMatchObject({ code: "CONTINUITY_MESSAGE_INVALID" });
    await expect(response({ status: "MISSING", bodyText: "{}" })).rejects.toMatchObject({
      code: "CONTINUITY_MESSAGE_INVALID",
    });
    await expect(response({ status: "OK", bodyText: null })).rejects.toMatchObject({
      code: "CONTINUITY_MESSAGE_INVALID",
    });
    await expect(response({ status: "FAILED", errorCode: null })).rejects.toMatchObject({
      code: "CONTINUITY_MESSAGE_INVALID",
    });
    const missing = await response({ status: "MISSING", bodyText: null });
    expect(parseContinuityEnvelope(missing).body.status).toBe("MISSING");
    const failed = await response({ status: "FAILED", bodyText: null, errorCode: "CACHE_FAIL" });
    expect(parseContinuityEnvelope(failed).body.errorCode).toBe("CACHE_FAIL");
  });

  it("recusa envelope com origem/destino trocados, assinatura errada, expirado ou TTL acima do teto", async () => {
    const envelope = parseContinuityEnvelope(await request());
    await expect(
      verifyContinuityEnvelope(envelope, {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-carol",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "CONTINUITY_MESSAGE_INVALID" });
    await expect(
      verifyContinuityEnvelope(envelope, {
        peerJwk: bob.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "CONTINUITY_SIGNATURE_INVALID" });
    await expect(
      verifyContinuityEnvelope(envelope, {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW + 60_001,
      }),
    ).rejects.toMatchObject({ code: "CONTINUITY_MESSAGE_EXPIRED" });

    const tooLong = await createSignedContinuityMessage({
      privateKey: alice.privateKey,
      type: "CACHE_REQUEST",
      requestId: "cc_request_00000002",
      fromNodeId: "node-alice",
      toNodeId: "node-bob",
      issuedAt: NOW,
      expiresAt: NOW + CONTINUITY_MAX_MESSAGE_TTL_MS + 1,
      path: "/feed/public",
    });
    await expect(
      verifyContinuityEnvelope(parseContinuityEnvelope(tooLong), {
        peerJwk: alice.publicJwk,
        fromNodeId: "node-alice",
        toNodeId: "node-bob",
        nowMs: NOW,
      }),
    ).rejects.toMatchObject({ code: "CONTINUITY_MESSAGE_INVALID" });

    expect(() => parseContinuityEnvelope('{"v":1,"protocol":"outro"}')).toThrow();
    expect(() => parseContinuityEnvelope("x".repeat(MAX_CONTINUITY_MESSAGE_CHARS + 1))).toThrow();
  });
});
