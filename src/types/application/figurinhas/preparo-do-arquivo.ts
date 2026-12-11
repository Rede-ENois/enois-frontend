/**
 * A imagem escolhida para virar figurinha, como ela chega ao formulário: o recorte ou o arquivo
 * que a pessoa escolheu, medido.
 *
 * A conferência de verdade continua em `sintomaDoArquivo` (e no servidor). Aqui só se ajusta o
 * que dava para ajustar sozinho, para não recusar uma imagem que caberia.
 */
export type PreparoDoArquivo = {
  arquivo: File;
  largura: number;
  altura: number;
  /** PNG/JPG foram reduzidos para caber em 400×400. */
  reduzida: boolean;
  /** O navegador não conseguiu ler as medidas (o servidor ainda decide). */
  ilegivel: boolean;
  /** Continua acima de 512 KB mesmo depois da redução: a tela avisa antes de enviar. */
  grande: boolean;
  /** O tipo que o envio declara ao servidor, lido dos bytes do arquivo. */
  mimeType: string;
};
