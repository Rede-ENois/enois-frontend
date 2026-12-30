import type { EdrawCamera } from "@/types/application/edraw/edraw-camera";

/** Folga do toque, em pixels CSS, para separar um toque (selecionar pixel) de um arrasto (mover câmera). */
export const EDRAW_TAP_SLOP_PX = 8;

export const EDRAW_MIN_ZOOM = 0.05;
/** Zoom alto o bastante para acertar um pixel individual com o dedo no celular. */
export const EDRAW_MAX_ZOOM = 32;

export function clampEdrawZoom(zoom: number, minZoom = EDRAW_MIN_ZOOM): number {
  return Math.max(minZoom, Math.min(EDRAW_MAX_ZOOM, zoom));
}

/** Zoom mínimo para o canvas inteiro caber na viewport (sem faixa vazia em volta). */
export function fitEdrawZoom(
  worldWidth: number,
  worldHeight: number,
  viewWidth: number,
  viewHeight: number,
): number {
  if (worldWidth <= 0 || worldHeight <= 0) return EDRAW_MIN_ZOOM;
  return Math.max(EDRAW_MIN_ZOOM, Math.min(viewWidth / worldWidth, viewHeight / worldHeight));
}

/**
 * Mantém a câmera dentro do canvas: nunca deixa o desenho sair da tela mostrando área vazia.
 * Com zoom no encaixe (mínimo), o canvas fica inteiro visível e não há pan.
 */
export function clampEdrawCamera(
  camera: EdrawCamera,
  worldWidth: number,
  worldHeight: number,
  viewWidth: number,
  viewHeight: number,
): EdrawCamera {
  if (worldWidth <= 0 || worldHeight <= 0) return camera;
  const minZoom = fitEdrawZoom(worldWidth, worldHeight, viewWidth, viewHeight);
  const zoom = clampEdrawZoom(camera.zoom, minZoom);
  const visibleWidth = viewWidth / zoom;
  const visibleHeight = viewHeight / zoom;
  const x =
    visibleWidth >= worldWidth
      ? (worldWidth - visibleWidth) / 2
      : Math.min(Math.max(camera.x, 0), worldWidth - visibleWidth);
  const y =
    visibleHeight >= worldHeight
      ? (worldHeight - visibleHeight) / 2
      : Math.min(Math.max(camera.y, 0), worldHeight - visibleHeight);
  return { x, y, zoom };
}

export function isEdrawTap(
  startClientX: number,
  startClientY: number,
  clientX: number,
  clientY: number,
): boolean {
  return Math.hypot(clientX - startClientX, clientY - startClientY) <= EDRAW_TAP_SLOP_PX;
}

/**
 * Zoom de uma pinça de dois dedos: proporcional à razão entre a distância atual e a inicial.
 * Distância inválida (dedos sobrepostos) mantém o zoom para não pular para um extremo.
 */
export function pinchEdrawZoom(
  startZoom: number,
  startDistance: number,
  distance: number,
  minZoom = EDRAW_MIN_ZOOM,
): number {
  if (startDistance <= 0 || distance <= 0) return startZoom;
  return clampEdrawZoom(startZoom * (distance / startDistance), minZoom);
}
