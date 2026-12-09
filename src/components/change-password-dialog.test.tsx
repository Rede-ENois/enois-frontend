// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Trocar a senha do login tem que levar as mensagens cifradas junto.
 *
 * A chave privada das mensagens fica no servidor cifrada com a SENHA. Antes, a troca só derrubava
 * a sessão: o login seguinte com a senha nova não abria a cópia antiga e o chat pedia para
 * "configurar a criptografia" de novo. Agora a troca re-cifra e re-envia a chave ANTES de a
 * sessão morrer (depois ela responde 401), e só quando a chave deste aparelho está em mãos.
 */
const ordem: string[] = [];
const mocks = vi.hoisted(() => ({
  changePassword: vi.fn(),
  clearSession: vi.fn(),
  reEncryptAndUpload: vi.fn(),
  getLocalPrivateKey: vi.fn(),
  me: vi.fn(),
  submit: vi.fn<(values: { currentPassword: string; newPassword: string }) => void>(),
}));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  authApi: { changePassword: mocks.changePassword, me: mocks.me },
  clearSession: mocks.clearSession,
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  reEncryptAndUpload: mocks.reEncryptAndUpload,
  getLocalPrivateKey: mocks.getLocalPrivateKey,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.me(), isPending: false }),
}));
// A view do DS só é um botão que entrega os valores; o que importa é o que o diálogo faz com eles.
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

describe("troca de senha e as chaves das mensagens", () => {
  beforeEach(() => {
    ordem.length = 0;
    mocks.changePassword.mockReset().mockImplementation(async () => {
      ordem.push("senha");
    });
    mocks.clearSession.mockReset().mockImplementation(() => ordem.push("limpa"));
    mocks.reEncryptAndUpload.mockReset().mockImplementation(async () => {
      ordem.push("chave");
    });
    mocks.getLocalPrivateKey.mockReset().mockResolvedValue("privada-base64");
    mocks.me.mockReset().mockReturnValue({ hasPassword: true });
    vi.stubGlobal("window", { location: { href: "" } });
  });

  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    ({ root, host } = mount());
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  async function changePassword() {
    await act(async () => (await import("./change-password-dialog")).ChangePasswordDialog);
    const { ChangePasswordDialog } = await import("./change-password-dialog");
    await act(async () => {
      root.render(<ChangePasswordDialog open onOpenChange={() => {}} />);
    });
    await act(async () => {
      mocks.submit(values);
    });
    await flush();
  }

  it("re-cifra a chave com a senha nova com a sessão ainda viva", async () => {
    await changePassword();

    expect(ordem).toEqual(["senha", "chave", "limpa"]);
    expect(mocks.reEncryptAndUpload).toHaveBeenCalledWith("nova-1234");
    expect(window.location.href).toBe("/entrar?tab=login");
  });

  it("sem a chave neste aparelho não inventa envelope: só troca a senha", async () => {
    mocks.getLocalPrivateKey.mockResolvedValue(null);

    await changePassword();

    expect(mocks.reEncryptAndUpload).not.toHaveBeenCalled();
    expect(ordem).toEqual(["senha", "limpa"]);
  });

  it("conta criando a primeira senha (sem senha antes) não mexe em chave de aparelho", async () => {
    mocks.me.mockReturnValue({ hasPassword: false });

    await changePassword();

    expect(mocks.reEncryptAndUpload).not.toHaveBeenCalled();
  });

  it("falha ao guardar a chave não impede a troca de senha", async () => {
    mocks.reEncryptAndUpload.mockRejectedValue(new Error("rede"));

    await changePassword();

    expect(ordem).toEqual(["senha", "limpa"]);
  });
});
