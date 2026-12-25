import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";

/**
 * O loader da vitrine pública decide entre "esta vitrine não existe" e "não consegui carregar".
 * A API responde 404 para perfil inexistente, banido ou que nunca publicou; rede caída, timeout e
 * 5xx não são a mesma coisa — antes qualquer erro virava a tela de "não existe", mandando a
 * pessoa procurar um problema que não é dela.
 */

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  notFound: () => ({ __notFound: true }),
  Link: () => null,
  useRouter: () => ({ invalidate: vi.fn(), navigate: vi.fn() }),
}));

const { byUsername, profileGet } = vi.hoisted(() => ({
  byUsername: vi.fn(),
  profileGet: vi.fn(),
}));
vi.mock("@/lib/api", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  return {
    ...original,
    mediaApi: { get: vi.fn() },
    portfolioApi: { byUsername },
    profileApi: { get: profileGet },
  };
});

const { Route } = await import("./portfolio.$username");
const options = (Route as unknown as { options: { loader: (args: unknown) => Promise<unknown> } })
  .options;
const load = (username = "ana") => options.loader({ params: { username } });

describe("rota /portfolio/$username", () => {
  beforeEach(() => {
    byUsername.mockReset();
    profileGet.mockReset();
  });

  it("404 da API vira 'não encontrado'", async () => {
    byUsername.mockRejectedValue(new ApiError(404, "PORTFOLIO_NOT_FOUND", "não encontrado"));
    profileGet.mockResolvedValue({ username: "ana", name: "Ana" });

    await expect(load()).rejects.toEqual({ __notFound: true });
  });

  it("falha de rede, 5xx ou timeout não viram 'não encontrado'", async () => {
    byUsername.mockRejectedValue(new ApiError(503, "SERVICE_UNAVAILABLE", "fora do ar"));
    profileGet.mockResolvedValue({ username: "ana", name: "Ana" });
    await expect(load()).rejects.toMatchObject({ status: 503 });

    byUsername.mockRejectedValue(new TypeError("Failed to fetch"));
    profileGet.mockResolvedValue({ username: "ana", name: "Ana" });
    await expect(load()).rejects.toBeInstanceOf(TypeError);
  });

  it("vitrine publicada abre com a vitrine e o perfil", async () => {
    byUsername.mockResolvedValue({ username: "ana", html: "<p>x</p>", blocks: [] });
    profileGet.mockResolvedValue({ username: "ana", name: "Ana" });

    const data = (await load()) as { portfolio: { username: string }; profile: { name: string } };
    expect(data.portfolio.username).toBe("ana");
    expect(data.profile.name).toBe("Ana");
  });
});
