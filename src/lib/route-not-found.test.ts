// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  notFound: () => ({ __notFound: true }),
}));

const { readAuthHint } = vi.hoisted(() => ({ readAuthHint: vi.fn() }));
vi.mock("@/lib/auth-hint", () => ({ readAuthHint }));

const { ApiError } = await import("@/lib/api-client");
const { isNotFoundError, throwNotFoundOn404, throwNotFoundOn404UnlessSessionHint } =
  await import("./route-not-found");

describe("route-not-found", () => {
  beforeEach(() => {
    readAuthHint.mockReset();
    readAuthHint.mockReturnValue(false);
  });

  it("transforma só o 404 da API em notFound", () => {
    expect(() => throwNotFoundOn404(new ApiError(404, "NOT_FOUND", "sumiu"))).toThrow(
      expect.objectContaining({ __notFound: true }),
    );
    expect(() => throwNotFoundOn404(new ApiError(500, "INTERNAL", "erro"))).toThrow(
      expect.objectContaining({ status: 500 }),
    );
    expect(() => throwNotFoundOn404(new ApiError(429, "RATE_LIMITED", "devagar"))).toThrow(
      expect.objectContaining({ status: 429 }),
    );
    expect(() => throwNotFoundOn404(new TypeError("Failed to fetch"))).toThrow(TypeError);
  });

  it("reconhece 404 sem confundir outros erros", () => {
    expect(isNotFoundError(new ApiError(404, "NOT_FOUND", "sumiu"))).toBe(true);
    expect(isNotFoundError(new ApiError(403, "FORBIDDEN", "barrado"))).toBe(false);
    expect(isNotFoundError(new Error("404"))).toBe(false);
  });

  it("no SSR sem pista de sessão, 404 é notFound", () => {
    const originalWindow = globalThis.window;
    vi.stubGlobal("window", undefined);
    try {
      expect(() =>
        throwNotFoundOn404UnlessSessionHint(new ApiError(404, "NOT_FOUND", "sumiu")),
      ).toThrow(expect.objectContaining({ __notFound: true }));
    } finally {
      vi.stubGlobal("window", originalWindow);
    }
  });

  it("no SSR com pista de sessão, 404 fica para o cliente resolver", () => {
    const originalWindow = globalThis.window;
    vi.stubGlobal("window", undefined);
    readAuthHint.mockReturnValue(true);
    try {
      expect(() =>
        throwNotFoundOn404UnlessSessionHint(new ApiError(404, "NOT_FOUND", "sumiu")),
      ).not.toThrow();
    } finally {
      vi.stubGlobal("window", originalWindow);
    }
  });

  it("no cliente 404 é sempre notFound; outras falhas sobem", () => {
    vi.stubGlobal("window", {});
    readAuthHint.mockReturnValue(true);
    try {
      expect(() =>
        throwNotFoundOn404UnlessSessionHint(new ApiError(404, "NOT_FOUND", "sumiu")),
      ).toThrow(expect.objectContaining({ __notFound: true }));
      expect(() =>
        throwNotFoundOn404UnlessSessionHint(new ApiError(500, "INTERNAL", "erro")),
      ).toThrow(expect.objectContaining({ status: 500 }));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
