import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";

/**
 * O loader do perfil decide entre "esta pessoa não existe" e "não consegui carregar". A API
 * responde 404 para usuário inexistente ou banido; rede caída, timeout e 5xx não são a mesma
 * coisa — antes qualquer erro virava "Pessoa não encontrada", mandando a pessoa procurar um
 * problema que não é dela, e o `errorComponent` (tentar de novo) nunca aparecia.
 */

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  notFound: () => ({ __notFound: true }),
  Link: () => null,
  useNavigate: () => vi.fn(),
  useRouter: () => ({ invalidate: vi.fn(), navigate: vi.fn() }),
}));

const { profileGet } = vi.hoisted(() => ({ profileGet: vi.fn() }));
vi.mock("@/lib/api", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  return { ...original, profileApi: { get: profileGet, me: vi.fn(), update: vi.fn() } };
});

const { Route } = await import("./perfil.$username");
const options = (Route as unknown as { options: { loader: (args: unknown) => Promise<unknown> } })
  .options;
const load = (username = "ana") => options.loader({ params: { username } });

describe("rota /perfil/$username", () => {
  beforeEach(() => profileGet.mockReset());

  it("404 da API vira 'não encontrado'", async () => {
    profileGet.mockRejectedValueOnce(new ApiError(404, "USER_NOT_FOUND", "não encontrado"));
    await expect(load()).rejects.toEqual({ __notFound: true });
  });

  it("5xx, rate limit ou falha de rede não viram 'não encontrado'", async () => {
    profileGet.mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR", "estourou"));
    await expect(load()).rejects.toMatchObject({ status: 500 });

    profileGet.mockRejectedValueOnce(new ApiError(429, "RATE_LIMITED", "devagar"));
    await expect(load()).rejects.toMatchObject({ status: 429 });

    profileGet.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(load()).rejects.toBeInstanceOf(TypeError);
  });

  it("perfil existente abre com o usuário", async () => {
    profileGet.mockResolvedValue({ username: "ana", name: "Ana" });
    const data = (await load()) as { user: { name: string } };
    expect(data.user.name).toBe("Ana");
  });
});
