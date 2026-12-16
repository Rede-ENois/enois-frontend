import { ApiError } from "@/lib/api";

/** A falha foi falta de faísca: o jogo sabendo disso desabilita o item em vez de só mostrar erro. */
export function foiSemSaldo(erro: unknown): boolean {
  return erro instanceof ApiError && erro.code === "INSUFFICIENT_SPARKS";
}
