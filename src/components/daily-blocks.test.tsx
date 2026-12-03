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
 * O relógio da partida (issue #1224): o servidor conta o tempo desde o início e encerra a rodada
 * no teto de 6000 ticks (10 ticks/s). O loop local contava um tick por intervalo E outro por ação:
 * com o ritmo humano de mover+largar, a partida local morria com metade do relógio oficial e a tela
 * pulava para o resultado sem pontuar. A partida inteira dura 600 s; a contagem dobrada a encerrava
 * perto de 300 s.
 */
describe("o relógio dos Blocos (#1224)", { timeout: 30_000 }, () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  /** A instância que a tela montou: segurar a referência evita o intervalo rodar sem dono. */
  let painel: Root | null = null;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.today.mockReset();
    mocks.action.mockReset();
    mocks.leaderboard.mockReset();
    mocks.leaderboard.mockResolvedValue({ items: [] });
    mocks.today.mockResolvedValue(partida());
    mocks.action.mockImplementation(async () => partida());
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

  it("a partida local continua viva bem além dos 300 s em que a contagem dobrada a encerrava", async () => {
    await act(async () =>
      painel?.render(
        <QueryClientProvider client={client}>
          <DailyBlocks />
        </QueryClientProvider>,
      ),
    );
    expect(await esperarAte(() => largar() !== undefined)).toBe(true);
    expect(restante()).toBe(600);

    // Cada clique desenha de novo (o jsdom não pinta, o intervalo sozinho não redesenha) e
    // devolve o relógio que a partida local acha que tem. No bug, cada ação durava DOIS ticks
    // locais enquanto o relógio andava um só: este desvio cresce a cada ação.
    const inicio = Date.now();
    let cliques = 0;
    for (let volta = 0; volta < 45; volta += 1) {
      await act(async () => largar()?.click());
      cliques += 1;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    const decorrido = (Date.now() - inicio) / 1000;
    const relogioDaPartida = 600 - (restante() ?? 0);
    expect(cliques).toBeGreaterThan(40);
    // O relógio da partida acompanha o tempo real (tolerância de 2 s para o rumo dos cliques),
    // e não o dobro que a contagem antiga somava.
    expect(Math.abs(relogioDaPartida - Math.round(decorrido))).toBeLessThanOrEqual(2);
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
