import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";

import { tipoPorBytes } from "./arquivo";
import { FIGURINHA_MAX_BYTES, FIGURINHA_MAX_LADO } from "./limites";

/**
 * GIF e SVG entram como vêm — o GIF para não perder a animação, o SVG por ser vetor — e passam
 * sem recorte. `ehGerado` olha só o tipo: o PNG/JPEG que sai do recorte tem nome novo e outro
 * tipo (`figurinha.png` vira `figurinha.jpg` quando não cabe), e não pode ser lido como SVG.
 */
function ehGerado(arquivo: Blob): boolean {
  return arquivo.type === "image/svg+xml" || arquivo.type === "image/gif";
}

/** O arquivo escolhido pela pessoa, antes de medido: a extensão vale junto com o tipo. */
function ehGeradoPeloNome(arquivo: Blob): boolean {
  return ehGerado(arquivo) || /\.(gif|svg)$/i.test((arquivo as File).name ?? "");
}

/**
 * Os bytes com o tipo que o envio declarou — o tipo que foi conferido pelos bytes, e não o que a
 * extensão diz. É assim que a figurinha recém-enviada é desenhada: o navegador já tem o arquivo.
 */
export function desenhavel({ arquivo, mimeType }: PreparoDoArquivo): File {
  return new File([arquivo], arquivo.name, { type: mimeType });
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

/** O desenho recortado ao centro num quadrado de `lado` pixels, com a tela já preparada. */
function telaDoRecorte(imagem: HTMLImageElement, lado: number): HTMLCanvasElement | null {
  const tela = document.createElement("canvas");
  tela.width = lado;
  tela.height = lado;
  const pincel = tela.getContext("2d");
  if (!pincel) return null;
  const menor = Math.min(imagem.naturalWidth, imagem.naturalHeight);
  const sobraX = (imagem.naturalWidth - menor) / 2;
  const sobraY = (imagem.naturalHeight - menor) / 2;
  pincel.drawImage(imagem, sobraX, sobraY, menor, menor, 0, 0, lado, lado);
  return tela;
}

/** O recorte num PNG de `lado` pixels. */
function desenharPNG(imagem: HTMLImageElement, lado: number): Promise<Blob | null> {
  const tela = telaDoRecorte(imagem, lado);
  return tela ? paraBlob(tela, "image/png") : Promise.resolve(null);
}

/**
 * O recorte quadrado de 400×400, o menor que cabe em 512 KB. Sai em PNG, que guarda a
 * transparência; se ainda passar do teto, a tela tenta lados menores (o PNG não tem ajuste de
 * qualidade) e só então o JPEG, que não é conferido pelo tamanho: o teto já foi tentado nas
 * duas formas antes dele, e o que não cabe em 400×400 não cabe aqui.
 */
async function reduzir(imagem: HTMLImageElement): Promise<Blob | null> {
  const cheio = await desenharPNG(imagem, FIGURINHA_MAX_LADO);
  if (cheio && cheio.size <= FIGURINHA_MAX_BYTES) return cheio;
  for (let menor = 0.8; menor >= 0.5; menor -= 0.1) {
    const lado = Math.round(FIGURINHA_MAX_LADO * menor);
    const candidato = await desenharPNG(imagem, lado);
    if (candidato && candidato.size <= FIGURINHA_MAX_BYTES) return candidato;
  }
  const tela = telaDoRecorte(imagem, FIGURINHA_MAX_LADO);
  if (!tela) return null;
  return paraBlob(tela, "image/jpeg", 0.85);
}

/**
 * A imagem como figurinha, sem recusar o que cabe.
 *
 * GIF e SVG passam como vieram: recortar perderia a animação ou o vetor, e o servidor confere
 * os dois. PNG/JPG até 400×400 passam intactos; acima disso viram o quadrado central de 400×400,
 * com o teto de tamanho. O que ainda passa de 512 KB depois da redução volta como `grande` para a
 * tela avisar antes de enviar — do contrário a pessoa só descobre na hora de subir.
 */
export async function prepararArquivo(blob: Blob, nome: string): Promise<PreparoDoArquivo> {
  const tipo = tipoPorBytes(new Uint8Array(await blob.slice(0, 8).arrayBuffer()));
  if (ehGeradoPeloNome(blob)) {
    return {
      arquivo: blob as File,
      largura: 0,
      altura: 0,
      reduzida: false,
      ilegivel: false,
      grande: blob.size > FIGURINHA_MAX_BYTES,
      mimeType: tipo ?? blob.type,
    };
  }
  const arquivo = new File([blob], nome, { type: blob.type });
  const desenho = await desenhar(arquivo);
  if (!desenho) {
    const grande = arquivo.size > FIGURINHA_MAX_BYTES;
    return {
      arquivo,
      largura: 0,
      altura: 0,
      reduzida: false,
      ilegivel: !grande,
      grande,
      mimeType: tipo ?? arquivo.type,
    };
  }
  // Até 400×400 passa intacto. Acima disso a figurinha é o quadrado central — o mesmo recorte
  // que a pessoa ajusta na foto de perfil — reduzido na hora.
  if (
    desenho.imagem.naturalWidth <= FIGURINHA_MAX_LADO &&
    desenho.imagem.naturalHeight <= FIGURINHA_MAX_LADO
  ) {
    return {
      arquivo,
      largura: desenho.imagem.naturalWidth,
      altura: desenho.imagem.naturalHeight,
      reduzida: false,
      ilegivel: false,
      grande: false,
      mimeType: tipo ?? arquivo.type,
    };
  }
  try {
    const reduzido = await reduzir(desenho.imagem);
    if (reduzido === null) {
      const grande = arquivo.size > FIGURINHA_MAX_BYTES;
      return {
        arquivo,
        largura: 0,
        altura: 0,
        reduzida: false,
        ilegivel: !grande,
        grande,
        mimeType: tipo ?? arquivo.type,
      };
    }
    const base = nome.replace(/\.[^.]+$/, "");
    const extensao = reduzido.type === "image/png" ? "png" : "jpg";
    return {
      arquivo: new File([reduzido], `${base}.${extensao}`, { type: reduzido.type }),
      largura: FIGURINHA_MAX_LADO,
      altura: FIGURINHA_MAX_LADO,
      reduzida: true,
      ilegivel: false,
      grande: reduzido.size > FIGURINHA_MAX_BYTES,
      mimeType: reduzido.type,
    };
  } finally {
    URL.revokeObjectURL(desenho.url);
  }
}

/**
 * O arquivo do recorte: o quadrado da tela pode sair bem maior que 400×400, então ele passa pelo
 * mesmo ajuste das imagens escolhidas.
 */
export function recorteComoFigurinha(blob: Blob): Promise<PreparoDoArquivo> {
  const base = blob.type === "image/jpeg" ? "figurinha.jpg" : "figurinha.png";
  return prepararArquivo(blob, base);
}
