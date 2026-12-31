import { beforeEach, describe, expect, it, vi } from "vitest";

import { experienciasApi } from "./experiencias";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../api-client", () => ({ api: mocks }));

describe("experienciasApi", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it("busca regras e envia o resultado com jogo, pontuação e duração", async () => {
    mocks.get.mockResolvedValue({ games: [] });
    mocks.post.mockResolvedValue({ status: "GRANTED", lostMf: 0 });
    await experienciasApi.rules();
    await experienciasApi.submitResult({ game: "na_mosca", score: 1200, durationMs: 20000 });
    await experienciasApi.submitResult({
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/regras");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/resultado", {
      game: "na_mosca",
      score: 1200,
      durationMs: 20000,
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/resultado", {
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
  });
});
