import { beforeEach, describe, expect, it, vi } from "vitest";

import { useEdrawPaletteStore } from "./edraw-palette.store";

vi.hoisted(() => {
  const valores = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => valores.get(key) ?? null,
    setItem: (key: string, value: string) => valores.set(key, value),
    removeItem: (key: string) => valores.delete(key),
  });
});

describe("paleta personalizada do Édraw", () => {
  beforeEach(() => useEdrawPaletteStore.setState({ customColors: [] }));

  it("salva cor válida sem duplicar e remove", () => {
    useEdrawPaletteStore.getState().addColor("#12abef");
    useEdrawPaletteStore.getState().addColor("#12ABEF");
    useEdrawPaletteStore.getState().addColor("vermelho");
    expect(useEdrawPaletteStore.getState().customColors).toEqual(["#12ABEF"]);
    useEdrawPaletteStore.getState().removeColor("#12ABEF");
    expect(useEdrawPaletteStore.getState().customColors).toEqual([]);
  });
});
