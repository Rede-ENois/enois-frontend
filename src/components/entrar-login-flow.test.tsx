// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O segundo fator não pode fechar a porta das mensagens.
 *
 * Com 2FA o login devolve `twoFactorRequired` e a sessão só abre no passo do código. Antes, a
 * sincronização das chaves E2E rodava só no caminho sem desafio; então quem entrava com o código
 * num aparelho novo ficava com o chat em "configure a criptografia" e as conversas como "não foi
 * possível decifrar". Este teste dirige o formulário de verdade (o teste de rota esconderia o
 * caminho) e trava os três pontos: a senha vai até o 2FA, o código abre a sessão e a chave é
 * sincronizada com essa mesma senha.
 */
const api = vi.hoisted(() => ({
  login: vi.fn(),
  verifyTwoFactor: vi.fn(),
  resendTwoFactor: vi.fn(),
}));
const syncKeysOnLogin = vi.hoisted(() => vi.fn<(senha: string) => Promise<void>>());
const storeSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {
    code = "";
    status = 0;
  },
  authApi: api,
  clearSession: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ storeSession }));
vi.mock("@/lib/e2e/key-manager", () => ({ syncKeysOnLogin }));
vi.mock("@/lib/use-auth-config", () => ({
  useAuthConfig: () => ({ data: { captchaMode: "OFF", googleLoginEnabled: false } }),
}));
vi.mock("@/lib/onboarding", () => ({ landingPathForStoredUser: () => "/feed" }));
// A tela de entrada desenha views do DS (e o DS desenha os próprios ícones); este teste olha o
// fluxo do formulário, então nada disso precisa renderizar de verdade. O lucide-react inteiro fica
// de fora: o barril é enorme, e no vitest ele arrasta o React do próprio pacote junto.
vi.mock("@rede-enois/design-system/domain", () => ({
  ForgotPasswordDialog: () => null,
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  Button: ({ children }: { children?: React.ReactNode }) => <button>{children}</button>,
  DateTextInput: () => null,
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  Label: ({ children }: { children?: React.ReactNode }) => <label>{children}</label>,
  PasswordInput: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { Route } = await import("@/routes/entrar");
// O componente deixou de ser exportado para o TanStack dividir a rota em chunk próprio;
// o teste continua montando o mesmo componente pela rota.
const Auth = (Route as unknown as { options: { component: React.ComponentType } }).options
  .component;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

let host: ReturnType<typeof makeHost>;

function findByText(needle: string): HTMLElement | null {
  const walker = document.createTreeWalker(host.container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.includes(needle)) return node.parentElement;
  }
  return null;
}

async function fillForm(values: Record<string, string>) {
  const form = host.container.querySelector("form");
  if (!form) throw new Error("formulário não renderizou");
  for (const [name, value] of Object.entries(values)) {
    const input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (!input) throw new Error(`campo ${name} não encontrado`);
    host.setInput(input, value);
  }
  await host.submit(form);
  await flush();
}

function makeHost() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRoot(container);
  const setInput = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    act(() => {
      setter?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  // O formulário controla apenas o código; e-mail e senha são campos não controlados.
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <Auth />
      </QueryClientProvider>,
    );
  });
  return {
    root,
    container,
    setInput,
    submit: async (form: HTMLElement) => {
      await act(async () => {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      });
    },
  };
}

describe("login pelo formulário real", () => {
  beforeEach(() => {
    api.login.mockReset();
    api.verifyTwoFactor.mockReset();
    api.resendTwoFactor.mockReset();
    syncKeysOnLogin.mockReset();
    syncKeysOnLogin.mockResolvedValue(undefined);
    storeSession.mockReset();
    host = makeHost();
  });

  afterEach(() => {
    act(() => host.root.unmount());
    host.container.remove();
  });

  it("com 2FA: o código abre a sessão e a senha do primeiro passo sincroniza as chaves", async () => {
    api.login.mockResolvedValue({
      twoFactorRequired: true,
      challengeId: "ch-1",
      method: "EMAIL",
      expiresAt: "",
    });
    api.verifyTwoFactor.mockResolvedValue({ user: { id: "u1" } });

    await fillForm({ email: "ana@exemplo.com", password: "senha-da-ana" });

    expect(findByText(texts.auth.twoFactor.title)).not.toBeNull();
    expect(syncKeysOnLogin).not.toHaveBeenCalled();

    await fillForm({ code: "123456" });

    expect(api.verifyTwoFactor).toHaveBeenCalledWith("ch-1", "123456");
    expect(storeSession).toHaveBeenCalled();
    expect(syncKeysOnLogin).toHaveBeenCalledWith("senha-da-ana");
  });

  it("sem 2FA: sincroniza as chaves com a senha digitada", async () => {
    api.login.mockResolvedValue({ user: { id: "u1" } });

    await fillForm({ email: "ana@exemplo.com", password: "senha-da-ana" });

    expect(syncKeysOnLogin).toHaveBeenCalledWith("senha-da-ana");
  });
});

describe("a recifragem pendente não é tentada no momento do login", () => {
  beforeEach(() => {
    api.login.mockReset();
    syncKeysOnLogin.mockReset();
    syncKeysOnLogin.mockResolvedValue(undefined);
    storeSession.mockReset();
    host = makeHost();
  });

  afterEach(() => {
    act(() => host.root.unmount());
    host.container.remove();
  });

  it("o login só restaura o par; o reenvio com a sessão nova é de outra tela", async () => {
    api.login.mockResolvedValue({ user: { id: "u1" } });

    await fillForm({ email: "ana@exemplo.com", password: "senha-nova" });

    // Aqui a sessão de antes já morreu (a troca de senha revogou). Se o login tentasse recifrar,
    // o POST sairia com 401 — por isso o único caminho de chaves na entrada é o de sincronizar o
    // par. O reenvio pendente mora em `PendingRewrapRetry`, com o teste dele ao lado.
    expect(syncKeysOnLogin).toHaveBeenCalledWith("senha-nova");
    expect(storeSession).toHaveBeenCalled();
  });
});
