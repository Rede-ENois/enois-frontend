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
  beforeEach(() => useExperienciasStore.setState({ best: {} }));

  it("guarda o recorde só quando o novo é maior", () => {
    useExperienciasStore.getState().recordScore("senha", 200);
    useExperienciasStore.getState().recordScore("senha", 100);
    useExperienciasStore.getState().recordScore("mosca", 60);
    expect(useExperienciasStore.getState().best).toEqual({ senha: 200, mosca: 60 });
  });
});
