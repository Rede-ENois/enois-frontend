// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Trocar a senha do login tem que levar as mensagens cifradas junto.
 *
 * A chave privada das mensagens fica no servidor cifrada com a SENHA. A ordem importa: a troca
 * revoga a sessão, então a recifragem vai ANTES do POST da senha (depois dele o envio das chaves
 * volta 401 e a cópia do servidor fica presa na senha antiga). A recifragem cobre o par ativo e
 * todas as gerações do histórico; quem não tem chaves neste aparelho não faz nada.
 */
const ordem: string[] = [];
const mocks = vi.hoisted(() => ({
  changePassword: vi.fn(),
  clearSession: vi.fn(),
  reencryptAllAndUpload: vi.fn(),
  me: vi.fn(),
  submit: vi.fn<(values: { currentPassword: string; newPassword: string }) => void>(),
  // O aparelho como o key-manager o vê: a privada da sessão guardada aqui (cifrada) e a marca da
  // recifragem pendente no IndexedDB.
  chaveLocalDaRecifragem: vi.fn<() => Promise<string | null>>(),
  chavePublicaLocalDaRecifragem: vi.fn<() => Promise<string | null>>(),
  registrarRecifragemPendente: vi.fn(async () => {}),
}));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  authApi: { changePassword: mocks.changePassword, me: mocks.me },
  clearSession: mocks.clearSession,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  reencryptAllAndUpload: mocks.reencryptAllAndUpload,
  chaveLocalDaRecifragem: mocks.chaveLocalDaRecifragem,
  chavePublicaLocalDaRecifragem: mocks.chavePublicaLocalDaRecifragem,
  registrarRecifragemPendente: mocks.registrarRecifragemPendente,
  // O diálogo distingue "nada confirmado" de "ativa já recifrada" pelo tipo do erro.
  RecifragemParcialError: class RecifragemParcialError extends Error {
    enviadas: number;
    total: number;
    ativaRecifrada: boolean;
    constructor(enviadas: number, total: number, ativaRecifrada: boolean) {
      super(`parcial ${enviadas}/${total}`);
      this.enviadas = enviadas;
      this.total = total;
      this.ativaRecifrada = ativaRecifrada;
    }
  },
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.me(), isPending: false }),
}));
// Conta social sem senha: a ativação cria o par com a senha nova (aqui só marca a ordem).
vi.mock("@/lib/e2e/ativar-e2e", () => ({
  ativarE2eComNovaSenha: vi.fn(async () => {
    ordem.push("ativa");
  }),
}));
// A view do DS só entrega os valores e mostra o erro que o diálogo passar; o que importa é a ordem
// dos passos e o que a pessoa vê quando a recifragem falha.
vi.mock("@rede-enois/design-system/domain", () => ({
  ChangePasswordDialog: ({
    onSubmit,
  }: {
    onSubmit: (values: { currentPassword: string; newPassword: string }) => void;
  }) => {
    mocks.submit.mockImplementation(onSubmit);
    return null;
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  return { host, root: createRoot(host) };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const values = { currentPassword: "antiga-123", newPassword: "nova-1234" };
const CHAVE_ENVELOPE = "enois:recifragem-envelope";

/** O par ativo deste "aparelho": a pública sela o envelope, a privada o abre depois. */
async function parDaConta() {
  const { generateKeypair, exportPrivateKey, exportPublicKey } = await import("@/lib/e2e/crypto");
  const par = await generateKeypair();
  return {
    privateKey: await exportPrivateKey(par.privateKey),
    publicKey: await exportPublicKey(par.publicKey),
  };
}

function aparelhoCom(par: { privateKey: string; publicKey: string }) {
  mocks.chaveLocalDaRecifragem.mockResolvedValue(par.privateKey);
  mocks.chavePublicaLocalDaRecifragem.mockResolvedValue(par.publicKey);
}

describe("troca de senha e as chaves das mensagens", () => {
  beforeEach(() => {
    sessionStorage.clear();
    ordem.length = 0;
    mocks.changePassword.mockReset().mockImplementation(async () => {
      ordem.push("senha");
    });
    mocks.clearSession.mockReset().mockImplementation(() => ordem.push("limpa"));
    mocks.reencryptAllAndUpload.mockReset().mockImplementation(async () => {
      ordem.push("chave");
      return 1;
    });
    mocks.me.mockReset().mockReturnValue({ hasPassword: true });
    mocks.chaveLocalDaRecifragem.mockReset().mockResolvedValue(null);
    mocks.chavePublicaLocalDaRecifragem.mockReset().mockResolvedValue(null);
    mocks.registrarRecifragemPendente.mockReset().mockImplementation(async () => {});
  });

  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  beforeEach(() => {
    // O jsdom não navega em `location.href = …`; o destino que o diálogo pede fica num objeto
    // do teste (o aviso vai na URL justamente para sobreviver ao recarregamento).
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { href: "" },
    });
  });

  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  const destino = () => new URL(String(window.location.href), "http://localhost");

  async function changePassword() {
    await act(async () => (await import("./change-password-dialog")).ChangePasswordDialog);
    const { ChangePasswordDialog } = await import("./change-password-dialog");
    ({ root, host } = mount());
    await act(async () => {
      root?.render(<ChangePasswordDialog open onOpenChange={() => {}} />);
    });
    await act(async () => {
      mocks.submit(values);
    });
    await flush();
  }

  it("recifra as chaves com a senha nova ANTES de a troca revogar a sessão", async () => {
    await changePassword();

    expect(ordem).toEqual(["chave", "senha", "limpa"]);
    expect(mocks.reencryptAllAndUpload).toHaveBeenCalledWith("nova-1234");
    expect(destino().pathname).toBe("/entrar");
    expect(destino().searchParams.get("tab")).toBe("login");
    expect(destino().searchParams.has("aviso")).toBe(false);
  });

  it("sem chave neste aparelho não inventa envelope: só troca a senha", async () => {
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      return 0;
    });

    await changePassword();

    expect(ordem).toEqual(["chave", "senha", "limpa"]);
    expect(destino().pathname).toBe("/entrar");
    expect(destino().searchParams.has("aviso")).toBe(false);
  });

  it("conta criando a primeira senha (sem senha antes) não mexe em chave de aparelho", async () => {
    mocks.me.mockReturnValue({ hasPassword: false });
    // O aparelho sem privada: nada a cifrar, então não há envelope e a ativação não roda.
    aparelhoCom({ privateKey: "", publicKey: "" });
    mocks.chaveLocalDaRecifragem.mockResolvedValue(null);
    mocks.chavePublicaLocalDaRecifragem.mockResolvedValue(null);

    await changePassword();

    // Nada de chave de aparelho: a ativação do banner é quem cria o par, com a senha nova, e
    // roda antes da troca — depois dela a sessão já morreu e o upload do par volta 401.
    expect(mocks.reencryptAllAndUpload).not.toHaveBeenCalled();
    expect(ordem).toEqual(["ativa", "senha", "limpa"]);
    expect(sessionStorage.getItem(CHAVE_ENVELOPE)).toBeNull();
  });

  it("falha na recifragem troca a senha mesmo assim e leva o aviso para o login", async () => {
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    await changePassword();

    // Nunca prender a pessoa numa senha que ela está abandonando: a troca acontece.
    expect(ordem).toEqual(["chave", "senha", "limpa"]);
    // E a falha não some em silêncio: o aviso vai na URL, que sobrevive ao recarregamento.
    expect(destino().pathname).toBe("/entrar");
    expect(destino().searchParams.get("aviso")).toBe("chaves");
    // A marca diz ao login que há algo a reenviar; o envelope, só ele, guarda a senha — cifrada.
    expect(mocks.registrarRecifragemPendente).toHaveBeenCalled();
  });

  it("a senha nova sobrevive ao reload do diálogo, cifrada e aberta só pela privada da sessão", async () => {
    const par = await parDaConta();
    aparelhoCom(par);
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    await changePassword();
    expect(destino().searchParams.get("aviso")).toBe("chaves");

    // O jsdom não recarrega: um documento novo é simulado soltando tudo o que era do documento
    // antigo (a view do DS, o React) e replantando só o que o navegador mantém entre cargas — os
    // storages. Um `let` de módulo morreria aqui, junto com a chave da página; o envelope não.
    vi.resetModules();
    const guardado = sessionStorage.getItem(CHAVE_ENVELOPE);
    expect(guardado).toBeTruthy();
    // Nada da senha nova aparece na aba, em claro, nem como pedaço do JSON.
    expect(guardado).not.toContain("nova-1234");
    expect(guardado).not.toContain(btoa("nova-1234"));

    const { abrirEnvelopeDaRecifragem } = await import("@/stores/senha-recifragem.store");
    const { importPrivateKey } = await import("@/lib/e2e/crypto");
    expect(await abrirEnvelopeDaRecifragem(await importPrivateKey(par.privateKey))).toBe(
      "nova-1234",
    );
  });

  it("o envelope não abre com outra chave (sessão de outra conta, outro aparelho)", async () => {
    aparelhoCom(await parDaConta());
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    await changePassword();
    vi.resetModules();

    const { abrirEnvelopeDaRecifragem } = await import("@/stores/senha-recifragem.store");
    const { importPrivateKey } = await import("@/lib/e2e/crypto");
    expect(
      await abrirEnvelopeDaRecifragem(await importPrivateKey((await parDaConta()).privateKey)),
    ).toBeNull();
  });

  it("troca que precisa de retomada sem chave no aparelho não guarda senha nenhuma", async () => {
    aparelhoCom({ privateKey: "", publicKey: "" });
    mocks.chaveLocalDaRecifragem.mockResolvedValue(null);
    mocks.chavePublicaLocalDaRecifragem.mockResolvedValue(null);
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    await changePassword();

    expect(destino().searchParams.get("aviso")).toBe("chaves");
    expect(sessionStorage.getItem(CHAVE_ENVELOPE)).toBeNull();
  });

  it("troca sem pendência não guarda nem marca nada na aba", async () => {
    aparelhoCom(await parDaConta());

    await changePassword();

    expect(sessionStorage.getItem(CHAVE_ENVELOPE)).toBeNull();
    expect(mocks.registrarRecifragemPendente).not.toHaveBeenCalled();
  });

  it("falha no meio do lote leva o aviso de ativa já recifrada", async () => {
    const { RecifragemParcialError } = await import("@/lib/e2e/key-manager");
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new RecifragemParcialError(50, 80, true, new Error("timeout"));
    });

    await changePassword();

    expect(ordem).toEqual(["chave", "senha", "limpa"]);
    expect(destino().searchParams.get("aviso")).toBe("chaves-parciais");
  });
});
