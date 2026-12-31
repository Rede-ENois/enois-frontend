// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn<() => string | null>(),
  bootstrap: vi.fn(async () => undefined),
  suspend: vi.fn(),
  readPeerCachedBody: vi.fn(async () => "{}"),
  registerPeerCacheProvider: vi.fn(
    (_provider: (path: string) => Promise<string | null>): (() => void) =>
      () =>
        undefined,
  ),
}));

vi.mock("@/lib/current-user", () => ({
  getCurrentUserId: mocks.getCurrentUserId,
}));

vi.mock("@/lib/continuity-bridge", () => ({
  registerPeerCacheProvider: mocks.registerPeerCacheProvider,
}));

vi.mock("@/modules/cooperative-network/runtime/cooperative-network-runtime", () => ({
  getCooperativeNetworkRuntime: () => ({
    bootstrap: mocks.bootstrap,
    suspend: mocks.suspend,
    readPeerCachedBody: mocks.readPeerCachedBody,
  }),
}));

const { CooperativeNetworkMount } = await import("./cooperative-network-mount");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("CooperativeNetworkMount", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it("sem sessão não carrega o runtime nem registra o provedor de cache", async () => {
    mocks.getCurrentUserId.mockReturnValue(null);
    await act(async () => {
      root.render(<CooperativeNetworkMount />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.bootstrap).not.toHaveBeenCalled();
    expect(mocks.registerPeerCacheProvider).not.toHaveBeenCalled();
  });

  it("com sessão carrega o runtime sob demanda, registra o leitor e suspende ao sair", async () => {
    mocks.getCurrentUserId.mockReturnValue("u1");
    await act(async () => {
      root.render(<CooperativeNetworkMount />);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(mocks.bootstrap).toHaveBeenCalledWith("u1");
    expect(mocks.registerPeerCacheProvider).toHaveBeenCalledTimes(1);
    const provider = mocks.registerPeerCacheProvider.mock.calls[0]?.[0];
    expect(provider).toBeTypeOf("function");
    if (!provider) throw new Error("provedor de cache entre pares não registrado");
    await expect(provider("/users/ana")).resolves.toBe("{}");
    expect(mocks.readPeerCachedBody).toHaveBeenCalledWith("/users/ana");

    await act(async () => root.unmount());
    expect(mocks.suspend).toHaveBeenCalledTimes(1);
    // O unmount do afterEach é idempotente no React 19; recriar evita desmontar duas vezes.
    root = createRoot(document.createElement("div"));
  });
});
