import { FIGURINHA_MAX_LADO } from "./api";

/**
 * A imagem que passa de 400×400 não é recusada: encolhe até caber, sem aviso. Uma foto do celular
 * vira figurinha; a pessoa não tem o que corrigir.
 *
 * A proporção é mantida — a figurinha é o desenho inteiro, não uma parte dele. O recorte da tela
 * (o mesmo do perfil) é quem deixa escolher o pedaço.
 *
 * PNG e imagem com transparência continuam PNG (a figurinha é desenhada sobre o texto); o resto
 * sai em JPEG sobre fundo branco.
 */
export async function abaixoDoLimite(arquivo: File): Promise<File> {
  if (arquivo.type === "image/svg+xml") return arquivo;
  const imagem = await carregarImagem(arquivo);
  if (!imagem) return arquivo;
  const { naturalWidth: largura, naturalHeight: altura } = imagem;
  const maior = Math.max(largura, altura);
  if (maior <= FIGURINHA_MAX_LADO) return arquivo;
  const escala = FIGURINHA_MAX_LADO / maior;
  const blob = await reduzir(imagem, Math.round(largura * escala), Math.round(altura * escala));
  if (!blob) return arquivo;
  const extensao = blob.type === "image/png" ? "png" : "jpg";
  return new File([blob], `figurinha.${extensao}`, { type: blob.type });
}

function reduzir(imagem: HTMLImageElement, largura: number, altura: number): Promise<Blob | null> {
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, largura);
  tela.height = Math.max(1, altura);
  const pincel = tela.getContext("2d");
  if (!pincel) return Promise.resolve(null);
  pincel.imageSmoothingEnabled = true;
  pincel.imageSmoothingQuality = "high";
  if (imagem.src.startsWith("data:image/jpeg")) {
    pincel.fillStyle = "#ffffff";
    pincel.fillRect(0, 0, tela.width, tela.height);
  }
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  const tipo = imagem.src.startsWith("data:image/png") ? "image/png" : "image/jpeg";
  return new Promise((resolve) => tela.toBlob((blob) => resolve(blob), tipo, 0.92));
}

function carregarImagem(arquivo: Blob): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(arquivo);
    const imagem = new Image();
    imagem.onload = () => {
      URL.revokeObjectURL(url);
      resolve(imagem);
    };
    imagem.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    imagem.src = url;
  });
}
