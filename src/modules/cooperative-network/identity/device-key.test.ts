import { describe, expect, it } from "vitest";

import {
  base64UrlDecode,
  base64UrlEncode,
  canonicalChallengePayload,
  canonicalPublicJwk,
  generateDeviceKey,
  signChallengePayload,
  thumbprintOf,
} from "./device-key";

describe("identidade criptográfica do dispositivo", () => {
  it("gera par ECDSA P-256 com privada não exportável e JWK público canônico sem d", async () => {
    const identity = await generateDeviceKey();

    expect(identity.privateKey.type).toBe("private");
    expect(identity.privateKey.extractable).toBe(false);
    expect(identity.privateKey.algorithm).toMatchObject({ name: "ECDSA", namedCurve: "P-256" });
    expect(identity.publicJwk).toEqual({
      kty: "EC",
      crv: "P-256",
      x: expect.any(String),
      y: expect.any(String),
    });
    expect(identity.publicJwk).not.toHaveProperty("d");
    expect(identity.thumbprint).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(identity.thumbprint).toBe(await thumbprintOf(identity.publicJwk));
    expect(identity.publicJwk.x).toBe(base64UrlEncode(base64UrlDecode(identity.publicJwk.x)));
  });

  it("calcula o thumbprint RFC 7638 sobre kty/crv/x/y em ordem lexicográfica", async () => {
    const identity = await generateDeviceKey();
    const canonical = `{"crv":"P-256","kty":"EC","x":"${identity.publicJwk.x}","y":"${identity.publicJwk.y}"}`;

    expect(canonicalPublicJwk(identity.publicJwk)).toBe(canonical);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
    expect(identity.thumbprint).toBe(base64UrlEncode(new Uint8Array(digest)));
  });

  it("recusa coordenada de chave fora do tamanho P-256", () => {
    expect(() => canonicalPublicJwk({ kty: "EC", crv: "P-256", x: "AAAA", y: "AAAA" })).toThrow(
      /tamanho P-256/,
    );
  });

  it("assina o payload canônico em P1363 (64 bytes) e a assinatura confere com a chave pública", async () => {
    const identity = await generateDeviceKey();
    const payload = canonicalChallengePayload({
      purpose: "REGISTER",
      challengeId: "ch_1",
      nonce: "nonce_abc",
      keyThumbprint: identity.thumbprint,
      nodeId: null,
      expiresAt: "2026-12-29T12:02:00.000Z",
    });

    const signature = await signChallengePayload(identity.privateKey, payload);

    expect(signature).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(base64UrlDecode(signature)).toHaveLength(64);
    const verifyKey = await crypto.subtle.importKey(
      "jwk",
      identity.publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      verifyKey,
      base64UrlDecode(signature),
      new TextEncoder().encode(payload),
    );
    expect(valid).toBe(true);

    const otherPayload = payload.replace("nonce=nonce_abc", "nonce=nonce_xyz");
    const tampered = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      verifyKey,
      base64UrlDecode(signature),
      new TextEncoder().encode(otherPayload),
    );
    expect(tampered).toBe(false);
  });

  it("reproduz byte a byte o payload canônico do BrowserNodeService", () => {
    expect(
      canonicalChallengePayload({
        purpose: "RENEW",
        challengeId: "ch_2",
        nonce: "n",
        keyThumbprint: "tp",
        nodeId: "nb_1",
        expiresAt: "2026-12-29T12:02:00.000Z",
      }),
    ).toBe(
      [
        "enois-browser-node:v1",
        "purpose=RENEW",
        "challengeId=ch_2",
        "nonce=n",
        "keyThumbprint=tp",
        "nodeId=nb_1",
        "expiresAt=2026-12-29T12:02:00.000Z",
      ].join("\n"),
    );
    expect(
      canonicalChallengePayload({
        purpose: "REGISTER",
        challengeId: "ch_3",
        nonce: "n",
        keyThumbprint: "tp",
        nodeId: null,
        expiresAt: "2026-12-29T12:02:00.000Z",
      }),
    ).toContain("\nnodeId=\nexpiresAt=");
  });

  it("codifica e decodifica base64url sem padding", () => {
    const bytes = new Uint8Array([0, 251, 255, 16, 42]);
    const encoded = base64UrlEncode(bytes);
    expect(encoded).not.toMatch(/[+/=]/);
    expect([...base64UrlDecode(encoded)]).toEqual([...bytes]);
  });
});
