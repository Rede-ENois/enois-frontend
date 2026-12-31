import { describe, expect, it } from "vitest";

import { brushBlock } from "./brush";

describe("brushBlock", () => {
  it("1×1 pinta só o pixel alvo", () => {
    expect(brushBlock({ x: 10, y: 20 }, 1, 100, 100).cells).toEqual([{ x: 10, y: 20 }]);
  });

  it("2×2, 3×3 e 4×4 pintam a quantidade certa de pixels", () => {
    expect(brushBlock({ x: 10, y: 20 }, 2, 100, 100).cells).toHaveLength(4);
    expect(brushBlock({ x: 10, y: 20 }, 3, 100, 100).cells).toHaveLength(9);
    const bloco4 = brushBlock({ x: 10, y: 20 }, 4, 100, 100);
    expect(bloco4.cells).toHaveLength(16);
    expect(bloco4.cells[0]).toEqual({ x: 9, y: 19 });
    expect(bloco4.cells[15]).toEqual({ x: 12, y: 22 });
  });

  it("descarta pixels fora do canvas nas bordas", () => {
    expect(brushBlock({ x: 0, y: 0 }, 3, 100, 100).cells).toHaveLength(4);
    expect(brushBlock({ x: 99, y: 99 }, 4, 100, 100).cells).toHaveLength(4);
  });
});
