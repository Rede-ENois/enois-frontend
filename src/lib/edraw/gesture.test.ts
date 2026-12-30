import { describe, expect, it } from "vitest";

import {
  EDRAW_MAX_ZOOM,
  EDRAW_MIN_ZOOM,
  clampEdrawCamera,
  clampEdrawZoom,
  fitEdrawZoom,
  isEdrawTap,
  pinchEdrawZoom,
} from "./gesture";

const WORLD_W = 3840;
const WORLD_H = 2160;
const VIEW_W = 1280;
const VIEW_H = 720;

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

  it("não deixa arrastar o canvas para fora da viewport", () => {
    const camera = clampEdrawCamera(
      { x: -500, y: 5000, zoom: 1 },
      WORLD_W,
      WORLD_H,
      VIEW_W,
      VIEW_H,
    );
    expect(camera.x).toBe(0);
    expect(camera.y).toBe(1440);
    expect(camera.zoom).toBe(1);

    const far = clampEdrawCamera(
      { x: 99_999, y: -99_999, zoom: 1 },
      WORLD_W,
      WORLD_H,
      VIEW_W,
      VIEW_H,
    );
    expect(far.x).toBe(2560);
    expect(far.y).toBe(0);
  });

  it("no zoom de encaixe o canvas inteiro fica visível e travado no lugar", () => {
    const fit = fitEdrawZoom(WORLD_W, WORLD_H, VIEW_W, VIEW_H);
    expect(fit).toBeCloseTo(1 / 3);
    const camera = clampEdrawCamera(
      { x: 800, y: -300, zoom: 0.05 },
      WORLD_W,
      WORLD_H,
      VIEW_W,
      VIEW_H,
    );
    expect(camera.zoom).toBeCloseTo(fit);
    expect(camera.x).toBeCloseTo(0);
    expect(camera.y).toBeCloseTo(0);
  });
});
