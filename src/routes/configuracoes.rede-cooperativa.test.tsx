import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
}));

const { Route } = await import("./configuracoes.rede-cooperativa");
const options = (Route as unknown as { options: Record<string, unknown> }).options;

describe("rota /configuracoes/rede-cooperativa", () => {
  it("define o título da aba e monta a tela de rede cooperativa", () => {
    const head = (options.head as () => { meta: { title: string }[] })();
    expect(head.meta[0].title).toBe("Rede cooperativa · Configurações · Énóis");
    expect(options.component).toBeTypeOf("function");
  });
});
