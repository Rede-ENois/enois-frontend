/**
 * A decisão do servidor sobre o envio de figurinha: reputação mínima (`GET
 * /figurinhas/envios/pode`). `motivo` diz o que falta para a tela explicar.
 */
export interface EnvioPermitido {
  pode: boolean;
  reputacao: number;
  reputacaoMinima: number;
  motivo: "LOW_REPUTATION" | null;
}
