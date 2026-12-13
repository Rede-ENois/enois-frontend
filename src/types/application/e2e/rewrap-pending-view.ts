/**
 * O que a troca de senha deixou por reenviar, se ainda houver: `chaves-parciais` (a ativa recifrou,
 * o histórico não) ou `chaves` (nem a ativa). Fica guardado no aparelho até um login com a senha
 * nova confirmar o envio; `null` na leitura significa sem pendência.
 */
export type RewrapPendingView = "chaves" | "chaves-parciais";
