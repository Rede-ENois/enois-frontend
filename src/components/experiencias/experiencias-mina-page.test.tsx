// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { MinaState } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  state: vi.fn(),
  mine: vi.fn(),
  hitBoss: vi.fn(),
  improve: vi.fn(),
  dig: vi.fn(),
  claim: vi.fn(),
  lojaCatalog: vi.fn(),
  lojaOwned: vi.fn(),
  lojaBuy: vi.fn(),
  wallet: vi.fn(),
}));

vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api/experiencias", () => ({
  experienciasApi: {
    mina: {
      state: mocks.state,
      mine: mocks.mine,
      hitBoss: mocks.hitBoss,
      improve: mocks.improve,
      dig: mocks.dig,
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

const { ExperienciasMinaPage } = await import("./experiencias-mina-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STATE: MinaState = {
  game: "mina",
  version: 1,
  servidorEm: 1_700_000_000_000,
  ultimaSincronizacao: 1_700_000_000_000,
  minerio: 100,
  minerioPorHora: 180,
  cristais: 0,
  profundidade: 4,
  profundidadeMax: 50,
  poderPorClique: 2,
  bonusPercentual: 100,
  producaoLimitadaOffline: false,
  chefeHp: 0,
  chefeMaxHp: 0,
  melhorias: [
    {
      id: "picareta",
      nivel: 2,
      nivelMax: 20,
      proximoCusto: 23,
      usaCristais: false,
      desbloqueada: true,
      requisitoProfundidade: 0,
      producaoPorHora: 0,
    },
    {
      id: "aprendiz",
      nivel: 0,
      nivelMax: 25,
      proximoCusto: 30,
      usaCristais: false,
      desbloqueada: true,
      requisitoProfundidade: 0,
      producaoPorHora: 0,
    },
    {
      id: "duende",
      nivel: 0,
      nivelMax: 15,
      proximoCusto: 300,
      usaCristais: false,
      desbloqueada: false,
      requisitoProfundidade: 5,
      producaoPorHora: 0,
    },
    {
      id: "forja",
      nivel: 0,
      nivelMax: 10,
      proximoCusto: 1,
      usaCristais: true,
      desbloqueada: true,
      requisitoProfundidade: 0,
      producaoPorHora: 0,
    },
  ],
  reliquias: [],
  marcos: [
    {
      id: "profundidade_5",
      profundidade: 5,
      recompensaMf: 2000,
      alcancado: false,
      resgatado: false,
    },
    {
      id: "profundidade_10",
      profundidade: 10,
      recompensaMf: 3000,
      alcancado: false,
      resgatado: false,
    },
    {
      id: "profundidade_20",
      profundidade: 20,
      recompensaMf: 5000,
      alcancado: false,
      resgatado: false,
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
  for (let attempt = 0; attempt < 120; attempt += 1) {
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
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.state.mockResolvedValue(STATE);
  mocks.wallet.mockResolvedValue({ balance: 50000 });
  mocks.lojaCatalog.mockResolvedValue({
    items: [
      {
        id: "mina_picareta_dourada",
        game: "mina",
        priceMf: 20000,
        name: "Picareta Dourada",
      },
      {
        id: "taverna_balcao_carvalho",
        game: "taverna",
        priceMf: 15000,
        name: "Balcao de Carvalho",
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
        <ExperienciasMinaPage />
      </QueryClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("página da Mina Infinita", () => {
  it("agrupa cliques em lote com versão sequencial e melhora a picareta", async () => {
    await waitFor(() => Boolean(document.querySelector('[data-testid="mina-minerar"]')));
    let current: MinaState = STATE;
    const calls: Array<{ expectedVersion: number; cliques: number }> = [];
    mocks.mine.mockImplementation(async (expectedVersion: number, cliques: number) => {
      calls.push({ expectedVersion, cliques });
      current = {
        ...current,
        version: expectedVersion + 1,
        minerio: current.minerio + cliques * current.poderPorClique,
      };
      return current;
    });

    await act(async () => {
      button("mina-minerar").click();
      button("mina-minerar").click();
      button("mina-minerar").click();
    });
    await waitFor(
      () =>
        document.querySelector('[data-testid="mina-minerio"]')?.textContent?.includes("106") ===
        true,
    );
    expect(calls.reduce((total, call) => total + call.cliques, 0)).toBe(3);
    expect(calls.map((call) => call.expectedVersion)).toEqual(calls.map((_, index) => index + 1));
    expect(calls.every((call) => call.cliques <= 25)).toBe(true);

    mocks.improve.mockResolvedValue({
      ...current,
      version: current.version + 1,
      minerio: current.minerio - 23,
      poderPorClique: 3,
      melhorias: current.melhorias.map((item) =>
        item.id === "picareta" ? { ...item, nivel: 3, proximoCusto: 36, producaoPorHora: 0 } : item,
      ),
    });
    await act(async () => button("mina-melhorar-picareta").click());
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="mina-melhoria-picareta"]')
          ?.textContent?.includes("Nível 3/20") === true,
    );
    expect(mocks.improve).toHaveBeenCalledWith(current.version, "picareta");
    expect(document.querySelector('[data-testid="mina-minerio"]')?.textContent).toContain("83");
  });

  it("golpeia chefe em lote e mostra relíquia", async () => {
    let current: MinaState = { ...STATE, chefeHp: 4, chefeMaxHp: 4 };
    mocks.state.mockResolvedValue(current);
    const calls: number[] = [];
    mocks.hitBoss.mockImplementation(async (expectedVersion: number, cliques: number) => {
      calls.push(cliques);
      const hp = Math.max(0, current.chefeHp - cliques * current.poderPorClique);
      current =
        hp === 0
          ? {
              ...current,
              version: expectedVersion + 1,
              chefeHp: 0,
              chefeMaxHp: 0,
              profundidade: 5,
              cristais: 1,
              bonusPercentual: 105,
              reliquias: ["reliquia_5"],
            }
          : { ...current, version: expectedVersion + 1, chefeHp: hp };
      return current;
    });
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "mina"] }));
    await waitFor(() => Boolean(document.querySelector('[data-testid="mina-golpear"]')));
    await act(async () => {
      button("mina-golpear").click();
      button("mina-golpear").click();
    });
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="mina-reliquias"]')
          ?.textContent?.includes("Relíquia do andar 5") === true,
    );
    expect(calls.reduce((total, count) => total + count, 0)).toBe(2);
    expect(document.querySelector('[data-testid="mina-cristais"]')?.textContent).toContain("1");
  });

  it("resgata marco atualizando a carteira e compra cosmético só da Mina", async () => {
    const claimedState: MinaState = {
      ...STATE,
      version: 2,
      profundidade: 5,
      marcos: STATE.marcos.map((marco) =>
        marco.id === "profundidade_5"
          ? { ...marco, alcancado: true, resgatado: true }
          : { ...marco, alcancado: false },
      ),
    };
    const claimable: MinaState = {
      ...claimedState,
      version: 1,
      marcos: claimedState.marcos.map((marco) =>
        marco.id === "profundidade_5" ? { ...marco, resgatado: false } : marco,
      ),
    };
    mocks.state.mockResolvedValue(claimable);
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "mina"] }));
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="mina-resgatar-profundidade_5"]')),
    );
    expect(button("mina-resgatar-profundidade_5").disabled).toBe(false);
    expect(button("mina-resgatar-profundidade_10").disabled).toBe(true);
    mocks.claim.mockResolvedValue({
      amountMf: 2000,
      alreadyGranted: false,
      mina: claimedState,
    });
    mocks.wallet.mockResolvedValue({ balance: 52000 });
    await act(async () => button("mina-resgatar-profundidade_5").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="mina-wallet-label"]')?.textContent === "52 faíscas",
    );
    expect(mocks.claim).toHaveBeenCalledWith(1, "profundidade_5");
    expect(button("mina-resgatar-profundidade_5").textContent).toContain("Resgatado");

    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="experiencias-loja-comprar-mina_picareta_dourada"]'),
      ),
    );
    expect(
      document.querySelector('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toBeNull();
    mocks.lojaBuy.mockResolvedValue({
      item: {
        id: "mina_picareta_dourada",
        game: "mina",
        priceMf: 20000,
        name: "Picareta Dourada",
      },
      alreadyOwned: false,
      balanceMf: 32000,
    });
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '[data-testid="experiencias-loja-comprar-mina_picareta_dourada"]',
        )
        ?.click(),
    );
    await waitFor(
      () =>
        document.querySelector('[data-testid="experiencias-loja-success"]')?.textContent ===
        texts.experiencias.loja.success("Picareta Dourada"),
    );
    expect(mocks.lojaBuy).toHaveBeenCalledWith("mina_picareta_dourada");
  });

  it("traduz orçamento esgotado no resgate", async () => {
    const claimable: MinaState = {
      ...STATE,
      profundidade: 5,
      marcos: STATE.marcos.map((marco) =>
        marco.id === "profundidade_5" ? { ...marco, alcancado: true } : marco,
      ),
    };
    mocks.state.mockResolvedValue(claimable);
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "mina"] }));
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="mina-resgatar-profundidade_5"]')),
    );
    mocks.claim.mockRejectedValueOnce(
      new ApiError(429, "EXPERIENCIA_ORCAMENTO_ESGOTADO", "orçamento esgotado"),
    );
    await act(async () => button("mina-resgatar-profundidade_5").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="mina-action-error"]')?.textContent ===
        texts.experiencias.mina.errors.budget,
    );
    expect(mocks.state.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
