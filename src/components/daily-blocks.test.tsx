// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { BlocksState } from "@/types/application/daily-games/blocks-state";
import { blocksFromServerState, stepBlocksGame } from "@rede-enois/design-system/domain";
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
 * O relógio da partida (#1224): a rodada antiga somava, em cima do intervalo, um tick para cada ação
 * — com mover+largar, o relógio andava o dobro, a partida local encerrava com metade do tempo e a tela
 * pulava para o resultado cinza sem pontuar. O trecho de 5 s é curto para o teto de 600 s, mas o desvio
 * é linear no ritmo: uma ação a cada 500 ms anda o relógio na razão que o bug dobrava.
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

    // Ação a cada 500 ms por 5 s. O relógio lê ceil((6000 - ticks) / 10) em ticks de 100 ms, e só o
    // intervalo anda os ticks (#1357: o replay do servidor não conta mais um tick por ação), então
    // o relógio fica igual ao tempo de parede.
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
    // O teto fica acima do tempo de parede (as ações não somam tick) e abaixo do dobro da contagem
    // por ação, que deixava o relógio adiantado do servidor (#1224/#1357).
    expect(relogioDaPartida).toBeLessThanOrEqual(decorrido * 1.3);

    // A mesma razão do bug, sem a tela: o conserto na frente (50 ticks de relógio + 10 de ação) e a
    // contagem dobrada atrás (50 + 10 + 10). É o defeito que a sonda acima pega no componente.
    const relogio = (dobrado: boolean) => {
      const game = blocksFromServerState(partida());
      for (let i = 0; i < 50; i += 1) game.ticks += 1;
      for (let i = 0; i < 10; i += 1) {
        game.ticks += 1;
        if (dobrado) game.ticks += 1;
        stepBlocksGame(game, "HARD_DROP");
      }
      return game.ticks;
    };
    expect(relogio(false)).toBe(60);
    expect(relogio(true)).toBe(70);
    // O teto de 1,3× separa os dois: 6 s <= 6,5 s < 7 s.
    const segundos = (ticks: number) => (ticks / 10 <= decorrido * 1.3 ? "passa" : "falha");
    expect([segundos(relogio(false)), segundos(relogio(true))]).toEqual(["passa", "falha"]);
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

describe("a contagem do relógio no loop do Blocos (#1224, #1357)", () => {
  it("cada ação anda o relógio uma vez, como o replay por ações do servidor", () => {
    const fonte = readFileSync(join(process.cwd(), "src/components/daily-blocks.tsx"), "utf8");
    // Recusa fora da lista conhecida (#1357): o servidor não tem a jogada, então a tela encerra a
    // partida local (`endLocal`) em vez de seguir aceitando teclas num tabuleiro que ele recusou.
    const recusa = fonte.slice(
      fonte.indexOf("const retryable = status === 0 || status >= 500;"),
      fonte.indexOf("pumpRef.current = pump;"),
    );
    expect(recusa).toContain("setSyncError(");
    expect(recusa).toContain("endLocal();");
    expect(recusa).not.toContain("void resync();");

    const perform = fonte.slice(
      fonte.indexOf("function perform("),
      fonte.indexOf("function retrySync("),
    );
    // O replay do servidor segue a sequência de ações (#1357), não o relógio de chegada: o único
    // tick por ação é o do intervalo, e a ação não pode andar o relógio de novo.
    expect(perform).toMatch(/stepBlocksGame\(game, action\);/);
    expect(perform).not.toContain("game.ticks++");
    expect(perform).not.toContain("lastInputTick");
  });
});
