// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EVENTO_ENTRADA, fireSessionStarted, guardarSenhaDoLoginNova } from "@/lib/pending-rewrap";

/**
 * A retomada da recifragem fica presa à sessão NOVA e à senha que a pessoa tem em mãos.
 *
 * A troca de senha revoga a sessão; reler durante o login saía com 401. Este componente é o
 * "depois": espera a sessão abrir (na montagem, com a sessão já aberta; ou no `EVENTO_ENTRADA` que
 * o login dispara no mesmo documento) e entrega a senha guardada para `retomarRecifragemPendente`.
 * O consumidor aqui é o de verdade — só o IndexedDB e o POST saem daqui.
 */
const mocks = vi.hoisted(() => ({
  autenticado: { value: true },
  pendingRewrap: vi.fn<() => Promise<"chaves" | "chaves-parciais" | null>>(),
  retomar: vi.fn<(senha: string) => Promise<boolean>>(),
}));

vi.mock("@/lib/use-auth", () => ({
  useIsAuthenticated: () => mocks.autenticado.value,
  isAuthenticated: () => mocks.autenticado.value,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  pendingRewrap: mocks.pendingRewrap,
  retomarRecifragemPendente: mocks.retomar,
}));

const CHAVE_NA_ABA = "enois:senha-recifragem";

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
    sessionStorage.clear();
  });

  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
    root = null;
    host = null;
    sessionStorage.clear();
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

  async function entrar() {
    await act(async () => {
      fireSessionStarted();
    });
    await act(flush);
  }

  it("com pendência e senha guardada, reenvia com a sessão já aberta", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves-parciais");
    guardarSenhaDoLoginNova("senha-nova");

    await montar();

    expect(mocks.retomar).toHaveBeenCalledWith("senha-nova");
    // Concluída: a senha sai da aba.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
  });

  it("entrada comum (sem pendência) não custa nada além de ler a marca", async () => {
    mocks.pendingRewrap.mockResolvedValue(null);

    await montar();

    expect(mocks.retomar).not.toHaveBeenCalled();
    // Sem pendência, a senha guardada nem é tocada.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
  });

  it("pendência sem a senha (redefinição por e-mail) não inventa envio", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves");

    await montar();

    // A marca continua no IndexedDB: a próxima troca ou entrada com senha conclui.
    expect(mocks.retomar).not.toHaveBeenCalled();
  });

  it("visitante não mexe em chave nenhuma", async () => {
    mocks.autenticado.value = false;

    await montar();

    expect(mocks.pendingRewrap).not.toHaveBeenCalled();
  });

  it("montado deslogado, o login no mesmo documento dispara a retomada", async () => {
    mocks.autenticado.value = false;
    mocks.pendingRewrap.mockResolvedValue("chaves");
    guardarSenhaDoLoginNova("senha-digitada");
    await montar();
    expect(mocks.retomar).not.toHaveBeenCalled();

    // `storeSession` avisa a entrada; sem o listener a senha morria na aba e nada era reenviado.
    mocks.autenticado.value = true;
    await entrar();

    expect(mocks.retomar).toHaveBeenCalledWith("senha-digitada");
  });

  it("falha não engessa: a mesma entrada tentada de novo reenvia e consome a senha", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves");
    guardarSenhaDoLoginNova("senha-nova");
    mocks.retomar.mockResolvedValueOnce(false);

    await montar();
    expect(mocks.retomar).toHaveBeenCalledTimes(1);
    // Falhou: a senha continua na aba (e é consumida a cada tentativa, nunca copiada para outro
    // lugar), então uma nova entrada pode tentar outra vez.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
    guardarSenhaDoLoginNova("senha-nova");

    await entrar();

    expect(mocks.retomar).toHaveBeenCalledTimes(2);
    expect(mocks.retomar).toHaveBeenLastCalledWith("senha-nova");
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
  });

  it("deslogado depois, o aviso de entrada não envia nada", async () => {
    mocks.autenticado.value = false;

    await montar();
    await entrar();

    // Sem a pista de sessão o servidor recusaria (401); a marca e a senha esperam o login de verdade.
    expect(mocks.pendingRewrap).not.toHaveBeenCalled();
  });

  it("o aviso de entrada é o mesmo nome que o login dispara", () => {
    // O contrato entre `storeSession` e este componente: um nome só, exportado por um lugar só.
    expect(EVENTO_ENTRADA).toBe("enois:sessao-iniciada");
  });
});
