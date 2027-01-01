import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, createCspNonce, permissionsPolicy } from "./csp";

function scriptSrc(policy: string): string {
  return policy.split("; ").find((d) => d.startsWith("script-src")) ?? "";
}

describe("contentSecurityPolicy", () => {
  it("allows inline scripts only through the nonce", () => {
    const src = scriptSrc(contentSecurityPolicy("abc123"));
    expect(src).toContain("'nonce-abc123'");
    expect(src).not.toContain("'unsafe-inline'");
  });

  it("falls back to unsafe-inline only without a nonce (dev server)", () => {
    expect(scriptSrc(contentSecurityPolicy(null))).toContain("'unsafe-inline'");
  });

  it("keeps clickjacking and plugin protections", () => {
    const policy = contentSecurityPolicy("n");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("http://localhost:*");
  });

  it("allows localhost connect-src only without a nonce (dev server)", () => {
    const policy = contentSecurityPolicy(null);
    expect(policy).toContain("http://localhost:* http://127.0.0.1:*");
  });

  it("libera Worker dedicado só da própria origem e não abre WASM", () => {
    for (const nonce of ["n", null]) {
      const policy = contentSecurityPolicy(nonce);
      expect(policy).toContain("worker-src 'self'");
      expect(policy).not.toContain("worker-src 'self' blob:");
      expect(policy).not.toContain("'wasm-unsafe-eval'");
      expect(policy).not.toContain("'unsafe-eval'");
    }
  });
});

describe("createCspNonce", () => {
  it("is fresh on every call", () => {
    expect(createCspNonce()).not.toBe(createCspNonce());
    expect(createCspNonce()).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});

describe("permissionsPolicy", () => {
  it("libera microfone, câmera e captura de tela só para a própria página", () => {
    const policy = permissionsPolicy();
    expect(policy).toContain("microphone=(self)");
    expect(policy).toContain("camera=(self)");
    expect(policy).toContain("display-capture=(self)");
    expect(policy).not.toContain("https://");
  });

  it("mantém fechadas as permissões que a chamada nativa não usa", () => {
    const policy = permissionsPolicy();
    expect(policy).toContain("geolocation=()");
    expect(policy).toContain("payment=()");
    expect(policy).toContain("usb=()");
  });
});
