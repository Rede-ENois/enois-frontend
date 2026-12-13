// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Esqueci minha senha": depois do reset, as chaves das mensagens no servidor continuam fechadas
 * com a senha ANTIGA — a que a pessoa esqueceu. Quem reabre o passado é este aparelho, que guarda
 * a privada em claro: a tela precisa recifrar com a senha nova logo após o reset e, quando não
 * consegue, dizer isso na tela de sucesso em vez de deixar o chat "sumir" sem explicação.
 */
const ordem: string[] = [];
const mocks = vi.hoisted(() => ({
  resetPassword: vi.fn(),
  reencryptAllAndUpload: vi.fn(),
  registrarRecifragemPendente: vi.fn<() => Promise<void>>(),
  par: { privada: null as string | null, publica: null as string | null },
  search: { token: "tok-reset" } as { token?: string },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: () => mocks.search,
  }),
  Link: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  useNavigate: () => () => undefined,
}));
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  authApi: { resetPassword: mocks.resetPassword },
}));
vi.mock("@/lib/seo", () => ({ ogMetas: () => [] }));
vi.mock("@/components/auth-hero", () => ({ AuthHero: () => null }));
vi.mock("@/lib/e2e/key-manager", () => ({
  reencryptAllAndUpload: mocks.reencryptAllAndUpload,
  registrarRecifragemPendente: mocks.registrarRecifragemPendente,
  chaveLocalDaRecifragem: async () => mocks.par.privada,
  chavePublicaLocalDaRecifragem: async () => mocks.par.publica,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

describe("redefinição de senha e as chaves das mensagens", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(async () => {
    sessionStorage.clear();
    const { generateKeypair, exportPrivateKey, exportPublicKey } = await import("@/lib/e2e/crypto");
    const par = await generateKeypair();
    mocks.par = {
      privada: await exportPrivateKey(par.privateKey),
      publica: await exportPublicKey(par.publicKey),
    };
    mocks.registrarRecifragemPendente.mockReset().mockResolvedValue(undefined);
    ordem.length = 0;
    mocks.search = { token: "tok-reset" };
    mocks.resetPassword.mockReset().mockImplementation(async () => {
      ordem.push("reset");
    });
    mocks.reencryptAllAndUpload.mockReset().mockImplementation(async () => {
      ordem.push("chave");
      return 1;
    });
  });

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    sessionStorage.clear();
  });

  async function abrirEEnviar() {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const { Route } = await import("./auth.reset");
    const Reset = (Route as unknown as { options: { component: () => React.ReactNode } }).options
      .component;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Reset />
        </QueryClientProvider>,
      );
    });
    const form = host.querySelector("form");
    if (!form) throw new Error("formulário de reset não montou");
    const campo = form.querySelector<HTMLInputElement>('input[name="password"]');
    if (campo) campo.value = "nova-senha-123";
    await act(async () => {
      form.requestSubmit();
    });
    await flush();
    return host.textContent ?? "";
  }

  it("recifra as chaves com a senha nova logo depois do reset", async () => {
    const texto = await abrirEEnviar();

    expect(ordem).toEqual(["reset", "chave"]);
    expect(mocks.reencryptAllAndUpload).toHaveBeenCalledWith("nova-senha-123");
    // Recifragem inteira: não sobra nada para o login reenviar.
    expect(sessionStorage.getItem("enois:recifragem-envelope")).toBeNull();
    expect(mocks.registrarRecifragemPendente).not.toHaveBeenCalled();
    expect(texto).toContain("Senha redefinida");
    expect(texto).not.toMatch(/senha que você tinha antes/i);
    // Caminho feliz não alerta ninguém: o aviso de recifragem só aparece quando falhou.
    expect(texto).not.toMatch(/chaves não estava disponível/i);
  });

  it("quando a recifragem falha, a senha continua trocada e a tela explica", async () => {
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    const texto = await abrirEEnviar();

    expect(ordem).toEqual(["reset", "chave"]);
    expect(texto).toContain("Senha redefinida");
    expect(texto).toMatch(/chaves não estava disponível|concluir/i);
    // O que a recifragem não levou fica para o login, com a senha nova SÓ no envelope.
    expect(mocks.registrarRecifragemPendente).toHaveBeenCalled();
    const envelope = sessionStorage.getItem("enois:recifragem-envelope");
    expect(envelope).toBeTruthy();
    expect(envelope).not.toContain("nova-senha-123");
  });

  it("redefinição em aparelho sem par não deixa envelope nem inventa pendência", async () => {
    mocks.par = { privada: null, publica: null };
    mocks.reencryptAllAndUpload.mockImplementation(async () => {
      ordem.push("chave");
      throw new Error("rede");
    });

    await abrirEEnviar();

    expect(sessionStorage.getItem("enois:recifragem-envelope")).toBeNull();
    expect(mocks.registrarRecifragemPendente).not.toHaveBeenCalled();
  });
});
