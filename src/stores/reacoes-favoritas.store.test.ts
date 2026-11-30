import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAVORITAS_MAX } from "@/lib/reactions/favoritas";

import { hidratarReacoesFavoritas, useReacoesFavoritasStore } from "./reacoes-favoritas.store";

/**
 * O store resolve `window.localStorage` na importação, num ambiente sem DOM: o falso precisa
 * existir antes de o módulo carregar, e as asserções leem o mesmo mapinha.
 */
const falso = vi.hoisted(() => {
  const valores = new Map<string, string>();
  const armazenamento = {
    getItem: (chave: string) => valores.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      valores.set(chave, valor);
    },
    removeItem: (chave: string) => {
      valores.delete(chave);
    },
  };
  // O middleware lê `localStorage` solto quando não há `window`.
  vi.stubGlobal("localStorage", armazenamento);
  vi.stubGlobal("window", { localStorage: armazenamento });
  return { armazenamento };
});

const CHAVE = "enois-reacoes-favoritas";

function semear(valor: unknown): void {
  falso.armazenamento.setItem(CHAVE, JSON.stringify({ state: valor, version: 0 }));
}

/**
 * A fileira vive no navegador e sobrevive a versões antigas: nada do que veio do arquivo pode
 * derrubar o seletor.
 */
describe("store de reações favoritas", () => {
  beforeEach(() => {
    falso.armazenamento.removeItem(CHAVE);
    useReacoesFavoritasStore.setState({ ultimas: [] });
  });

  // `vi.unstubAllGlobals` tiraria o storage que o store já resolveu: o vício do arquivo é do teste.
  afterEach(() => falso.armazenamento.removeItem(CHAVE));

  it("nasce sem nenhuma reação usada", () => {
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual([]);
  });

  it("traz as últimas usadas guardadas na ordem", async () => {
    semear({ ultimas: ["LAUGH", "LIKE"] });
    await hidratarReacoesFavoritas();
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LAUGH", "LIKE"]);
  });

  it("descarta repetida, código estranho e o que passa do limite", async () => {
    semear({
      ultimas: ["LIKE", "LIKE", "curtida", "/x.svg", "LOVE", "LAUGH", "ROFL", "WOW", "SAD"],
    });
    await hidratarReacoesFavoritas();
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual([
      "LIKE",
      "LOVE",
      "LAUGH",
      "ROFL",
      "WOW",
    ]);
    expect(useReacoesFavoritasStore.getState().ultimas).toHaveLength(FAVORITAS_MAX);
  });

  it("lista vazia, sem forma ou no formato antigo de favoritas fica vazia", async () => {
    for (const valor of [
      { ultimas: [] },
      { ultimas: "LIKE" },
      // O formato da escolha à mão não é uso: não é lido.
      { favoritas: ["LAUGH", "LIKE"], escolheu: true },
      null,
    ]) {
      useReacoesFavoritasStore.setState({ ultimas: ["WOW"] });
      semear(valor);
      await hidratarReacoesFavoritas();
      expect(useReacoesFavoritasStore.getState().ultimas).toEqual([]);
    }
  });

  it("usar põe a reação na frente e sobe a que já estava lá", () => {
    useReacoesFavoritasStore.getState().usar("LOVE");
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LOVE"]);
    useReacoesFavoritasStore.getState().usar("LAUGH");
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LAUGH", "LOVE"]);
    useReacoesFavoritasStore.getState().usar("LOVE");
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LOVE", "LAUGH"]);
  });

  it("usar na fileira cheia tira a mais antiga", () => {
    useReacoesFavoritasStore.setState({ ultimas: ["A", "B", "C", "D", "E"] });
    useReacoesFavoritasStore.getState().usar("LIKE");
    expect(useReacoesFavoritasStore.getState().ultimas).toEqual(["LIKE", "A", "B", "C", "D"]);
  });

  it("grava o uso no navegador", () => {
    useReacoesFavoritasStore.getState().usar("LOVE");
    expect(JSON.parse(falso.armazenamento.getItem(CHAVE) ?? "{}")).toMatchObject({
      state: { ultimas: ["LOVE"] },
    });
  });
});
