import { beforeEach, describe, expect, it, vi } from "vitest";

import { experienciasApi } from "./experiencias";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../api-client", () => ({ api: mocks }));

describe("experienciasApi", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it("busca regras, abre rodada, envia o resultado e consulta o ranking", async () => {
    mocks.get.mockResolvedValue({ games: [] });
    mocks.post.mockResolvedValue({ status: "GRANTED", lostMf: 0, bestScore: 600, rank: 1 });
    await experienciasApi.rules();
    await experienciasApi.startRun("eco");
    await experienciasApi.submitResult({
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
    await experienciasApi.ranking("na_mosca");
    await experienciasApi.profile();
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/regras");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/ranking?game=na_mosca");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/perfil");
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/experiencias/rodada", { game: "eco" });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/experiencias/resultado", {
      game: "eco",
      score: 600,
      durationMs: 30000,
      mistakes: 2,
      runId: "eco-run-0001",
    });
  });

  it("abre rodada e consulta ranking do Desvia", async () => {
    mocks.get.mockResolvedValue({ game: "desvia", entries: [] });
    mocks.post.mockResolvedValue({ runId: "desvia-run-0001" });
    await experienciasApi.ranking("desvia");
    await experienciasApi.startRun("desvia");
    expect(mocks.get).toHaveBeenCalledWith("/experiencias/ranking?game=desvia");
    expect(mocks.post).toHaveBeenCalledWith("/experiencias/rodada", { game: "desvia" });
  });
});
