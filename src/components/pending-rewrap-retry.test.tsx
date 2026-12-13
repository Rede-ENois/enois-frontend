// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A recifragem pendente só pode ser reenviada com a sessão NOVA.
 *
 * A troca de senha revoga a sessão; reler durante o login saía com 401 e a mensagem prometia uma
 * conclusão que não existia. Este componente é o "depois": monta na casca, espera a sessão abrir e
 * entrega a senha nova (a única cópia depois da troca) para `retomarRecifragemPendente`.
 */
const mocks = vi.hoisted(() => ({
  autenticado: { value: true },
  pendingRewrap: vi.fn<() => Promise<"chaves" | "chaves-parciais" | null>>(),
  retomar: vi.fn<(senha: string) => Promise<boolean>>(),
  consumirSenha: vi.fn<() => string | null>(),
}));

vi.mock("@/lib/use-auth", () => ({
  useIsAuthenticated: () => mocks.autenticado.value,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  pendingRewrap: mocks.pendingRewrap,
  retomarRecifragemPendente: mocks.retomar,
}));
vi.mock("@/lib/pending-rewrap", () => ({ consumirSenhaDoLoginNova: mocks.consumirSenha }));

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("retomada da recifragem depois do login", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  beforeEach(() => {
    mocks.autenticado.value = true;
    mocks.pendingRewrap.mockReset();
    mocks.retomar.mockReset().mockResolvedValue(true);
    mocks.consumirSenha.mockReset();
  });

  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  async function montar() {
    const { PendingRewrapRetry } = await import("./pending-rewrap-retry");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(<PendingRewrapRetry />);
    });
    await act(flush);
  }

  it("com pendência e senha nova guardada, reenvia com a sessão já aberta", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves-parciais");
    mocks.consumirSenha.mockReturnValue("senha-nova");

    await montar();

    expect(mocks.retomar).toHaveBeenCalledWith("senha-nova");
  });

  it("entrada comum (sem pendência) não custa nada além de ler a marca", async () => {
    mocks.pendingRewrap.mockResolvedValue(null);

    await montar();

    expect(mocks.retomar).not.toHaveBeenCalled();
    // Sem pendência, a senha guardada nem é tocada.
    expect(mocks.consumirSenha).not.toHaveBeenCalled();
  });

  it("pendência sem a senha nova (redefinição por e-mail) não inventa envio", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves");
    mocks.consumirSenha.mockReturnValue(null);

    await montar();

    // A marca continua no IDB: a próxima troca ou entrada com senha conclui.
    expect(mocks.retomar).not.toHaveBeenCalled();
  });

  it("visitante não mexe em chave nenhuma", async () => {
    mocks.autenticado.value = false;

    await montar();

    expect(mocks.pendingRewrap).not.toHaveBeenCalled();
  });
});
