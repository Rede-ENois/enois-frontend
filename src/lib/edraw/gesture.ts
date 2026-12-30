/** Folga do toque, em pixels CSS, para separar um toque (selecionar pixel) de um arrasto (mover câmera). */
export const EDRAW_TAP_SLOP_PX = 8;

export const EDRAW_MIN_ZOOM = 0.05;
/** Zoom alto o bastante para acertar um pixel individual com o dedo no celular. */
export const EDRAW_MAX_ZOOM = 32;

export function clampEdrawZoom(zoom: number): number {
  return Math.max(EDRAW_MIN_ZOOM, Math.min(EDRAW_MAX_ZOOM, zoom));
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
export function pinchEdrawZoom(startZoom: number, startDistance: number, distance: number): number {
  if (startDistance <= 0 || distance <= 0) return startZoom;
  return clampEdrawZoom(startZoom * (distance / startDistance));
}
