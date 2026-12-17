// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A tela de redefinir a senha das conversas: é ela que transforma a nota do banner ("as conversas
 * só abrem com a senha que você tinha antes") em saída de verdade. Precisa recusar o que não é
 * senha válida sem chamar o fluxo, e reconhecer a marca da aba ao voltar para ela.
 */
const mocks = vi.hoisted(() => ({
  redefinir: vi.fn(),
  senhaRedefinidaNaAba: vi.fn(),
  hasLocalKeys: vi.fn(),
  limpar: vi.fn(),
  authenticated: true,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  Link: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useNavigate: () => () => undefined,
}));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => mocks.authenticated }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  redefinirSenhaDaCriptografia: mocks.redefinir,
  hasLocalKeys: mocks.hasLocalKeys,
}));
vi.mock("@/stores/senha-criptografia-redefinida.store", () => ({
  senhaRedefinidaNaAba: mocks.senhaRedefinidaNaAba,
  limparSenhaRedefinidaNaAba: mocks.limpar,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

describe("tela de redefinir a senha das conversas", () => {
  let root: Root;
  let host: HTMLDivElement;

  async function montar() {
    const { Route } = await import("./mensagens.redefinir-senha");
    const Componente = (Route.options as unknown as { component: () => ReactNode }).component;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(<Componente />);
      await flush();
    });
  }

  async function preencher(senha: string, confirmacao: string) {
    const [campoSenha, campoConfirmacao] = Array.from(host.querySelectorAll("input"));
    const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      definir.call(campoSenha, senha);
      campoSenha!.dispatchEvent(new Event("input", { bubbles: true }));
      definir.call(campoConfirmacao, confirmacao);
      campoConfirmacao!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      host
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await flush();
    });
  }

  beforeEach(() => {
    mocks.redefinir.mockReset().mockResolvedValue(true);
    mocks.senhaRedefinidaNaAba.mockReset().mockReturnValue(false);
    mocks.hasLocalKeys.mockReset().mockResolvedValue(true);
    mocks.limpar.mockReset();
    mocks.authenticated = true;
  });

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });

  it("confirmação diferente não redefini nada e diz o porquê", async () => {
    await montar();
    await preencher("senha-das-conversas", "outra-senha");

    expect(mocks.redefinir).not.toHaveBeenCalled();
    expect(host.querySelector("[data-e2e-erro]")!.textContent).toContain("não são iguais");
  });

  it("senha curta não redefini nada", async () => {
    await montar();
    await preencher("curta", "curta");

    expect(mocks.redefinir).not.toHaveBeenCalled();
  });

  it("senha igual na confirmação redefin e mostra o sucesso", async () => {
    await montar();
    await preencher("senha-das-conversas", "senha-das-conversas");

    expect(mocks.redefinir).toHaveBeenCalledWith("senha-das-conversas", "senha-das-conversas");
    expect(host.querySelector("[data-e2e-redefinida]")).not.toBeNull();
  });

  it("aparelho sem a chave das conversas avisa que não há o que redefinir aqui", async () => {
    mocks.hasLocalKeys.mockResolvedValue(false);
    await montar();

    expect(host.querySelector("[data-e2e-sem-chaves]")).not.toBeNull();
  });

  it("voltando para a tela com a marca da aba, mostra o sucesso em vez do formulário", async () => {
    mocks.senhaRedefinidaNaAba.mockReturnValue(true);
    await montar();

    expect(host.querySelector("[data-e2e-redefinida]")).not.toBeNull();
  });
});
