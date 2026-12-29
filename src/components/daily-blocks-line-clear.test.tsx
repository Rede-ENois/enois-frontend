// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { BlocksState } from "@/types/application/daily-games/blocks-state";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

function stateComLinhaQuaseCompleta(): BlocksState {
  const board = Array.from({ length: 20 }, () => ".".repeat(10));
  board[19] = "###....###";
  return {
    date: "2026-12-03",
    status: "PLAYING",
    score: 200,
    lines: 2,
    actions: 0,
    board,
    activeCells: [
      { x: 3, y: 19 },
      { x: 4, y: 19 },
      { x: 5, y: 19 },
      { x: 6, y: 19 },
    ],
    nextCells: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    pieces: [],
    rulesVersion: 4,
  };
}

describe("Blocos — linha concluída não espera o servidor para atualizar", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.today.mockReset();
    mocks.action.mockReset();
    mocks.leaderboard.mockReset();
    mocks.start.mockReset();
    mocks.today.mockResolvedValue(stateComLinhaQuaseCompleta());
    mocks.leaderboard.mockResolvedValue({ items: [] });
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("encerra a linha localmente e envia a ação assíncrona sem travar em validando", async () => {
    let resolver: ((state: BlocksState) => void) | null = null;
    mocks.action.mockImplementation(
      () =>
        new Promise<BlocksState>((resolve) => {
          resolver = resolve;
        }),
    );

    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <DailyBlocks />
        </QueryClientProvider>,
      );
    });
    for (let i = 0; i < 100 && !host.querySelector('[role="application"]'); i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
    }

    const botao = [...host.querySelectorAll("button")].find(
      (item) => item.getAttribute("aria-label") === "Queda instantânea",
    );
    expect(botao).toBeDefined();

    await act(async () => {
      botao?.click();
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    // O tabuleiro local já refletiu a limpeza da linha e o envio ao servidor já saiu, mesmo
    // com a resposta do servidor ainda pendente.
    expect(mocks.action).toHaveBeenCalledTimes(1);
    expect(mocks.action.mock.calls[0]?.[0]).toBe("HARD_DROP");
    expect(
      [...host.querySelectorAll('[role="application"] span')].filter(
        (cell) => cell.textContent === "◆",
      ),
    ).toHaveLength(0);
    expect(
      [...host.querySelectorAll('[role="application"] span')].filter(
        (cell) => cell.textContent === "■",
      ),
    ).toHaveLength(0);
    expect(resolver).not.toBeNull();

    const finalState: BlocksState = {
      ...stateComLinhaQuaseCompleta(),
      status: "WON",
      score: 300,
      lines: 3,
      board: Array.from({ length: 20 }, () => ".".repeat(10)),
      activeCells: [],
      actions: 1,
    };
    await act(async () => {
      resolver?.(finalState);
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(host.textContent).toContain("Objetivo alcançado");
  });
});
