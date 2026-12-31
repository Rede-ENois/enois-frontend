import { beforeEach, describe, expect, it, vi } from "vitest";

import { experienciasApi } from "./experiencias";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../api-client", () => ({ api: mocks }));

describe("experienciasApi", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
  });

  it("envia a pontuação e busca o ranking da experiência", async () => {
    mocks.post.mockResolvedValue({ game: "senha", bestScore: 300 });
    mocks.get.mockResolvedValue({ game: "senha", items: [] });
    await experienciasApi.submitScore("senha", 300);
    await experienciasApi.leaderboard("senha");
    expect(mocks.post).toHaveBeenCalledWith("/experiences/scores", { game: "senha", score: 300 });
    expect(mocks.get).toHaveBeenCalledWith("/experiences/leaderboard?game=senha");
  });
});
