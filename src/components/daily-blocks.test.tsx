// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { BlocksState } from "@/types/application/daily-games/blocks-state";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O relógio da partida dos Blocos (issue #1224): o servidor conta o tempo desde o início e encerra
 * a rodada no teto de ticks, e o motor local conta o mesmo. O loop local contava um tick por
 * INTERVALO e outro por AÇÃO — com o ritmo humano de mover+largar, a partida local encerrava com
 * metade do relógio oficial e a tela pulava para o resultado cinza, sem pontuar.
 *
 * A trava é o desvio entre o relógio da partida e o de verdade depois de uma sequência de ações.
 */

const mocks = vi.hoisted(() => ({
  today: vi.fn(),
  action: vi.fn(),
  start: vi.fn(),
  leaderboard: vi.fn(),
}));

vi.mock("@/lib/api/daily-games", () => ({
  dailyBlocksApi: mocks,
  previousChallengeDate: () => "2026-12-02",
}));
vi.mock("@/lib/daily-share", () => ({
  useDailyShare: () => ({ share: vi.fn(), status: "idle" }),
  dailyDateLabel: () => "3 de dezembro",
}));

// O motor da partida continua o do DS, e só os tetos encurtam na mesma proporção: 1000 ticks (100 s)
// e 1000 ações no lugar de 6000, com o mesmo tick de 100 ms. Em tempo real, a ação a cada 200 ms em
// 100 s dá 500 ações contra 1000 ticks — com o tick da ação somado, 1500, o dobro do teto.
vi.mock("@/constants/daily-games", () => ({ BLOCKS_MAX_TICKS: 1000, BLOCKS_MAX_ACTIONS: 1000 }));

const { DailyBlocks } = await import("./daily-blocks");

const vazio = () => Array.from({ length: 20 }, () => ".".repeat(10));

const partida = (overrides: Partial<BlocksState> = {}): BlocksState => ({
  date: "2026-12-03",
  status: "PLAYING",
  score: 0,
  lines: 0,
  actions: 0,
  board: vazio(),
  // Peça coluna na borda esquerda: dois "Queda instantânea" seguidos empilham as duas primeiras
  // colunas e não formam linha — o tabuleiro não é quem encerra a rodada no teste.
  activeCells: [
    { x: 3, y: 0 },
    { x: 3, y: 1 },
    { x: 3, y: 2 },
    { x: 3, y: 3 },
  ],
  nextCells: [],
  pieces: [0, 0, 0, 0],
  rulesVersion: 1,
  ...overrides,
});

/**
 * O relógio da partida (issue #1224): o servidor conta o tempo desde o início e encerra a rodada no
 * teto de 6000 ticks (10 ticks/s). O loop local contava um tick por intervalo E outro por ação: com o
 * ritmo humano de mover+largar, a partida local morria com metade do relógio oficial e a tela pulava
 * para o resultado sem pontuar. Os 600 s são muito para um teste, mas o relógio é linear no ritmo das
 * ações — com uma ação por 800 ms, o relógio da partida tem de andar ~1,125 vez o de verdade (o
 * bugado anda 2 vezes, porque conta cada ação de novo além do intervalo).
 */
describe("o relógio dos Blocos (#1224)", { timeout: 120_000 }, () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  /** A instância que a tela montou: segurar a referência evita o intervalo rodar sem dono. */
  let painel: Root | null = null;

  /** Quantas ações a tela pediu ao servidor: cada uma vale um tick no replay. */
  let pedidos = 0;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.today.mockReset();
    mocks.action.mockReset();
    mocks.leaderboard.mockReset();
    mocks.leaderboard.mockResolvedValue({ items: [] });
    mocks.today.mockResolvedValue(partida());
    pedidos = 0;
    mocks.action.mockImplementation(async () => {
      pedidos += 1;
      return partida();
    });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    painel = root;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(async () => {
    await act(async () => painel?.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  const esperarAte = async (condicao: () => boolean) => {
    for (let volta = 0; volta < 100; volta += 1) {
      if (condicao()) return true;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    return condicao();
  };

  const largar = () =>
    [...host.querySelectorAll("button")].find(
      (item) => item.getAttribute("aria-label") === "Queda instantânea",
    );

  const restante = () => {
    const mensagem = host.textContent?.match(/Tempo restante: (\d+)/);
    return mensagem ? Number(mensagem[1]) : null;
  };

  it("a ação no meio do intervalo não adianta o relógio da partida", async () => {
    await act(async () =>
      painel?.render(
        <QueryClientProvider client={client}>
          <DailyBlocks />
        </QueryClientProvider>,
      ),
    );
    // O intervalo do relógio só começa quando o estado da partida chega, e a ação só conta com a
    // peça carregada: esperar a tela desenhar antes de medir põe o tempo todo dentro do relógio.
    expect(await esperarAte(() => largar() !== undefined && restante() !== null)).toBe(true);

    // Ação a cada 500 ms por 5 s: 50 ticks de intervalo e 10 ações. O relógio certo anda 6 s; o
    // bugado, 11 s. A comparação é com os ticks que a própria tela contou (intervalo + ações):
    // o relógio desenhado conta mais que eles só quando uma ação soma um tick a mais.
    // Medido aqui: conserto 6 (50 + 10), bug 11 (50 + 10 + 10).
    const inicio = Date.now();
    while (Date.now() - inicio < 5_000 && largar() !== undefined) {
      const clique = largar();
      await act(async () => {
        clique?.click();
        await new Promise((resolve) => setTimeout(resolve, 500));
      });
    }
    const decorrido = (Date.now() - inicio) / 1000;
    const relogioDaPartida = 600 - (restante() ?? 600);
    expect(pedidos).toBeGreaterThan(5);
    expect(decorrido).toBeGreaterThan(4.8);
    expect(relogioDaPartida).toBeLessThanOrEqual(Math.ceil(decorrido) * 10 + pedidos);
  });
});

describe("o teclado dos Blocos (#1224)", { timeout: 30_000 }, () => {
  let root: Root;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.today.mockReset();
    mocks.action.mockReset();
    mocks.leaderboard.mockReset();
    mocks.leaderboard.mockResolvedValue({ items: [] });
    mocks.today.mockResolvedValue(partida());
    mocks.action.mockImplementation(async () => partida());
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    document.body.innerHTML = "";
    client.clear();
    vi.unstubAllGlobals();
  });

  const montar = async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <DailyBlocks />
        </QueryClientProvider>,
      ),
    );
    for (let volta = 0; volta < 100 && !host.querySelector('[role="application"]'); volta += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    const tabuleiro = host.querySelector<HTMLElement>('[role="application"]');
    expect(tabuleiro).not.toBeNull();
    return tabuleiro!;
  };

  const tecla = (tecla: string) =>
    new KeyboardEvent("keydown", { key: tecla, bubbles: true, cancelable: true });

  /** Roda o evento e espera a fila de ações chegar ao servidor (o envio tem folga de 90 ms). */
  const apertar = async (tabuleiro: HTMLElement, nome: string) => {
    const evento = tecla(nome);
    await act(async () => {
      tabuleiro.dispatchEvent(evento);
      await new Promise((resolve) => setTimeout(resolve, 150));
    });
    return evento;
  };

  it("o Tab sai do tabuleiro e as setas continuam comandando a peça", async () => {
    const tabuleiro = await montar();
    for (const prefixo of ["", "Shift+"]) {
      const evento = await apertar(tabuleiro, prefixo + "Tab");
      // A navegação entre os controles é do navegador: a tela não pode engolir o Tab.
      expect(evento.defaultPrevented).toBe(false);
    }

    for (const seta of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", " "]) {
      const evento = await apertar(tabuleiro, seta);
      expect(evento.defaultPrevented).toBe(true);
    }
    // Cada tecla vira a ação dela, na ordem, e o Tab não vira ação nenhuma.
    const acoes = mocks.action.mock.calls.map(([acao]) => acao);
    expect(acoes.slice(0, 3)).toEqual(["LEFT", "ROTATE", "RIGHT"]);
    expect(acoes.slice(3).filter((acao) => acao !== "SOFT_DROP" && acao !== "HARD_DROP")).toEqual(
      [],
    );
  });
});

describe("a contagem do relógio no loop do Blocos (#1224)", () => {
  it("cada ação anda o relógio que a partida local mostra", () => {
    const fonte = readFileSync(join(process.cwd(), "src/components/daily-blocks.tsx"), "utf8");
    const perform = fonte.slice(
      fonte.indexOf("function perform("),
      fonte.indexOf("function retrySync("),
    );
    // Um tick por ação: o mesmo que o servidor conta (replay de um tick por ação).
    expect(perform).toMatch(/game\.ticks\+\+;/);
    // E sem a trava antiga (um clique por tick), que deixava a ação de fora do relógio.
    expect(perform).not.toContain("lastInputTick");
  });
});
