import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";

import { FIGURINHA_MAX_BYTES, FIGURINHA_MAX_LADO } from "./api";

function ehSvg(arquivo: Blob): boolean {
  return arquivo.type === "image/svg+xml" || (arquivo as File).name?.toLowerCase().endsWith(".svg");
}

function ehGif(arquivo: Blob): boolean {
  return arquivo.type === "image/gif" || (arquivo as File).name?.toLowerCase().endsWith(".gif");
}

/** O desenho do blob, carregado — GIF animado: o primeiro quadro. */
async function desenhar(blob: Blob): Promise<{ imagem: HTMLImageElement; url: string } | null> {
  const url = URL.createObjectURL(blob);
  const imagem = new Image();
  imagem.src = url;
  try {
    await imagem.decode();
    return { imagem, url };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

function paraBlob(tela: HTMLCanvasElement, tipo: string, qualidade?: number) {
  return new Promise<Blob | null>((resolve) => tela.toBlob(resolve, tipo, qualidade));
}

/**
 * Reduz para caber em 400×400 mantendo a proporção. Sai em PNG, que guarda a transparência; se
 * ainda passar de 512 KB, sai em JPEG (o mesmo caminho que o servidor usa para a opaca).
 */
async function reduzir(blob: Blob, largura: number, altura: number): Promise<Blob | null> {
  const desenho = await desenhar(blob);
  if (!desenho) return null;
  const escala = Math.min(FIGURINHA_MAX_LADO / largura, FIGURINHA_MAX_LADO / altura, 1);
  const alvoLargura = Math.max(1, Math.round(largura * escala));
  const alvoAltura = Math.max(1, Math.round(altura * escala));
  const tela = document.createElement("canvas");
  tela.width = alvoLargura;
  tela.height = alvoAltura;
  const pincel = tela.getContext("2d");
  if (!pincel) {
    URL.revokeObjectURL(desenho.url);
    return null;
  }
  pincel.drawImage(desenho.imagem, 0, 0, alvoLargura, alvoAltura);
  URL.revokeObjectURL(desenho.url);
  const png = await paraBlob(tela, "image/png");
  if (png && png.size <= FIGURINHA_MAX_BYTES) return png;
  return paraBlob(tela, "image/jpeg", 0.85);
}

/**
 * A imagem como figurinha, sem recusar o que cabe.
 *
 * GIF e SVG passam como vieram: reduzir um perderia a animação ou o vetor, e o servidor confere
 * os dois. PNG/JPG até 400×400 passam intactos; acima disso são reduzidos na hora.
 */
export async function prepararArquivo(blob: Blob, nome: string): Promise<PreparoDoArquivo> {
  if (ehSvg(blob) || ehGif(blob)) {
    return { arquivo: blob as File, largura: 0, altura: 0, reduzida: false, ilegivel: false };
  }
  const arquivo = new File([blob], nome, { type: blob.type });
  const desenho = await desenhar(arquivo);
  if (!desenho) return { arquivo, largura: 0, altura: 0, reduzida: false, ilegivel: true };
  const largura = desenho.imagem.naturalWidth;
  const altura = desenho.imagem.naturalHeight;
  URL.revokeObjectURL(desenho.url);
  if (largura <= FIGURINHA_MAX_LADO && altura <= FIGURINHA_MAX_LADO) {
    return { arquivo, largura, altura, reduzida: false, ilegivel: false };
  }
  const reduzido = await reduzir(arquivo, largura, altura);
  if (!reduzido) return { arquivo, largura, altura, reduzida: false, ilegivel: false };
  const base = nome.replace(/\.[^.]+$/, "");
  const extensao = reduzido.type === "image/png" ? "png" : "jpg";
  return {
    arquivo: new File([reduzido], `${base}.${extensao}`, { type: reduzido.type }),
    largura: Math.min(largura, FIGURINHA_MAX_LADO),
    altura: Math.min(altura, FIGURINHA_MAX_LADO),
    reduzida: true,
    ilegivel: false,
  };
}

/**
 * O arquivo do recorte: o quadrado da tela pode sair bem maior que 400×400, então ele passa pelo
 * mesmo ajuste das imagens escolhidas.
 */
export function recorteComoFigurinha(blob: Blob): Promise<PreparoDoArquivo> {
  const base = blob.type === "image/jpeg" ? "figurinha.jpg" : "figurinha.png";
  return prepararArquivo(blob, base);
}
