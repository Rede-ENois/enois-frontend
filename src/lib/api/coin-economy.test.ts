import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "../api-client";
import { coinEconomyApi } from "./coin-economy";

vi.mock("../api-client", () => ({
  api: {
    get: vi.fn(async (path: string) => ({ path })),
    post: vi.fn(async (path: string) => ({ path })),
  },
}));

afterEach(() => vi.clearAllMocks());

describe("coinEconomyApi: os caminhos que o backend expõe", () => {
  it("a taxa é consultada com o valor em milésimos e a marca de gorjeta", async () => {
    await coinEconomyApi.quoteTransfer(10_000, true);
    expect(api.get).toHaveBeenCalledWith("/carteira/transferencias/taxa?valor=10000&gorjeta=true");
  });

  it("rbu, contribuições e critérios da pessoa", async () => {
    await coinEconomyApi.rbu();
    await coinEconomyApi.rpa();
    await coinEconomyApi.criterios();
    expect(api.get).toHaveBeenCalledWith("/carteira/rbu");
    expect(api.get).toHaveBeenCalledWith("/carteira/rpa");
    expect(api.get).toHaveBeenCalledWith("/carteira/rpa/criterios");
  });

  it("o ciclo do RPA codifica o identificador no caminho", async () => {
    await coinEconomyApi.settleRpaCycle("rpa-2026W49");
    await coinEconomyApi.closeRpaCycle("rpa-2026W49");
    expect(api.post).toHaveBeenCalledWith("/admin/carteira/rpa/ciclos/rpa-2026W49/calcular", {});
    expect(api.post).toHaveBeenCalledWith("/admin/carteira/rpa/ciclos/rpa-2026W49/fechar", {});
  });
});
