import { beforeEach, describe, expect, it, vi } from "vitest";

import { useExperienciasStore } from "./experiencias.store";

vi.hoisted(() => {
  const valores = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => valores.get(key) ?? null,
    setItem: (key: string, value: string) => valores.set(key, value),
    removeItem: (key: string) => valores.delete(key),
  });
});

describe("store das experiências", () => {
  beforeEach(() =>
    useExperienciasStore.setState({ best: {}, favorites: [], history: [], soundEnabled: true }),
  );

  it("guarda o recorde só quando o novo é maior", () => {
    useExperienciasStore.getState().recordScore("na_mosca", 900);
    useExperienciasStore.getState().recordScore("na_mosca", 400);
    useExperienciasStore.getState().recordScore("eco", 300);
    useExperienciasStore.getState().recordScore("eco", 500);
    useExperienciasStore.getState().recordScore("anzol", 250);
    useExperienciasStore.getState().recordScore("anzol", 120);
    useExperienciasStore.getState().recordScore("desvia", 310);
    useExperienciasStore.getState().recordScore("desvia", 180);
    useExperienciasStore.getState().recordScore("pares", 520);
    useExperienciasStore.getState().recordScore("pares", 900);
    useExperienciasStore.getState().recordScore("gatos", 730);
    expect(useExperienciasStore.getState().best.na_mosca).toBe(900);
    expect(useExperienciasStore.getState().best.eco).toBe(500);
    expect(useExperienciasStore.getState().best.anzol).toBe(250);
    expect(useExperienciasStore.getState().best.desvia).toBe(310);
    expect(useExperienciasStore.getState().best.pares).toBe(900);
    expect(useExperienciasStore.getState().best.gatos).toBe(730);
  });

  it("guarda a preferência de som", () => {
    useExperienciasStore.getState().setSoundEnabled(false);
    expect(useExperienciasStore.getState().soundEnabled).toBe(false);
  });

  it("alterna favoritos sem duplicar e persiste no aparelho", () => {
    expect(useExperienciasStore.getState().favorites).toEqual([]);
    useExperienciasStore.getState().toggleFavorite("eco");
    useExperienciasStore.getState().toggleFavorite("traco");
    expect(useExperienciasStore.getState().favorites).toEqual(["eco", "traco"]);
    useExperienciasStore.getState().toggleFavorite("eco");
    expect(useExperienciasStore.getState().favorites).toEqual(["traco"]);
    const persisted = localStorage.getItem("enois-experiencias-v2") ?? "";
    expect(persisted).toContain('"favorites":["traco"]');
    useExperienciasStore.getState().toggleFavorite("traco");
    expect(useExperienciasStore.getState().favorites).toEqual([]);
  });

  it("guarda histórico recente de partidas com teto de 20 e persiste", () => {
    useExperienciasStore.getState().recordPlay("eco", 200, 1_000);
    useExperienciasStore.getState().recordPlay("traco", 500, 2_000);
    expect(useExperienciasStore.getState().history).toEqual([
      { id: "traco:2000", game: "traco", score: 500, playedAt: 2_000 },
      { id: "eco:1000", game: "eco", score: 200, playedAt: 1_000 },
    ]);
    for (let index = 0; index < 25; index += 1) {
      useExperienciasStore.getState().recordPlay("pares", index, 3_000 + index);
    }
    const history = useExperienciasStore.getState().history;
    expect(history).toHaveLength(20);
    expect(history[0]).toMatchObject({ game: "pares", score: 24, playedAt: 3_024 });
    expect(history[19]).toMatchObject({ game: "pares", score: 5, playedAt: 3_005 });
    expect(localStorage.getItem("enois-experiencias-v2") ?? "").toContain('"game":"pares"');
  });
});
