import { describe, expect, it } from "vitest";

import {
  EDRAW_MAX_ZOOM,
  EDRAW_MIN_ZOOM,
  clampEdrawZoom,
  isEdrawTap,
  pinchEdrawZoom,
} from "./gesture";

describe("gestos do Édraw", () => {
  it("toque com tremor de dedo continua sendo toque", () => {
    expect(isEdrawTap(100, 100, 104, 103)).toBe(true);
  });

  it("arrasto além da folga vira movimento de câmera", () => {
    expect(isEdrawTap(100, 100, 109, 100)).toBe(false);
  });

  it("pinça aumenta e diminui o zoom proporcionalmente à distância", () => {
    expect(pinchEdrawZoom(1, 100, 200)).toBe(2);
    expect(pinchEdrawZoom(2, 100, 50)).toBe(1);
  });

  it("pinça respeita os limites de zoom", () => {
    expect(pinchEdrawZoom(1, 100, 100_000)).toBe(EDRAW_MAX_ZOOM);
    expect(pinchEdrawZoom(1, 100, 0.01)).toBe(EDRAW_MIN_ZOOM);
    expect(clampEdrawZoom(999)).toBe(EDRAW_MAX_ZOOM);
  });

  it("distância inválida na pinça não altera o zoom", () => {
    expect(pinchEdrawZoom(2, 0, 100)).toBe(2);
    expect(pinchEdrawZoom(2, 100, 0)).toBe(2);
  });
});
