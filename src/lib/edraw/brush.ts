/**
 * Bloco de pixels de um pincel N×N centrado no pixel alvo.
 *
 * O mesmo cálculo vale para o quadrado desenhado no canvas (pré-visualização) e para os pixels
 * enviados ao servidor, então o que a pessoa vê antes de pintar é exatamente o que é pintado.
 */
export function brushBlock(
  target: { x: number; y: number },
  size: number,
  width: number,
  height: number,
): { startX: number; startY: number; size: number; cells: { x: number; y: number }[] } {
  const lado = Math.max(1, Math.min(8, Math.round(size)));
  const startX = target.x - Math.floor((lado - 1) / 2);
  const startY = target.y - Math.floor((lado - 1) / 2);
  const cells: { x: number; y: number }[] = [];
  for (let dy = 0; dy < lado; dy += 1) {
    for (let dx = 0; dx < lado; dx += 1) {
      const x = startX + dx;
      const y = startY + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      cells.push({ x, y });
    }
  }
  return { startX, startY, size: lado, cells };
}
