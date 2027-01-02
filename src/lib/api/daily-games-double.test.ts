import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const post = vi.fn();

vi.mock("@/lib/api-client", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("@/lib/api-client")>();
  return {
    ...original,
    api: {
      ...original.api,
      get: (path: string): unknown => get(path),
      post: (path: string, body?: unknown): unknown => post(path, body),
    },
  };
});

const { dailyWordsApi } = await import("./daily-games");

describe("dailyWordsApi — ranking do Palavras", () => {
  afterEach(() => {
    get.mockReset();
  });

  it("consulta o ranking de hoje sem data", async () => {
    await dailyWordsApi.leaderboard();

    expect(get).toHaveBeenCalledWith("/daily-games/words/leaderboard");
  });

  it("consulta o ranking do dia exibido, inclusive o de ontem", async () => {
    await dailyWordsApi.leaderboard("2026-12-29");

    expect(get).toHaveBeenCalledWith("/daily-games/words/leaderboard?date=2026-12-29");
  });
});

describe("dailyWordsApi — Dobrar aposta (Duetto)", () => {
  afterEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("consulta o estado do duetto do dia", async () => {
    await dailyWordsApi.doubleToday("2026-12-29");

    expect(get).toHaveBeenCalledWith("/daily-games/words/double/today?date=2026-12-29");
  });

  it("inicia o desafio duplo", async () => {
    await dailyWordsApi.startDouble();

    expect(post).toHaveBeenCalledWith("/daily-games/words/double/today/start", undefined);
  });

  it("envia o mesmo palpite para os dois quadros", async () => {
    await dailyWordsApi.guessDouble("AMIGO", "double_req_1", "2026-12-29");

    expect(post).toHaveBeenCalledWith("/daily-games/words/double/today/guesses?date=2026-12-29", {
      guess: "AMIGO",
      requestId: "double_req_1",
    });
  });
});

describe("dailyWordsApi — Ache Fácil", () => {
  afterEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("consulta o estado do Ache Fácil do dia", async () => {
    await dailyWordsApi.acheFacilToday("2026-12-29");

    expect(get).toHaveBeenCalledWith("/daily-games/words/ache-facil/today?date=2026-12-29");
  });

  it("inicia o Ache Fácil", async () => {
    await dailyWordsApi.startAcheFacil("2026-12-29");

    expect(post).toHaveBeenCalledWith(
      "/daily-games/words/ache-facil/today/start?date=2026-12-29",
      undefined,
    );
  });

  it("envia o palpite de sete letras para os quatro quadros", async () => {
    await dailyWordsApi.guessAcheFacil("ESTAMOS", "ache_req_1", "2026-12-29");

    expect(post).toHaveBeenCalledWith(
      "/daily-games/words/ache-facil/today/guesses?date=2026-12-29",
      { guess: "ESTAMOS", requestId: "ache_req_1" },
    );
  });
});
