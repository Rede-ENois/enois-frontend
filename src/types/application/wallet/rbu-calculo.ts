/**
 * A conta por trás do valor diário do RBU (GET /carteira/rbu → `lastro` e GET /admin/carteira/rbu
 * → `calculo`). O valor não é um número escolhido: sai do lastro do cofre dividido pelo horizonte e
 * pela base elegível, ajustado pela cotação da faísca. Os campos são todos opcionais porque o recibo
 * antigo e o manual continuam válidos.
 */
export type RbuCalculo = {
  /** Cofre da plataforma, em milésimos de faísca. */
  cofreMf?: number;
  /** O que ainda está na reserva do RBU (já pago e não distribuído). */
  reservaRbuMf?: number;
  reservaOperacionalMf?: number;
  /** Cofre + reserva − reserva operacional: o que pode ser distribuído no horizonte. */
  lastroDisponivelMf?: number;
  horizonteDias?: number;
  /** Base elegível com que o valor foi dividido. */
  elegiveis?: number;
  cotacaoMicros?: number;
  cotacaoReferenciaMicros?: number;
  /** MAIS_VALIOSA (a faísca subiu), MENOS_VALIOSA ou REFERENCIA. */
  tendenciaCotacao?: string;
  /** O maior valor por pessoa que o lastro mantém no horizonte. */
  tetoPorPessoaMf?: number;
  /** O teto depois do ajuste pela cotação. */
  ajustePorCotacaoMf?: number;
  valorAnteriorMf?: number;
  valorCalculadoMf?: number;
  valorDiarioMf?: number;
  limitadoPeloPiso?: boolean;
  limitadoPeloTeto?: boolean;
  limitadoPelaVariacao?: boolean;
  semLastro?: boolean;
  /** A conta em uma frase (o backend escreve). */
  nota?: string;
};
