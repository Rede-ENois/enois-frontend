import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const post = vi.fn();

vi.mock("../api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api-client")>();
  return {
    ...actual,
    api: {
      get: (path: string): unknown => get(path),
      post: (path: string, body: unknown): unknown => post(path, body),
    },
  };
});

const { adminNetworkApi } = await import("./admin-network");

describe("adminNetworkApi.browsers", () => {
  afterEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("lista navegadores e os disponíveis para descoberta em rotas separadas dos servidores", async () => {
    await adminNetworkApi.browsers();
    expect(get).toHaveBeenLastCalledWith("/admin/network/browsers?limit=200");

    await adminNetworkApi.browsers(50);
    expect(get).toHaveBeenLastCalledWith("/admin/network/browsers?limit=50");

    await adminNetworkApi.discoverableBrowsers();
    expect(get).toHaveBeenLastCalledWith("/admin/network/browsers/discoverable");
  });

  it("suspende, retoma e coloca em quarentena codificando o id", async () => {
    await adminNetworkApi.suspendBrowser("nb/1");
    expect(post).toHaveBeenLastCalledWith("/admin/network/browsers/nb%2F1/suspend", undefined);

    await adminNetworkApi.resumeBrowser("nb_2");
    expect(post).toHaveBeenLastCalledWith("/admin/network/browsers/nb_2/resume", undefined);

    const until = "2026-12-31T12:00:00.000Z";
    await adminNetworkApi.quarantineBrowser("nb_3", { reason: "anomalia", until });
    expect(post).toHaveBeenLastCalledWith("/admin/network/browsers/nb_3/quarantine", {
      reason: "anomalia",
      until,
    });
  });
});
