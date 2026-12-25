// @vitest-environment jsdom
import { act, useState } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Da troca de senha até a recifragem pendente retomada — pelo login de verdade, sem reload.
 *
 * A troca de senha revoga a sessão e deixa as chaves recifradas pela metade. O relogin é uma
 * navegação de documento inteiro, e só a pessoa sabe a senha nova. O que este teste percorre é o
 * que o app percorre: o diálogo guarda a senha, o formulário de login (o de verdade) abre a sessão,
 * e o `PendingRewrapRetry` (o de verdade) reage ao aviso de entrada e reenvia carregando a senha
 * que atravessou a navegação. Só o ambiente fica de fora: o IndexedDB de chaves, os POSTs, a cópia
 * da sessão em disco (`use-auth` lê um estado do próprio teste) e as telas vizinhas.
 */
const api = vi.hoisted(() => ({
  login: vi.fn(),
  verifyTwoFactor: vi.fn(),
  resendTwoFactor: vi.fn(),
  changePassword: vi.fn(),
  me: vi.fn(),
}));
const e2e = vi.hoisted(() => ({
  pendingRewrap: vi.fn<() => Promise<"chaves" | "chaves-parciais" | null>>(),
  retomarRecifragemPendente: vi.fn<(senha: string) => Promise<boolean>>(),
  syncKeysOnLogin: vi.fn<(senha: string) => Promise<void>>(),
  reencryptAllAndUpload: vi.fn<(senha: string) => Promise<number>>(),
  registrarRecifragemPendente: vi.fn<() => Promise<void>>(),
  // O par do aparelho, como o key-manager o vê: a pública sela o envelope, a privada o abre.
  par: { privada: null as string | null, publica: null as string | null },
}));
const submeter = vi.hoisted(() => ({
  atual: null as ((values: { currentPassword: string; newPassword: string }) => void) | null,
}));
const navegacao = vi.hoisted(() => ({ destino: null as string | null }));
const sessao = vi.hoisted(() => ({ aberta: false }));

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    code = "";
    status = 0;
  },
  authApi: api,
  // Sair de verdade: a troca de senha revoga a sessão no servidor.
  clearSession: () => {
    sessao.aberta = false;
  },
}));
// O login só abre a sessão; a cópia dela em disco não participa da retomada.
vi.mock("@/lib/session", () => ({ storeSession: () => (sessao.aberta = true) }));
// A tela de login não desenha casca; a casca lê esta pista. O teste aberto pelo login passa a
// "autenticado" no mesmo documento (a pista local, recalculada no efeito, é o estado da sessão).
const sessaoInicial = vi.hoisted(() => ({ aberta: false }));
vi.mock("@/lib/use-auth", () => ({
  isAuthenticated: () => sessao.aberta,
  // Como o de verdade: a pista da sessão é lida uma vez, na montagem.
  useIsAuthenticated: () => useState(sessaoInicial.aberta)[0],
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  pendingRewrap: e2e.pendingRewrap,
  retomarRecifragemPendente: e2e.retomarRecifragemPendente,
  syncKeysOnLogin: e2e.syncKeysOnLogin,
  reencryptAllAndUpload: e2e.reencryptAllAndUpload,
  registrarRecifragemPendente: e2e.registrarRecifragemPendente,
  chaveLocalDaRecifragem: async () => e2e.par.privada,
  chavePublicaLocalDaRecifragem: async () => e2e.par.publica,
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
vi.mock("@/lib/use-auth-config", () => ({
  useAuthConfig: () => ({ data: { captchaMode: "OFF", googleLoginEnabled: false } }),
}));
vi.mock("@/lib/onboarding", () => ({ landingPathForStoredUser: () => "/feed" }));
vi.mock("@/components/auth-hero", () => ({ AuthHero: () => null }));
vi.mock("@/components/error-banner", () => ({
  ErrorBanner: ({ error }: { error: unknown }) => <p>{String(error)}</p>,
}));
vi.mock("@/components/theme-toggle", () => ({ ThemeToggle: () => null }));
vi.mock("@marsidev/react-turnstile", () => ({ Turnstile: () => null }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  createFileRoute: () => (opts: Record<string, unknown>) => ({
    options: opts,
    useSearch: () => ({ tab: "login" }),
  }),
  useNavigate: () => vi.fn(),
}));
// O desenho não participa: este teste percorre o diálogo (e a senha que ele guarda) e o login de
// verdade. O DS fica de fora — as views, a mensageria que elas leem (zod, catálogo) e o
// lucide-react que elas desenham, que no vitest arrasta o React do próprio pacote. As views do
// formulário viram campos simples; a do diálogo de troca só entrega os valores.
vi.mock("@rede-enois/design-system", () => ({}));
vi.mock("@rede-enois/design-system/ui", () => ({
  Button: ({ children }: { children?: React.ReactNode }) => <button>{children}</button>,
  DateTextInput: () => null,
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  Label: ({ children }: { children?: React.ReactNode }) => <label>{children}</label>,
  PasswordInput: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
vi.mock("@rede-enois/design-system/domain", () => ({
  ForgotPasswordDialog: () => null,
  ChangePasswordDialog: ({
    onSubmit,
  }: {
    onSubmit: (values: { currentPassword: string; newPassword: string }) => void;
  }) => {
    submeter.atual = onSubmit;
    return null;
  },
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CHAVE_NA_ABA = "enois:recifragem-envelope";
const AVISO_ENTRADA = "enois:sessao-iniciada";

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

const { Route } = await import("@/routes/entrar");
// O componente deixou de ser exportado para o TanStack dividir a rota em chunk próprio;
// o teste continua montando o mesmo componente pela rota.
const Auth = (Route as unknown as { options: { component: React.ComponentType } }).options
  .component;
const { ChangePasswordDialog } = await import("./change-password-dialog");
const { PendingRewrapRetry } = await import("./pending-rewrap-retry");

let host: ReturnType<typeof makeHost> | null = null;

function makeHost() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(container);
  return {
    root,
    container,
    async render(node: React.ReactNode) {
      await act(async () => {
        root.render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
      });
      await act(flush);
    },
    async digitar(values: Record<string, string>) {
      const form = container.querySelector("form");
      if (!form) throw new Error("formulário não renderizou");
      for (const [name, value] of Object.entries(values)) {
        const input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
        if (!input) throw new Error(`campo ${name} não encontrado`);
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        )?.set;
        act(() => {
          setter?.call(input, value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
      }
      await act(async () => {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      });
      await act(flush);
    },
    fechar() {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** A navegação de documento inteiro: módulos, componentes e estado de sessão novos, mesma aba. */
async function trocarDeDocumento(node: React.ReactNode) {
  host!.fechar();
  host = makeHost();
  await host.render(node);
}

async function trocarSenha() {
  await host!.render(<ChangePasswordDialog open onOpenChange={() => {}} />);
  if (!submeter.atual) throw new Error("diálogo não renderizou");
  await act(async () => {
    submeter.atual!({ currentPassword: "antiga-123", newPassword: "nova-1234" });
  });
  await act(flush);
}

describe("da troca de senha até a recifragem pendente retomada, pelo login de verdade", () => {
  beforeEach(async () => {
    // O aparelho com chave E2E: sem ela a troca não deixa envelope (e o teste não teria o que
    // atravessar a navegação).
    const { generateKeypair, exportPrivateKey, exportPublicKey } = await import("@/lib/e2e/crypto");
    const par = await generateKeypair();
    e2e.par = {
      privada: await exportPrivateKey(par.privateKey),
      publica: await exportPublicKey(par.publicKey),
    };
    sessao.aberta = true;
    sessaoInicial.aberta = true;
    navegacao.destino = null;
    submeter.atual = null;
    sessionStorage.clear();
    for (const fn of Object.values(api)) fn.mockReset();
    for (const fn of Object.values(e2e))
      if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();

    api.login.mockImplementation(async () => {
      // O login abre a sessão e a casca avisa a entrada — sem recarregar a página.
      sessao.aberta = true;
      window.dispatchEvent(new Event(AVISO_ENTRADA));
      return { user: { id: "u1" } };
    });
    api.changePassword.mockResolvedValue({});
    api.me.mockResolvedValue({ hasPassword: true });
    e2e.pendingRewrap.mockResolvedValue("chaves");
    e2e.retomarRecifragemPendente.mockResolvedValue(true);
    e2e.syncKeysOnLogin.mockResolvedValue(undefined);
    e2e.registrarRecifragemPendente.mockResolvedValue(undefined);
    // A recifragem no diálogo cai: a ativa viajou no primeiro lote, que não foi confirmado.
    e2e.reencryptAllAndUpload.mockRejectedValue(new Error("rede"));

    // O jsdom não navega em `location.href = …`: o destino fica num objeto do teste.
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        get href() {
          return navegacao.destino ?? "";
        },
        set href(destino: string) {
          navegacao.destino = destino;
        },
      },
    });
  });

  afterEach(() => {
    host?.fechar();
    host = null;
    sessionStorage.clear();
  });

  it("a senha nova atravessa a troca e o relogin sem reload, e a retomada a consome", async () => {
    // 1. Sessão de antes aberta; a casca monta o retry com a pendência antiga (sem senha).
    host = makeHost();
    await host.render(<PendingRewrapRetry />);
    expect(e2e.retomarRecifragemPendente).not.toHaveBeenCalled();

    // 2. Troca de senha: a recifragem falha, a senha muda e o app pede a entrada de novo.
    await trocarSenha();
    expect(e2e.reencryptAllAndUpload).toHaveBeenCalledWith("nova-1234");
    expect(api.changePassword).toHaveBeenCalled();
    expect(navegacao.destino).toBe("/entrar?tab=login&aviso=chaves");
    // A senha nova fica só no envelope da aba — nunca em claro — e a marca diz que há reenvio.
    const envelope = sessionStorage.getItem(CHAVE_NA_ABA);
    expect(envelope).toBeTruthy();
    expect(envelope).not.toContain("nova-1234");
    expect(e2e.registrarRecifragemPendente).toHaveBeenCalled();

    // 3. Navegação de documento inteiro para o login; a casca continua montada com o retry.
    await trocarDeDocumento(
      <>
        <Auth />
        <PendingRewrapRetry />
      </>,
    );

    // 4. Login com a senha nova, na mesma tela.
    await host.digitar({ email: "ana@exemplo.com", password: "nova-1234" });

    expect(api.login).toHaveBeenCalled();
    // O login só sincroniza o par...
    expect(e2e.syncKeysOnLogin).toHaveBeenCalledWith("nova-1234");
    // ...e o consumidor de verdade reenviou com exatamente a senha digitada — não uma cópia
    // inventada pelo teste.
    expect(e2e.retomarRecifragemPendente).toHaveBeenCalledWith("nova-1234");
    // Concluída: a senha sai da aba.
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
  });

  it("troca com a recifragem inteira não deixa envelope na aba para depois", async () => {
    e2e.reencryptAllAndUpload.mockResolvedValue(2);

    host = makeHost();
    await trocarSenha();

    expect(navegacao.destino).toBe("/entrar?tab=login");
    expect(sessionStorage.getItem(CHAVE_NA_ABA)).toBeNull();
    expect(e2e.registrarRecifragemPendente).not.toHaveBeenCalled();
  });
});
