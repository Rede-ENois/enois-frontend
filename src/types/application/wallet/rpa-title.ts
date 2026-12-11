/**
 * Um título do RPA da própria pessoa (GET /carteira/rpa): pago ou recusado, sempre com o motivo.
 * `status` é `PAID` (recebido) ou `REJECTED` (recusado, com a justificativa da recusa).
 */
export type RpaTitle = {
  ciclo: string;
  dominio: string;
  origem: string;
  valorMf: number;
  valorFaiscas: number;
  status: string;
  justificativa: string | null;
  sinais: string | null;
  ref: string;
  decididoEm: string | null;
};
