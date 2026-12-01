/**
 * O histórico de uma casa do compacto, como o store o guarda: as últimas reações usadas nela, da
 * mais recente para a mais antiga, e o relógio de cada casa tocada.
 *
 * O relógio é só para a ordem (nunca é data): a reação tocada ainda vai ser postada, e a casa que
 * não cai bem para a pessoa tocar de novo volta na frente das que nunca foram tocadas.
 */
export type GradeDoHistorico = {
  ultimas: string[];
  toques?: Record<string, number>;
};
