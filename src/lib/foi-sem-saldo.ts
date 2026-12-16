/** A falha foi falta de faísca: o jogo sabendo disso desabilita o item em vez de só mostrar erro. */
export function foiSemSaldo(erro: unknown): boolean {
  // Forma conhecida em vez de `instanceof ApiError`: com um módulo mockado (ou outra cópia da
  // classe carregada) a comparação de classe falha e o jogo recebe "erro" em vez de "sem saldo".
  return (
    typeof erro === "object" &&
    erro !== null &&
    "code" in erro &&
    (erro as { code?: unknown }).code === "INSUFFICIENT_SPARKS"
  );
}
