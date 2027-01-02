// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { CronicasState } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  state: vi.fn(),
  start: vi.fn(),
  spendAttribute: vi.fn(),
  startExpedition: vi.fn(),
  action: vi.fn(),
  rest: vi.fn(),
  equip: vi.fn(),
  unequip: vi.fn(),
  buy: vi.fn(),
  craft: vi.fn(),
  claimMission: vi.fn(),
  claimAchievement: vi.fn(),
  claimDaily: vi.fn(),
  lojaCatalog: vi.fn(),
  lojaOwned: vi.fn(),
  lojaBuy: vi.fn(),
  wallet: vi.fn(),
}));

vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api/experiencias", () => ({
  experienciasApi: {
    cronicas: {
      state: mocks.state,
      start: mocks.start,
      spendAttribute: mocks.spendAttribute,
      startExpedition: mocks.startExpedition,
      action: mocks.action,
      rest: mocks.rest,
      equip: mocks.equip,
      unequip: mocks.unequip,
      buy: mocks.buy,
      craft: mocks.craft,
      claimMission: mocks.claimMission,
      claimAchievement: mocks.claimAchievement,
      claimDaily: mocks.claimDaily,
    },
    loja: {
      catalog: mocks.lojaCatalog,
      owned: mocks.lojaOwned,
      buy: mocks.lojaBuy,
    },
  },
}));
vi.mock("@/lib/api/wallet", () => ({ walletApi: { wallet: mocks.wallet } }));

const { ExperienciasCronicasPage } = await import("./experiencias-cronicas-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ZONAS: CronicasState["zonas"] = [
  {
    id: "clareira",
    desbloqueada: true,
    chefeDerrotado: false,
    requisitoChefeId: null,
    chefeId: "guardiao_clareira",
  },
  {
    id: "bosque",
    desbloqueada: false,
    chefeDerrotado: false,
    requisitoChefeId: "guardiao_clareira",
    chefeId: "loba_alfa",
  },
  {
    id: "ruinas",
    desbloqueada: false,
    chefeDerrotado: false,
    requisitoChefeId: "loba_alfa",
    chefeId: "golem_escoria",
  },
  {
    id: "forja",
    desbloqueada: false,
    chefeDerrotado: false,
    requisitoChefeId: "golem_escoria",
    chefeId: "senhor_forja",
  },
];

const NOT_STARTED: CronicasState = {
  game: "cronicas",
  version: 1,
  servidorEm: 1_700_000_000_000,
  classe: null,
  iniciado: false,
  nivel: 1,
  nivelMax: 20,
  xp: 0,
  xpProximo: 40,
  pontosAtributo: 0,
  atributos: { forca: 0, agilidade: 0, intelecto: 0, vitalidade: 0 },
  hp: 0,
  hpMax: 0,
  mp: 0,
  mpMax: 0,
  ataque: 0,
  defesa: 0,
  criticoPercent: 0,
  esquivaPercent: 0,
  ouro: 0,
  equipamento: { arma: null, armadura: null, acessorio: null },
  inventario: [],
  habilidades: [],
  zonas: ZONAS,
  expedicao: null,
  veneno: null,
  missoes: [
    {
      id: "principal_guardiao",
      tipo: "principal",
      progresso: 1,
      alvo: 1,
      concluida: true,
      resgatada: false,
      recompensaOuro: 30,
      recompensaItemId: "pocao_pequena",
      recompensaItemQtd: 1,
    },
  ],
  conquistas: [{ id: "conquista_guardiao", recompensaMf: 2000, alcancada: true, resgatada: false }],
  receitas: [
    {
      id: "receita_cota_malha",
      itemId: "cota_malha",
      ouro: 25,
      materiais: [
        { id: "pele_curtida", qtd: 2 },
        { id: "teia_seda", qtd: 1 },
      ],
      disponivel: false,
    },
  ],
  loja: [{ id: "pocao_pequena", precoOuro: 8 }],
  diaria: {
    dia: "2027-01-10",
    abates: 3,
    alvo: 3,
    concluida: true,
    resgatada: false,
    recompensaMf: 1000,
  },
  log: [],
};

const STARTED: CronicasState = {
  ...NOT_STARTED,
  version: 2,
  classe: "guerreiro",
  iniciado: true,
  nivel: 1,
  pontosAtributo: 1,
  atributos: { forca: 6, agilidade: 3, intelecto: 2, vitalidade: 6 },
  hp: 38,
  hpMax: 38,
  mp: 9,
  mpMax: 9,
  ataque: 10,
  defesa: 3,
  criticoPercent: 11,
  esquivaPercent: 3,
  ouro: 20,
  equipamento: { arma: "arma_graveto", armadura: null, acessorio: null },
  inventario: [{ id: "pocao_pequena", qtd: 2 }],
  habilidades: [{ id: "golpe_firme", custoMp: 3 }],
};

const EXPEDITION: CronicasState = {
  ...STARTED,
  version: 4,
  pontosAtributo: 0,
  atributos: { forca: 7, agilidade: 3, intelecto: 2, vitalidade: 6 },
  ataque: 12,
  ouro: 10,
  expedicao: {
    zona: "clareira",
    passo: 1,
    totalPassos: 4,
    chefe: false,
    apostaOuro: 10,
    inimigo: {
      id: "slime_verde",
      hp: 16,
      hpMax: 16,
      ataque: 5,
      defesa: 0,
      comportamento: "basico",
      intencao: "ataque",
      turno: 0,
      enfurecido: false,
      esquivo: false,
    },
  },
};

const AFTER_ATTACK: CronicasState = {
  ...EXPEDITION,
  version: 5,
  expedicao: {
    ...EXPEDITION.expedicao!,
    inimigo: { ...EXPEDITION.expedicao!.inimigo, hp: 4 },
  },
  log: [
    {
      tipo: "dano",
      alvo: "inimigo",
      valor: 12,
      valorSecundario: 0,
      critico: false,
      esquiva: false,
      ref: "ataque",
    },
    {
      tipo: "dano",
      alvo: "jogador",
      valor: 2,
      valorSecundario: 0,
      critico: false,
      esquiva: false,
      ref: "inimigo",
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

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

let host: HTMLDivElement;
let root: Root;
let client: QueryClient;

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.state.mockResolvedValue(NOT_STARTED);
  mocks.wallet.mockResolvedValue({ balance: 50000 });
  mocks.lojaCatalog.mockResolvedValue({
    items: [
      {
        id: "cronicas_estandarte_enoys",
        game: "cronicas",
        priceMf: 15000,
        name: "Estandarte das Cronicas",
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
        <ExperienciasCronicasPage />
      </QueryClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("página das Crônicas de Énóis", () => {
  it("inicia classe, gasta atributo, aposta ouro e luta em turnos com versão sequencial", async () => {
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="cronicas-iniciar-guerreiro"]')),
    );
    expect(document.querySelector('[data-testid="cronicas-escolha-classe"]')).not.toBeNull();

    mocks.start.mockResolvedValue(STARTED);
    await act(async () => button("cronicas-iniciar-guerreiro").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="cronicas-hero"]')));
    expect(mocks.start).toHaveBeenCalledWith(1, "guerreiro");
    expect(document.querySelector('[data-testid="cronicas-ouro"]')?.textContent).toContain(
      "20 de ouro",
    );

    mocks.spendAttribute.mockResolvedValue({
      ...STARTED,
      version: 3,
      pontosAtributo: 0,
      atributos: { ...STARTED.atributos, forca: 7 },
      ataque: 11,
    });
    await act(async () => button("cronicas-atributo-forca").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="cronicas-ataque"]')?.textContent?.includes("11") ===
        true,
    );
    expect(mocks.spendAttribute).toHaveBeenCalledWith(2, "forca");

    const aposta = document.querySelector<HTMLInputElement>(
      '[data-testid="cronicas-aposta-clareira"]',
    )!;
    await act(async () => typeInto(aposta, "10"));
    await act(async () =>
      document
        .querySelector<HTMLInputElement>('[data-testid="cronicas-confirmar-risco-clareira"]')
        ?.click(),
    );
    mocks.startExpedition.mockResolvedValue(EXPEDITION);
    await act(async () => button("cronicas-iniciar-expedicao-clareira").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="cronicas-combate"]')));
    expect(mocks.startExpedition).toHaveBeenCalledWith(3, "clareira", 10, true);
    expect(document.querySelector('[data-testid="cronicas-inimigo-nome"]')?.textContent).toBe(
      "Slime Verde",
    );

    mocks.action.mockResolvedValue(AFTER_ATTACK);
    await act(async () => button("cronicas-acao-atacar").click());
    await waitFor(
      () => document.querySelector('[data-testid="cronicas-inimigo-hp"]')?.textContent === "4 / 16",
    );
    expect(mocks.action).toHaveBeenCalledWith(4, "atacar");
    expect(document.querySelector('[data-testid="cronicas-log"]')?.textContent).toContain(
      "Você ataca Slime Verde e causa 12 de dano.",
    );
  });

  it("resgata missão, conquista e diária, recarrega a carteira e compra cosmético só das Crônicas", async () => {
    const claimable: CronicasState = {
      ...STARTED,
      missoes: STARTED.missoes.map((missao) => ({ ...missao, concluida: true })),
    };
    mocks.state.mockResolvedValue(claimable);
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "cronicas"] }));
    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="cronicas-resgatar-missao-principal_guardiao"]'),
      ),
    );

    mocks.claimMission.mockResolvedValue({
      alreadyGranted: false,
      ouroGanho: 30,
      itemId: "pocao_pequena",
      itemQtd: 1,
      cronicas: {
        ...claimable,
        version: 3,
        ouro: 50,
        inventario: [{ id: "pocao_pequena", qtd: 3 }],
        missoes: claimable.missoes.map((missao) => ({ ...missao, resgatada: true })),
      },
    });
    await act(async () => button("cronicas-resgatar-missao-principal_guardiao").click());
    await waitFor(
      () =>
        document
          .querySelector('[data-testid="cronicas-ouro"]')
          ?.textContent?.includes("50 de ouro") === true,
    );
    expect(mocks.claimMission).toHaveBeenCalledWith(2, "principal_guardiao");

    mocks.wallet.mockResolvedValue({ balance: 52000 });
    mocks.claimAchievement.mockResolvedValue({
      amountMf: 2000,
      alreadyGranted: false,
      cronicas: {
        ...claimable,
        version: 4,
        ouro: 50,
        conquistas: [
          { id: "conquista_guardiao", recompensaMf: 2000, alcancada: true, resgatada: true },
        ],
        missoes: claimable.missoes.map((missao) => ({ ...missao, resgatada: true })),
      },
    });
    await act(async () => button("cronicas-resgatar-conquista-conquista_guardiao").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="cronicas-wallet-label"]')?.textContent ===
        "52 faíscas",
    );
    expect(mocks.claimAchievement).toHaveBeenCalledWith(3, "conquista_guardiao");

    mocks.wallet.mockResolvedValue({ balance: 53000 });
    mocks.claimDaily.mockResolvedValue({
      amountMf: 1000,
      alreadyGranted: false,
      cronicas: {
        ...claimable,
        version: 5,
        ouro: 50,
        conquistas: [
          { id: "conquista_guardiao", recompensaMf: 2000, alcancada: true, resgatada: true },
        ],
        missoes: claimable.missoes.map((missao) => ({ ...missao, resgatada: true })),
        diaria: { ...claimable.diaria, resgatada: true },
      },
    });
    await act(async () => button("cronicas-diaria-resgatar").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="cronicas-wallet-label"]')?.textContent ===
        "53 faíscas",
    );
    expect(mocks.claimDaily).toHaveBeenCalledWith(4);

    await waitFor(() =>
      Boolean(
        document.querySelector(
          '[data-testid="experiencias-loja-comprar-cronicas_estandarte_enoys"]',
        ),
      ),
    );
    expect(
      document.querySelector('[data-testid="experiencias-loja-item-taverna_balcao_carvalho"]'),
    ).toBeNull();
    mocks.lojaBuy.mockResolvedValue({
      item: {
        id: "cronicas_estandarte_enoys",
        game: "cronicas",
        priceMf: 15000,
        name: "Estandarte das Cronicas",
      },
      alreadyOwned: false,
      balanceMf: 38000,
    });
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          '[data-testid="experiencias-loja-comprar-cronicas_estandarte_enoys"]',
        )
        ?.click(),
    );
    await waitFor(
      () =>
        document.querySelector('[data-testid="experiencias-loja-success"]')?.textContent ===
        texts.experiencias.loja.success("Estandarte das Crônicas"),
    );
    expect(mocks.lojaBuy).toHaveBeenCalledWith("cronicas_estandarte_enoys");
  });

  it("inicia expedição sem aposta e mostra conflito em combate com recarga do estado", async () => {
    const startable: CronicasState = {
      ...STARTED,
      pontosAtributo: 0,
      ouro: 0,
    };
    mocks.state.mockResolvedValue(startable);
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "cronicas"] }));
    await waitFor(() =>
      Boolean(document.querySelector('[data-testid="cronicas-iniciar-expedicao-clareira"]')),
    );
    const inExpedition: CronicasState = {
      ...EXPEDITION,
      ouro: 0,
      expedicao: { ...EXPEDITION.expedicao!, apostaOuro: 0 },
    };
    mocks.startExpedition.mockResolvedValue(inExpedition);
    await act(async () => button("cronicas-iniciar-expedicao-clareira").click());
    await waitFor(() => Boolean(document.querySelector('[data-testid="cronicas-combate"]')));
    expect(mocks.startExpedition).toHaveBeenCalledWith(2, "clareira", 0, false);

    mocks.state.mockResolvedValue(inExpedition);
    const callsBeforeError = mocks.state.mock.calls.length;
    mocks.action.mockRejectedValueOnce(
      new ApiError(409, "EXPERIENCIA_ESTADO_CONFLITO", "estado velho"),
    );
    await act(async () => button("cronicas-acao-defender").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="cronicas-action-error"]')?.textContent ===
        texts.experiencias.cronicas.errors.conflict,
    );
    expect(mocks.action).toHaveBeenCalledWith(4, "defender");
    await waitFor(() => mocks.state.mock.calls.length > callsBeforeError);
    expect(document.querySelector('[data-testid="cronicas-combate"]')).not.toBeNull();
  });

  it("traduz orçamento esgotado no resgate de conquista", async () => {
    mocks.state.mockResolvedValue({ ...STARTED, pontosAtributo: 0 });
    await act(async () => client.invalidateQueries({ queryKey: ["experiencias", "cronicas"] }));
    await waitFor(() =>
      Boolean(
        document.querySelector('[data-testid="cronicas-resgatar-conquista-conquista_guardiao"]'),
      ),
    );
    const callsBefore = mocks.state.mock.calls.length;
    mocks.claimAchievement.mockRejectedValueOnce(
      new ApiError(429, "EXPERIENCIA_ORCAMENTO_ESGOTADO", "orçamento esgotado"),
    );
    await act(async () => button("cronicas-resgatar-conquista-conquista_guardiao").click());
    await waitFor(
      () =>
        document.querySelector('[data-testid="cronicas-action-error"]')?.textContent ===
        texts.experiencias.cronicas.errors.budget,
    );
    await waitFor(() => mocks.state.mock.calls.length > callsBefore);
    expect(mocks.claimAchievement).toHaveBeenCalledWith(2, "conquista_guardiao");
  });
});
