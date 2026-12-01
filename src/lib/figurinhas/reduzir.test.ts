// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { abaixoDoLimite } from "./reduzir";

/**
 * O leitor de imagem e o canvas não existem no jsdom: a imagem "carrega" com as medidas que o
 * teste registra, e cada canvas devolve o tamanho que recebeu. O resto (escala, proporção, tipo) é
 * o código de verdade.
 */
const medidas = new Map<string, { largura: number; altura: number }>();
let canvases: { largura: number; altura: number }[] = [];

class ImagemDeMentira {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  url = "";

  get src() {
    return this.url;
  }

  set src(url: string) {
    this.url = url;
    const achado = medidas.get(url) ?? { largura: 64, altura: 64 };
    this.naturalWidth = achado.largura;
    this.naturalHeight = achado.altura;
    setTimeout(() => this.onload?.(), 0);
  }
}

function canvasDeMentira() {
  const tela = {
    largura: 0,
    altura: 0,
    getContext: (() => {
      const pincel = {
        imageSmoothingEnabled: false,
        imageSmoothingQuality: "low",
        fillStyle: "",
        fillRect: () => {},
        clearRect: () => {},
        drawImage: () => canvases.push({ largura: tela.largura, altura: tela.altura }),
      };
      return () => pincel as unknown as CanvasRenderingContext2D;
    })(),
    toBlob: (callback: (blob: Blob | null) => void, tipo: string) =>
      callback(new Blob([new Uint8Array(4)], { type: tipo })),
  };
  const canvas = {} as HTMLCanvasElement;
  Object.defineProperty(canvas, "width", {
    get: () => tela.largura,
    set: (v: number) => {
      tela.largura = v;
    },
  });
  Object.defineProperty(canvas, "height", {
    get: () => tela.altura,
    set: (v: number) => {
      tela.altura = v;
    },
  });
  canvas.getContext = tela.getContext as unknown as HTMLCanvasElement["getContext"];
  canvas.toBlob = tela.toBlob as HTMLCanvasElement["toBlob"];
  return canvas;
}

beforeEach(() => {
  medidas.clear();
  canvases = [];
  vi.stubGlobal("Image", ImagemDeMentira);
  vi.stubGlobal("URL", {
    createObjectURL: () => "data:image/jpeg;base64,AAAA",
    revokeObjectURL: () => {},
  });
  vi.spyOn(document, "createElement").mockImplementation(((
    tag: string,
    opcoes?: ElementCreationOptions,
  ) =>
    tag === "canvas"
      ? canvasDeMentira()
      : Document.prototype.createElement.call(
          document,
          tag,
          opcoes,
        )) as typeof document.createElement);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const blobDe = (bytes: number[], type: string) => new File([new Uint8Array(bytes)], "a", { type });

describe("abaixoDoLimite", () => {
  it("o SVG (vetor) segue como veio", async () => {
    const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
    expect(await abaixoDoLimite(svg)).toBe(svg);
  });

  it("a imagem que já cabe não é reescrita", async () => {
    medidas.set("data:image/jpeg;base64,AAAA", { largura: 320, altura: 200 });
    const png = blobDe([0x89, 0x50, 0x4e, 0x47], "image/png");
    expect(await abaixoDoLimite(png)).toBe(png);
    expect(canvases).toEqual([]);
  });

  it("a foto de 1600×1200 vira figurinha de 400×300, sem erro", async () => {
    medidas.set("data:image/jpeg;base64,AAAA", { largura: 1600, altura: 1200 });
    const jpg = blobDe([0xff, 0xd8, 0xff, 0xe0], "image/jpeg");

    const final = await abaixoDoLimite(jpg);

    expect(final).not.toBe(jpg);
    expect(final.name).toBe("figurinha.jpg");
    expect(final.type).toBe("image/jpeg");
    // O maior lado bate no limite e a proporção é a da foto.
    expect(canvases).toEqual([{ largura: 400, altura: 300 }]);
  });

  it("imagem que estoura só em um lado (deitada) escala pelo maior", async () => {
    medidas.set("data:image/jpeg;base64,AAAA", { largura: 1200, altura: 300 });

    const final = await abaixoDoLimite(blobDe([0xff, 0xd8, 0xff, 0xe0], "image/jpeg"));

    expect(final.name).toBe("figurinha.jpg");
    expect(canvases).toEqual([{ largura: 400, altura: 100 }]);
  });
});
