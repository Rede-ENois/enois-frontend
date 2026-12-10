/** A revisão da política em vigor: automática (dinâmica) ou publicada pelo admin. */
export type RbuPolitica = {
  id?: string;
  valorDiarioMf?: number;
  orcamentoMensalMf?: number;
  revisao?: number;
  origem?: string;
  vigenteDesde?: string;
  nota?: string | null;
};
