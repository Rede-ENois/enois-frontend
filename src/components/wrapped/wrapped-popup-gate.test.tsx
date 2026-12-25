// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O popup do Énóis Wrapped no perfil: quem tem sessão e retrospectiva vê o convite uma vez por
 * navegador, em dezembro; sem sessão, sem retrospectiva ou fora de dezembro, não vê nada. O perfil
 * é a única tela do convite e a própria retrospectiva nunca o mostra.
 */

const mocks = vi.hoisted(() => ({
  pathname: "/perfil/mel",
  user: { id: "u-mel" } as { id: string } | null,
  sessao: true,
  resposta: { status: "NOT_READY", retrospectiva: null, dadosInsuficientes: null } as unknown,
}));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate: vi.fn() }),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: mocks.pathname } }),
}));
vi.mock("@/lib/current-user", () => ({
  useCurrentUser: () => ({ data: mocks.user }),
}));
vi.mock("@/lib/require-auth", () => ({
  hasSession: () => mocks.sessao,
}));
const wrappedApiFalsa = vi.hoisted(() => ({ retrospectiva: vi.fn(async () => mocks.resposta) }));
vi.mock("@/lib/api", () => ({ wrappedApi: wrappedApiFalsa }));
vi.mock("@/lib/api/wrapped", () => ({ wrappedApi: wrappedApiFalsa }));

const { WrappedPopupGate } = await import("./wrapped-popup-gate");
const { fecharPopupDoWrapped } = await import("@/lib/wrapped-popup");
const { WRAPPED_ANO } = await import("@/lib/wrapped/wrapped-mapeamento");

function montar() {
  const raiz = createRoot(document.createElement("div"));
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    raiz.render(
      <QueryClientProvider client={cliente}>
        <WrappedPopupGate />
      </QueryClientProvider>,
    );
  });
  return raiz;
}

// O convite só nasce depois da resposta do servidor: deixa a consulta resolver antes de olhar.
async function assentar() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 20));
  });
}

function veOConvite() {
  return document.body.textContent?.includes("Seu Énóis Wrapped está no ar") ?? false;
}

describe("popup do Énóis Wrapped", () => {
  let raiz: Root | null = null;

  beforeEach(() => {
    // A janela (dezembro) tem teste próprio na regra; aqui manda o caminho da montagem até o popup.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T15:00:00-03:00"));
    localStorage.clear();
    mocks.pathname = "/perfil/mel";
    mocks.user = { id: "u-mel" };
    mocks.sessao = true;
    mocks.resposta = { status: "NOT_READY", retrospectiva: null, dadosInsuficientes: null };
  });

  afterEach(() => {
    act(() => raiz?.unmount());
    raiz = null;
    vi.useRealTimers();
  });

  it("convida no perfil de quem tem retrospectiva", async () => {
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(true);
  });

  it("não convida quem não está logado nem quem não tem o que ver", async () => {
    mocks.user = null;
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
    act(() => raiz?.unmount());
    raiz = null;

    mocks.user = { id: "u-mel" };
    mocks.sessao = false;
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
    act(() => raiz?.unmount());
    raiz = null;

    mocks.sessao = true;
    mocks.resposta = { status: "NAO_ELEGIVEL", retrospectiva: null, dadosInsuficientes: true };
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
  });

  it("fica fora de cena na própria retrospectiva e nas telas que não são o perfil", async () => {
    mocks.pathname = "/wrapped";
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
    act(() => raiz?.unmount());
    raiz = null;

    mocks.pathname = "/configuracoes";
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
  });

  it("quem já fechou neste navegador não vê de novo", async () => {
    localStorage.setItem("enois-wrapped-popup", JSON.stringify({ state: { fechados: [] } }));
    raiz = montar();
    await assentar();
    act(() => raiz?.unmount());
    raiz = null;

    // O store foi hidratado no primeiro mount: fecha pelo mesmo caminho do botão "Depois".
    act(() => fecharPopupDoWrapped(WRAPPED_ANO));
    expect(JSON.parse(localStorage.getItem("enois-wrapped-popup") ?? "{}").state.fechados).toEqual([
      WRAPPED_ANO,
    ]);
    localStorage.setItem(
      "enois-wrapped-popup",
      JSON.stringify({ state: { fechados: [2026] }, version: 0 }),
    );
    raiz = montar();
    await assentar();
    expect(veOConvite()).toBe(false);
  });
});
