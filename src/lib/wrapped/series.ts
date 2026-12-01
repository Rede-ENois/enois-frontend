/**
 * As contas dos gráficos da retrospectiva. Um gráfico nunca divide por zero nem desenha nada
 * acima de 100%: a maior barra é sempre a régua.
 */

/** A série mês a mês da conta; o backend pode mandar menos de 12, e a tela mostra os 12. */
export function mesesDaConta<T extends { total: number }>(porMes: readonly T[], vazio: T): T[] {
  return Array.from({ length: 12 }, (_, i) => porMes[i] ?? vazio);
}

/** O número formatado com ponto de milhar (o app não usa `toLocaleString` nas telas). */
export function numero(valor: number): string {
  return String(Math.trunc(valor)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** A hora do pico, como "20h". */
export function hora(indice: number | null): string | null {
  return indice == null ? null : `${indice}h`;
}
