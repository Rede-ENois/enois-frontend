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
  beforeEach(() => useExperienciasStore.setState({ best: {}, favorites: [], soundEnabled: true }));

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
});
