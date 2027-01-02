// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { TavernaState } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  state: vi.fn(),
  improve: vi.fn(),
  hire: vi.fn(),
  claim: vi.fn(),
  wallet: vi.fn(),
  lojaCatalog: vi.fn(),
  lojaOwned: vi.fn(),
  lojaBuy: vi.fn(),
}));

vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api/experiencias", () => ({
  experienciasApi: {
    taverna: {
      state: mocks.state,
      improve: mocks.improve,
      hire: mocks.hire,
      claim: mocks.claim,
    },
    loja: {
      catalog: mocks.lojaCatalog,
      owned: mocks.lojaOwned,
      buy: mocks.lojaBuy,
    },
  },
}));
vi.mock("@/lib/api/wallet", () => ({ walletApi: { wallet: mocks.wallet } }));

const { ExperienciasTavernaPage } = await import("./experiencias-taverna-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STATE: TavernaState = {
  game: "taverna",
  version: 1,
  servidorEm: 1_700_000_000_000,
  ultimaSincronizacao: 1_700_000_000_000,
  moedas: 500,
  moedasPorHora: 236,
  reputacao: 12,
  reputacaoPorHora: 12,
  producaoLimitadaOffline: false,
  melhorias: [
    { id: "mesas", nivel: 2, nivelMax: 25, proximoCusto: 24, producaoPorHora: 120 },
    { id: "cozinha", nivel: 2, nivelMax: 20, proximoCusto: 116, producaoPorHora: 90 },
    { id: "adega", nivel: 20, nivelMax: 20, proximoCusto: null, producaoPorHora: 600 },
  ],
  funcionarios: [
    {
      id: "criado",
      contratado: false,
      custo: 120,
      requisitoMelhoria: null,
      requisitoNivel: null,
      bonusProducaoPercentual: 15,
      bonusReputacaoPorHora: 0,
    },
    {
      id: "cozinheira",
      contratado: false,
      custo: 260,
      requisitoMelhoria: "cozinha",
      requisitoNivel: 2,
      bonusProducaoPercentual: 25,
      bonusReputacaoPorHora: 0,
    },
    {
      id: "bardo",
      contratado: false,
      custo: 600,
      requisitoMelhoria: "mesas",
      requisitoNivel: 3,
      bonusProducaoPercentual: 10,
      bonusReputacaoPorHora: 2,
    },
  ],
  receitas: [
    { id: "sopa_raizes", desbloqueada: true, requisitoCozinha: 1, bonusProducaoPercentual: 5 },
    {
      id: "ensopado_viajante",
      desbloqueada: false,
      requisitoCozinha: 3,
      bonusProducaoPercentual: 5,
    },
    { id: "assado_casa", desbloqueada: false, requisitoCozinha: 5, bonusProducaoPercentual: 5 },
  ],
  dia: "2027-01-02",
  objetivos: [
    {
      id: "melhorias",
      progresso: 1,
      alvo: 2,
      recompensaMf: 2000,
      concluido: false,
      resgatado: false,
    },
    {
      id: "moedas",
      progresso: 300,
      alvo: 300,
      recompensaMf: 2000,
      concluido: true,
      resgatado: false,
    },
    {
      id: "reputacao",
      progresso: 4,
      alvo: 4,
      recompensaMf: 1000,
      concluido: true,
      resgatado: true,
    },
  ],
};

const flush = () =>
  act(async () => {
    for (let index = 0; index < 8; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });

async function waitFor(check: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (check()) return;
    await flush();
  }
  throw new Error(`condição não atendida: ${document.body.textContent ?? ""}`);
}

function button(testId: string): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  if (!found) throw new Error(`botão ${testId} não encontrado`);
  return found;
}

let host: HTMLDivElement;
let root: Root;
let client: QueryClient;

beforeEach(() => {
  mocks.state.mockReset();
  mocks.improve.mockReset();
  mocks.hire.mockReset();
  mocks.claim.mockReset();
  mocks.wallet.mockReset();
  mocks.lojaCatalog.mockReset();
  mocks.lojaOwned.mockReset();
  mocks.lojaBuy.mockReset();
  mocks.state.mockResolvedValue(STATE);
  mocks.wallet.mockResolvedValue({ balance: 12345 });
  mocks.lojaCatalog.mockResolvedValue({
    items: [
      {
        id: "taverna_balcao_carvalho",
        game: "taverna",
        priceMf: 15000,
        name: "Balcao de Carvalho",
      },
      {
        id: "mina_picareta_dourada",
        game: "mina",
        priceMf: 20000,
        name: "Picareta Dourada",
      },
    ],
  });
  mocks.lojaOwned.mockResolvedValue({ owned: [] });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <ExperienciasTavernaPage />
      </QueryClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("página da Taverna Idle", () => {
  it("carrega o estado, saldo e melhora a mesa com a versão atual", async () => {
    await waitFor(() => Boolean(document.querySelector('[data-testid="taverna-melhorar-mesas"]')));
    expect(host.textContent).toContain("Taverna Idle");
    expect(host.textContent).toContain("12 faíscas 345 fagulhas");
    mocks.improve.mockResolvedValue({
      ...STATE,
      version: 2,
      moedas: 476,
      melhorias: STATE.melhorias.map((item) =>
        item.id === "mesas" ? { ...item, nivel: 3, proximoCusto: 38 } : item,
      ),
    });

    await act(async () => button("taverna-melhorar-mesas").click());
    await waitFor(() => host.textContent?.includes("Nível 3/25") === true);
    expect(mocks.improve).toHaveBeenCalledWith(1, "mesas");
    expect(host.querySelector('[data-testid="taverna-moedas"]')?.textContent).toContain("476");
  });

  it("resgata objetivo e atualiza a carteira", async () => {
    await waitFor(() => Boolean(document.querySelector('[data-testid="taverna-resgatar-moedas"]')));
    const claimed = {
      ...STATE,
      version: 2,
      objetivos: STATE.objetivos.map((item) =>
        item.id === "moedas" ? { ...item, resgatado: true } : item,
      ),
    };
    mocks.claim.mockResolvedValueOnce({
      amountMf: 2000,
      alreadyGranted: false,
      taverna: claimed,
    });
    mocks.wallet.mockResolvedValue({ balance: 14345 });

    await act(async () => button("taverna-resgatar-moedas").click());
    await waitFor(() => host.textContent?.includes("14 faíscas 345 fagulhas") === true);
    expect(mocks.claim).toHaveBeenCalledWith(1, "moedas");
    expect(button("taverna-resgatar-moedas").textContent).toContain("Resgatado");
  });

  it("mostra a loja da Taverna, compra cosmético e esconde itens de jogos futuros", async () => {
    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]'),
      ),
    );
    const item = document.querySelector(
      '[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]',
    );
    expect(item?.textContent).toContain("Balcão de Carvalho");
    expect(item?.textContent).toContain("15 faíscas");
    expect(
      document.querySelector('[data-testid="experiencias-loja-item-mina_picareta_dourada"]'),
    ).toBeNull();
    mocks.lojaBuy.mockResolvedValue({
      item: {
        id: "taverna_balcao_carvalho",
        game: "taverna",
        priceMf: 15000,
        name: "Balcao de Carvalho",
      },
      alreadyOwned: false,
      balanceMf: 0,
    });

    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]',
        )
        ?.click(),
    );
    await waitFor(
      () =>
        document.querySelector('[data-testid="experiencias-loja-success"]')?.textContent ===
        texts.experiencias.loja.success("Balcão de Carvalho"),
    );
    expect(mocks.lojaBuy).toHaveBeenCalledWith("taverna_balcao_carvalho");
    expect(
      document.querySelector<HTMLButtonElement>(
        '[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]',
      )?.textContent,
    ).toContain("Adquirido");
  });

  it("traduz saldo insuficiente na compra da loja", async () => {
    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]'),
      ),
    );
    mocks.lojaBuy.mockRejectedValueOnce(
      new ApiError(400, "INSUFFICIENT_SPARKS", "Faiscas insuficientes."),
    );
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '[data-testid="experiencias-loja-comprar-taverna_balcao_carvalho"]',
        )
        ?.click(),
    );
    await waitFor(
      () =>
        document.querySelector('[data-testid="experiencias-loja-error"]')?.textContent ===
        texts.experiencias.loja.errors.insufficient,
    );
  });

  it("traduz o orçamento esgotado e recarrega o estado", async () => {
    await waitFor(() => Boolean(document.querySelector('[data-testid="taverna-resgatar-moedas"]')));
    mocks.claim.mockRejectedValueOnce(
      new ApiError(429, "EXPERIENCIA_ORCAMENTO_ESGOTADO", "orçamento esgotado"),
    );

    await act(async () => button("taverna-resgatar-moedas").click());
    await waitFor(
      () =>
        host.querySelector('[data-testid="taverna-action-error"]')?.textContent ===
        texts.experiencias.taverna.errors.budget,
    );
    expect(mocks.state.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
