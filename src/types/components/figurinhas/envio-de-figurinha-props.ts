import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";

export type EnvioDeFigurinhaProps = {
  logado: boolean;
  /**
   * Publicou: o seletor mostra a nova na hora, sem esperar o cache expirar. O segundo argumento
   * traz os bytes que subiram, já com o tipo do arquivo: é com eles que a lista a desenha, sem
   * baixar do bucket a imagem que o navegador acabou de enviar.
   */
  aoPublicar?: (figurinha: FigurinhaComunidade, preparo: PreparoDoArquivo) => void;
  /**
   * A figurinha publicada que fica abaixo do formulário, com o código para copiar. A imagem é
   * desenhada pelo seletor, dos bytes que subiram — o formulário não tem o que baixar.
   */
  linhaPublicada?: { codigo: string; nome: string; imagem: string };
  /** Publicou: o formulário já cumpriu o que vinha fazer e fecha por cima da lista. */
  aoFechar?: () => void;
};
