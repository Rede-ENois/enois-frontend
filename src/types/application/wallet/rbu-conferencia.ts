/** Uma conferência do mês: os créditos e os lançamentos do ledger batem? */
export type RbuConferencia = {
  mes: string;
  coerente: boolean;
  creditos: number;
  lancamentos: number;
  creditosMf: number;
  ledgerMf: number;
  conferidoEm: string | null;
  mensagem: string;
};
