/**
 * O mapa do ano: quantos dias a conta apareceu, qual foi o dia mais cheio e quanto teve em cada
 * dia (1º de janeiro em diante; 365 ou 366 posições, conforme o ano).
 */
export type WrappedAnoAtivo = {
  diasAtivos: number;
  maiorDia: number;
  porDia: number[];
};
