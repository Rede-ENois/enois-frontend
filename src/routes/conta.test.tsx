import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  redirect: (options: Record<string, unknown>) => ({ __redirect: options }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: vi.fn() }));

const { Route } = await import("./conta");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const beforeLoad = options.beforeLoad as () => void;

describe("rota antiga /conta", () => {
  it("redireciona para a página Conta da central de configurações", async () => {
    const { requireAuth } = await import("@/lib/require-auth");
    let thrown: unknown;
    try {
      beforeLoad();
    } catch (error) {
      thrown = error;
    }
    expect(requireAuth).toHaveBeenCalled();
    expect(thrown).toEqual({ __redirect: { to: "/configuracoes/conta", replace: true } });
  });
});
