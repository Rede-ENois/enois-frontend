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
 * O desenho num PNG de até 400×400, com a proporção. `alvoLargura × alvoAltura` é o que se
 * quer, já dentro de 400×400; a proporção que vale é a do pedido, e o que limitar é 400.
 */
function desenharPNG(
  imagem: HTMLImageElement,
  alvoLargura: number,
  alvoAltura: number,
): Promise<Blob | null> {
  const escala = Math.min(FIGURINHA_MAX_LADO / alvoLargura, FIGURINHA_MAX_LADO / alvoAltura, 1);
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(alvoLargura * escala));
  tela.height = Math.max(1, Math.round(alvoAltura * escala));
  const pincel = tela.getContext("2d");
  if (!pincel) return Promise.resolve(null);
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  return paraBlob(tela, "image/png");
}

/**
 * Reduz para caber em 400×400 mantendo a proporção. Sai em PNG, que guarda a transparência; se
 * ainda passar de 512 KB, a tela tenta escalas menores (o PNG não tem ajuste de qualidade) e só
 * então sai em JPEG. Antes disso o JPEG era tentado uma vez, e o tamanho não era conferido.
 * A primeira tentativa é a 400×400 — a mesma de antes desta função; só as seguintes encolhem.
 */
async function reduzir(blob: Blob, largura: number, altura: number): Promise<Blob | null> {
  const desenho = await desenhar(blob);
  if (!desenho) return null;
  const feitos: string[] = [];
  try {
    const escala = Math.min(FIGURINHA_MAX_LADO / largura, FIGURINHA_MAX_LADO / altura, 1);
    const alvoLargura = largura * escala;
    const alvoAltura = altura * escala;
    const cheio = await desenharPNG(desenho.imagem, alvoLargura, alvoAltura);
    feitos.push(`png ${cheio?.type} ${cheio?.size}`);
    if (cheio && cheio.size <= FIGURINHA_MAX_BYTES) return cheio;
    for (let menor = 0.8; menor >= 0.5; menor -= 0.1) {
      const candidato = await desenharPNG(desenho.imagem, alvoLargura * menor, alvoAltura * menor);
      feitos.push(`png${menor.toFixed(1)} ${candidato?.type} ${candidato?.size}`);
      if (candidato && candidato.size <= FIGURINHA_MAX_BYTES) return candidato;
    }
    const jpeg = await desenharJPEG(desenho.imagem, alvoLargura, alvoAltura);
    feitos.push(`jpeg ${jpeg?.type} ${jpeg?.size}`);
    return jpeg && jpeg.size <= FIGURINHA_MAX_BYTES ? jpeg : null;
  } finally {
    URL.revokeObjectURL(desenho.url);
    // Sondagem temporária para achar por que o recorte não chega no JPEG.
    console.error("sonda-reduzir", JSON.stringify({ largura, altura, feitos }));
  }
}

/** O desenho num JPEG a 85%, do mesmo tamanho que o PNG cheio teria. */
async function desenharJPEG(
  imagem: HTMLImageElement,
  alvoLargura: number,
  alvoAltura: number,
): Promise<Blob | null> {
  const escala = Math.min(FIGURINHA_MAX_LADO / alvoLargura, FIGURINHA_MAX_LADO / alvoAltura, 1);
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(alvoLargura * escala));
  tela.height = Math.max(1, Math.round(alvoAltura * escala));
  const pincel = tela.getContext("2d");
  if (!pincel) return null;
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  return paraBlob(tela, "image/jpeg", 0.85);
}

/**
 * A imagem como figurinha, sem recusar o que cabe.
 *
 * GIF e SVG passam como vieram: reduzir um perderia a animação ou o vetor, e o servidor confere
 * os dois. PNG/JPG até 400×400 passam intactos; acima disso são reduzidos na hora. O que ainda
 * passa de 512 KB depois da redução volta como `grande` para a tela avisar antes de enviar — do
 * contrário a pessoa só descobre na hora de subir.
 */
export async function prepararArquivo(blob: Blob, nome: string): Promise<PreparoDoArquivo> {
  if (ehSvg(blob) || ehGif(blob)) {
    return {
      arquivo: blob as File,
      largura: 0,
      altura: 0,
      reduzida: false,
      ilegivel: false,
      grande: blob.size > FIGURINHA_MAX_BYTES,
    };
  }
  const arquivo = new File([blob], nome, { type: blob.type });
  const desenho = await desenhar(arquivo);
  if (!desenho) {
    const grande = arquivo.size > FIGURINHA_MAX_BYTES;
    return { arquivo, largura: 0, altura: 0, reduzida: false, ilegivel: !grande, grande };
  }
  const largura = desenho.imagem.naturalWidth;
  const altura = desenho.imagem.naturalHeight;
  URL.revokeObjectURL(desenho.url);
  if (largura <= FIGURINHA_MAX_LADO && altura <= FIGURINHA_MAX_LADO) {
    return { arquivo, largura, altura, reduzida: false, ilegivel: false, grande: false };
  }
  const reduzido = await reduzir(arquivo, largura, altura);
  if (reduzido === null) {
    const grande = arquivo.size > FIGURINHA_MAX_BYTES;
    return { arquivo, largura, altura, reduzida: false, ilegivel: !grande, grande };
  }
  const base = nome.replace(/\.[^.]+$/, "");
  const extensao = reduzido.type === "image/png" ? "png" : "jpg";
  return {
    arquivo: new File([reduzido], `${base}.${extensao}`, { type: reduzido.type }),
    largura: Math.min(largura, FIGURINHA_MAX_LADO),
    altura: Math.min(altura, FIGURINHA_MAX_LADO),
    reduzida: true,
    ilegivel: false,
    grande: false,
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
