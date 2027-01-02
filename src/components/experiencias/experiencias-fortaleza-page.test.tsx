// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { FortalezaState } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  state: vi.fn(),
  start: vi.fn(),
  startChallenge: vi.fn(),
  startWave: vi.fn(),
  buildTower: vi.fn(),
  upgradeTower: vi.fn(),
  specializeTower: vi.fn(),
  sellTower: vi.fn(),
  abandon: vi.fn(),
  claimAchievement: vi.fn(),
  claimChallenge: vi.fn(),
  ranking: vi.fn(),
  lojaCatalog: vi.fn(),
  lojaOwned: vi.fn(),
  lojaBuy: vi.fn(),
  wallet: vi.fn(),
}));

vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api/experiencias", () => ({
  experienciasApi: {
    fortaleza: {
      state: mocks.state,
      start: mocks.start,
      startChallenge: mocks.startChallenge,
      startWave: mocks.startWave,
      buildTower: mocks.buildTower,
      upgradeTower: mocks.upgradeTower,
      specializeTower: mocks.specializeTower,
      sellTower: mocks.sellTower,
      abandon: mocks.abandon,
      claimAchievement: mocks.claimAchievement,
      claimChallenge: mocks.claimChallenge,
      ranking: mocks.ranking,
    },
    loja: {
      catalog: mocks.lojaCatalog,
      owned: mocks.lojaOwned,
      buy: mocks.lojaBuy,
    },
  },
}));
vi.mock("@/lib/api/wallet", () => ({ walletApi: { wallet: mocks.wallet } }));

const { ExperienciasFortalezaPage } = await import("./experiencias-fortaleza-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MAPA = {
  id: "vau_do_rio" as const,
  ondas: 12,
  vidaBase: 20,
  ouroBase: 120,
  colunas: 9,
  linhas: 9,
  caminho: [
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ],
};

const LOBBY: FortalezaState = {
  game: "fortaleza",
  version: 2,
  servidorEm: 1_700_000_000_000,
  situacao: "ocioso",
  partida: null,
  ultimoResultado: null,
  mapas: [
    MAPA,
    { ...MAPA, id: "serpentina", ondas: 14, vidaBase: 18, ouroBase: 130 },
    { ...MAPA, id: "ultima_muralha", ondas: 15, vidaBase: 16, ouroBase: 140 },
  ],
  desafio: {
    dia: "2027-01-10",
    mapa: "serpentina",
    dificuldade: "normal",
    ondas: 8,
    entradaMf: 1000,
    premioMf: 2000,
    entradaPaga: false,
    venceu: false,
    resgatado: false,
  },
  conquistas: [
    { id: "conquista_onda_10", recompensaMf: 1000, alcancada: true, resgatada: false },
    { id: "conquista_vitoria_vau", recompensaMf: 2000, alcancada: false, resgatada: false },
    {
      id: "conquista_vitoria_serpentina",
      recompensaMf: 2000,
      alcancada: false,
      resgatada: false,
    },
    {
      id: "conquista_vitoria_muralha",
      recompensaMf: 2000,
      alcancada: false,
      resgatada: false,
    },
    { id: "conquista_lenda", recompensaMf: 1000, alcancada: false, resgatada: false },
  ],
  melhorOnda: 0,
};

const ACTIVE: FortalezaState = {
  ...LOBBY,
  version: 3,
  situacao: "ativa",
  partida: {
    mapa: "vau_do_rio",
    dificuldade: "normal",
    modo: "campanha",
    vida: 20,
    vidaMax: 20,
    ouro: 120,
    onda: 0,
    ondasTotais: 12,
    proximaOnda: 1,
    pontuacao: 0,
    torres: [],
    entradaPaga: false,
  },
};

const TORRE = {
  id: 1,
  tipo: "arqueira" as const,
  x: 1,
  y: 2,
  nivel: 1,
  nivelMax: 3,
  especializacao: null,
  custoMelhoria: 45,
  custoEspecializacao: null,
  especializacoesDisponiveis: [],
  dano: 14,
  tipoDano: "fisico" as const,
  cadenciaTicks: 8,
  alcance: 26,
  areaRaio: 0,
  slowPercent: 0,
  bonusDanoPercent: 0,
  bonusCadenciaPercent: 0,
  vendaValor: 30,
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
  mocks.state.mockResolvedValue(LOBBY);
  mocks.wallet.mockResolvedValue({ balance: 50000 });
  mocks.ranking.mockImplementation(async (mapa: string, dificuldade: string) => ({
    mapa,
    dificuldade,
    entries: [],
  }));
  mocks.lojaCatalog.mockResolvedValue({
    items: [
      {
        id: "fortaleza_muralha_rubi",
        game: "fortaleza",
        priceMf: 15000,
        name: "Muralha Rubi",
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
        <ExperienciasFortalezaPage />
      </QueryClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("página da Última Fortaleza", () => {
  it("inicia campanha, constrói e melhora torre, simula onda com relatório e abandona", async () => {
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="fortaleza-iniciar-partida"]')),
    );
    mocks.start.mockResolvedValue(ACTIVE);
    await act(async () => button("fortaleza-iniciar-partida").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-partida"]')));
    expect(mocks.start).toHaveBeenCalledWith(2, "vau_do_rio", "normal");
    expect(document.querySelector('[data-testid="fortaleza-ouro"]')?.textContent).toContain("120");

    await act(async () => button("fortaleza-torre-opcao-arqueira").click());
    const afterBuild: FortalezaState = {
      ...ACTIVE,
      version: 4,
      partida: { ...ACTIVE.partida!, ouro: 70, torres: [TORRE] },
    };
    mocks.buildTower.mockResolvedValue(afterBuild);
    await act(async () => button("fortaleza-celula-1-2").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="fortaleza-ouro"]')?.textContent?.includes("70") ===
        true,
    );
    expect(mocks.buildTower).toHaveBeenCalledWith(3, "arqueira", 1, 2);

    await act(async () => button("fortaleza-celula-1-2").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-torre-detalhe"]')));
    const afterUpgrade: FortalezaState = {
      ...afterBuild,
      version: 5,
      partida: {
        ...afterBuild.partida!,
        ouro: 25,
        torres: [{ ...TORRE, nivel: 2, dano: 19, custoMelhoria: 70, vendaValor: 57 }],
      },
    };
    mocks.upgradeTower.mockResolvedValue(afterUpgrade);
    await act(async () => button("fortaleza-melhorar-1").click());
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="fortaleza-torre-detalhe"]')
          ?.textContent?.includes("Nível 2/3") === true,
    );
    expect(mocks.upgradeTower).toHaveBeenCalledWith(4, 1);

    const afterWave: FortalezaState = {
      ...afterUpgrade,
      version: 6,
      partida: {
        ...afterUpgrade.partida!,
        ouro: 50,
        onda: 1,
        proximaOnda: 2,
        pontuacao: 50,
      },
    };
    mocks.startWave.mockResolvedValue({
      relatorio: {
        onda: 1,
        abates: 5,
        vazamentos: 0,
        ouroGanho: 25,
        pontuacaoGanha: 50,
        danoTotal: 120,
        curas: 0,
        invocacoes: 0,
        vidaRestante: 20,
        ondaConcluida: true,
        vitoria: false,
        derrota: false,
        eventos: [{ tick: 12, tipo: "abate", ref: "batedor", valor: 10 }],
      },
      fortaleza: afterWave,
    });
    await act(async () => button("fortaleza-iniciar-onda").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-relatorio"]')));
    expect(mocks.startWave).toHaveBeenCalledWith(5);
    expect(document.querySelector('[data-testid="fortaleza-relatorio"]')?.textContent).toContain(
      "5 abates",
    );
    expect(
      document.querySelector('[data-testid="fortaleza-relatorio-eventos"]')?.textContent,
    ).toContain("Batedor abatido");
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="fortaleza-onda"]')
          ?.textContent?.includes("Onda 2 de 12") === true,
    );

    mocks.abandon.mockResolvedValue({ ...LOBBY, version: 7 });
    await act(async () => button("fortaleza-abandonar").click());
    await act(async () => button("fortaleza-confirmar-abandono").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-mapas"]')));
    expect(mocks.abandon).toHaveBeenCalledWith(6);
    expect(document.querySelector('[data-testid="fortaleza-relatorio"]')).toBeNull();
  });

  it("inicia desafio pago confirmado, consulta ranking por dificuldade e compra cosmético", async () => {
    mocks.ranking.mockImplementation(async (mapa: string, dificuldade: string) => ({
      mapa,
      dificuldade,
      entries:
        dificuldade === "dificil"
          ? [{ rank: 1, username: "bia", name: "Bia", pontuacao: 900, ondas: 12, vitoria: true }]
          : [],
    }));
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="fortaleza-desafio-iniciar"]')),
    );
    expect(document.querySelector('[data-testid="fortaleza-ranking-vazio"]')).not.toBeNull();
    await act(async () => button("fortaleza-dificuldade-dificil").click());
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="fortaleza-ranking-lista"]')
          ?.textContent?.includes("Bia") === true,
    );
    expect(mocks.ranking).toHaveBeenCalledWith("vau_do_rio", "dificil");

    await act(async () => button("fortaleza-desafio-modo-pago").click());
    expect(button("fortaleza-desafio-iniciar").disabled).toBe(true);
    await act(async () => {
      document
        .querySelector<HTMLInputElement>('[data-testid="fortaleza-desafio-confirmar"]')
        ?.click();
    });
    expect(button("fortaleza-desafio-iniciar").disabled).toBe(false);
    const challengeState: FortalezaState = {
      ...LOBBY,
      version: 3,
      situacao: "ativa",
      desafio: { ...LOBBY.desafio, entradaPaga: true },
      partida: {
        mapa: "serpentina",
        dificuldade: "normal",
        modo: "desafio",
        vida: 20,
        vidaMax: 20,
        ouro: 180,
        onda: 0,
        ondasTotais: 8,
        proximaOnda: 1,
        pontuacao: 0,
        torres: [],
        entradaPaga: true,
      },
    };
    mocks.startChallenge.mockResolvedValue(challengeState);
    await act(async () => button("fortaleza-desafio-iniciar").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-partida"]')));
    expect(mocks.startChallenge).toHaveBeenCalledWith(2, 1, true);
    expect(document.querySelector('[data-testid="fortaleza-entrada-paga"]')).not.toBeNull();

    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="experiencias-loja-comprar-fortaleza_muralha_rubi"]'),
      ),
    );
    expect(
      document.querySelector('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toBeNull();
    mocks.lojaBuy.mockResolvedValue({
      item: {
        id: "fortaleza_muralha_rubi",
        game: "fortaleza",
        priceMf: 15000,
        name: "Muralha Rubi",
      },
      alreadyOwned: false,
      balanceMf: 35000,
    });
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '[data-testid="experiencias-loja-comprar-fortaleza_muralha_rubi"]',
        )
        ?.click(),
    );
    await waitFor(
      () =>
        document.querySelector('[data-testid="experiencias-loja-success"]')?.textContent ===
        texts.experiencias.loja.success("Muralha Rubi"),
    );
    expect(mocks.lojaBuy).toHaveBeenCalledWith("fortaleza_muralha_rubi");
  });

  it("resgata conquista e prêmio do desafio atualizando a carteira", async () => {
    const vencido: FortalezaState = {
      ...LOBBY,
      desafio: { ...LOBBY.desafio, entradaPaga: true, venceu: true },
    };
    mocks.state.mockResolvedValue(vencido);
    mocks.wallet.mockResolvedValue({ balance: 50000 });
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "fortaleza"] }));
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="fortaleza-desafio-resgatar"]')),
    );

    mocks.claimAchievement.mockResolvedValue({
      amountMf: 1000,
      alreadyGranted: false,
      fortaleza: {
        ...vencido,
        version: 3,
        conquistas: vencido.conquistas.map((conquista) =>
          conquista.id === "conquista_onda_10" ? { ...conquista, resgatada: true } : conquista,
        ),
      },
    });
    mocks.wallet.mockResolvedValue({ balance: 51000 });
    await act(async () => button("fortaleza-resgatar-conquista_onda_10").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="fortaleza-wallet-label"]')?.textContent ===
        "51 faíscas",
    );
    expect(mocks.claimAchievement).toHaveBeenCalledWith(2, "conquista_onda_10");

    mocks.claimChallenge.mockResolvedValue({
      amountMf: 2000,
      alreadyGranted: false,
      fortaleza: {
        ...vencido,
        version: 4,
        conquistas: vencido.conquistas.map((conquista) =>
          conquista.id === "conquista_onda_10" ? { ...conquista, resgatada: true } : conquista,
        ),
        desafio: { ...vencido.desafio, resgatado: true },
      },
    });
    mocks.wallet.mockResolvedValue({ balance: 53000 });
    await act(async () => button("fortaleza-desafio-resgatar").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="fortaleza-wallet-label"]')?.textContent ===
        "53 faíscas",
    );
    expect(mocks.claimChallenge).toHaveBeenCalledWith(3);
    expect(document.querySelector('[data-testid="fortaleza-desafio-resgatado"]')).not.toBeNull();
  });

  it("traduz saldo insuficiente no desafio e conflito em onda com recarga do estado", async () => {
    mocks.state.mockResolvedValue(LOBBY);
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="fortaleza-desafio-iniciar"]')),
    );
    const callsBefore = mocks.state.mock.calls.length;
    mocks.startChallenge.mockRejectedValueOnce(
      new ApiError(400, "FORTALEZA_FAISCAS_INSUFICIENTES", "saldo curto"),
    );
    await act(async () => button("fortaleza-desafio-iniciar").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="fortaleza-action-error"]')?.textContent ===
        texts.experiencias.fortaleza.errors.insufficientSparks,
    );
    await waitFor(() => mocks.state.mock.calls.length > callsBefore);

    mocks.state.mockResolvedValue(ACTIVE);
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "fortaleza"] }));
    await waitFor(() => Boolean(document.querySelector('[data-testid="fortaleza-iniciar-onda"]')));
    const waveCallsBefore = mocks.state.mock.calls.length;
    mocks.startWave.mockRejectedValueOnce(
      new ApiError(409, "EXPERIENCIA_ESTADO_CONFLITO", "estado velho"),
    );
    await act(async () => button("fortaleza-iniciar-onda").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="fortaleza-action-error"]')?.textContent ===
        texts.experiencias.fortaleza.errors.conflict,
    );
    await waitFor(() => mocks.state.mock.calls.length > waveCallsBefore);
    expect(mocks.startWave).toHaveBeenCalledWith(3);
  });
});
