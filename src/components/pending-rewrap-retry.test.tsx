// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EVENTO_ENTRADA, fireSessionStarted } from "@/lib/pending-rewrap";

/**
 * A retomada da recifragem fica presa à sessão NOVA e à senha que a pessoa tem em mãos.
 *
 * A troca de senha revoga a sessão; reler durante o login saía com 401. Este componente é o
 * "depois": espera a sessão abrir (na montagem, com a sessão já aberta; ou no `EVENTO_ENTRADA` que
 * o login dispara no mesmo documento) e abre o envelope selado pela troca para reenviar com a
 * senha nova. O consumidor aqui é o de verdade, com cripto de verdade; só o par do aparelho, o
 * IndexedDB e o POST se substituem.
 */
const mocks = vi.hoisted(() => ({
  autenticado: { value: true },
  pendingRewrap: vi.fn<() => Promise<"chaves" | "chaves-parciais" | null>>(),
  retomar: vi.fn<(senha: string) => Promise<boolean>>(),
  privada: { value: null as string | null },
}));

vi.mock("@/lib/use-auth", () => ({
  useIsAuthenticated: () => mocks.autenticado.value,
  isAuthenticated: () => mocks.autenticado.value,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  pendingRewrap: mocks.pendingRewrap,
  retomarRecifragemPendente: mocks.retomar,
  chaveLocalDaRecifragem: async () => mocks.privada.value,
}));

const CHAVE_NA_ABA = "enois:recifragem-envelope";
const SENHA = "senha-nova";

/** O par deste aparelho e o envelope selado para a pública dele — o que a troca deixa na aba. */
async function selar() {
  const { generateKeypair, exportPrivateKey, exportPublicKey } = await import("@/lib/e2e/crypto");
  const par = await generateKeypair();
  mocks.privada.value = await exportPrivateKey(par.privateKey);
  const { guardarEnvelopeDaRecifragem } = await import("@/stores/senha-recifragem.store");
  const { importPublicKey } = await import("@/lib/e2e/crypto");
  await guardarEnvelopeDaRecifragem(
    SENHA,
    await importPublicKey(await exportPublicKey(par.publicKey)),
  );
}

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
    mocks.privada.value = null;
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

  it("com pendência e envelope selado, reenvia com a sessão já aberta", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves-parciais");
    await selar();

    await montar();

    expect(mocks.retomar).toHaveBeenCalledWith(SENHA);
    // Concluída: a senha sai da aba.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
  });

  it("entrada comum (sem envelope) não custa nada além de ler a aba", async () => {
    mocks.pendingRewrap.mockResolvedValue(null);

    await montar();

    expect(mocks.retomar).not.toHaveBeenCalled();
    expect(mocks.pendingRewrap).not.toHaveBeenCalled();
  });

  it("pendência sem o envelope (outro aparelho) não inventa envio", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves");

    await montar();

    // A marca continua no IndexedDB: uma troca ou redefinição com o par na mão conclui.
    expect(mocks.retomar).not.toHaveBeenCalled();
  });

  it("envelope selado para outro par não abre nem apaga o que havia", async () => {
    await selar();
    const { generateKeypair, exportPrivateKey } = await import("@/lib/e2e/crypto");
    // A sessão é de outro aparelho: a privada não é a que selou.
    mocks.privada.value = await exportPrivateKey((await generateKeypair()).privateKey);

    await montar();

    expect(mocks.retomar).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).not.toBeNull();
  });

  it("nada da senha fica em claro na aba — só o envelope", async () => {
    await selar();

    expect(sessionStorage.getItem(CHAVE_NA_ABA)).not.toContain(SENHA);
  });

  it("visitante não mexe em chave nenhuma", async () => {
    mocks.autenticado.value = false;

    await montar();

    expect(mocks.pendingRewrap).not.toHaveBeenCalled();
  });

  it("montado deslogado, o login no mesmo documento dispara a retomada", async () => {
    mocks.autenticado.value = false;
    mocks.pendingRewrap.mockResolvedValue("chaves");
    await selar();
    await montar();
    expect(mocks.retomar).not.toHaveBeenCalled();

    // `storeSession` avisa a entrada; sem o listener a senha morria na aba e nada era reenviado.
    mocks.autenticado.value = true;
    await entrar();

    expect(mocks.retomar).toHaveBeenCalledWith(SENHA);
  });

  it("falha não engessa: a mesma entrada tentada de novo reenvia e consome o envelope", async () => {
    mocks.pendingRewrap.mockResolvedValue("chaves");
    await selar();
    mocks.retomar.mockResolvedValueOnce(false);

    await montar();
    expect(mocks.retomar).toHaveBeenCalledTimes(1);
    // Falhou: o envelope continua na aba (aberto a cada tentativa, nunca copiado para outro
    // lugar), então uma nova entrada pode tentar outra vez.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).not.toBeNull();

    await entrar();

    expect(mocks.retomar).toHaveBeenCalledTimes(2);
    expect(mocks.retomar).toHaveBeenLastCalledWith(SENHA);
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
