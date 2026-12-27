import { describe, expect, it } from "vitest";

import { paletteOf } from "./marketplace-preview";

describe("paletteOf", () => {
  it("lê as cores reais do pacote do tema", () => {
    expect(
      paletteOf(
        JSON.stringify({
          palette: {
            background: "#000000",
            surface: "#111111",
            border: "#222222",
            primary: "#7c3aed",
            text: { strong: "#ffffff", subtle: "#aaaaaa" },
          },
        }),
      ),
    ).toEqual({
      bg: "#000000",
      surface: "#111111",
      border: "#222222",
      primary: "#7c3aed",
      strong: "#ffffff",
      subtle: "#aaaaaa",
    });
  });

  it("pacote sem alguma cor cai só no fallback daquela cor", () => {
    const palette = paletteOf(JSON.stringify({ palette: { primary: "#123456" } }));
    expect(palette.primary).toBe("#123456");
    expect(palette.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(palette.strong).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("JSON inválido ou pacote nulo não quebra a vitrine", () => {
    const fallback = paletteOf("{}");
    expect(paletteOf("nao-e-json")).toEqual(fallback);
    expect(paletteOf("null")).toEqual(fallback);
    expect(paletteOf(JSON.stringify({ palette: null }))).toEqual(fallback);
  });
});
