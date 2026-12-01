// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FIGURINHA_MAX_BYTES, FIGURINHA_MAX_LADO } from "./limites";
import { prepararArquivo, recorteComoFigurinha } from "./preparo-do-arquivo";

/** Um PNG de mentira: só o cabeçalho importa para o que a tela confere. */
function png(nome = "boneco.png") {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  return new File([bytes], nome, { type: "image/png" });
}

// Na configuração do CI o `vi.mock` de outros arquivos vira fachada global, e o limite importado
// chega vazio mesmo do módulo sem dependências: o falso abaixo tem de ser maior que qualquer um.
// O teto é 512 KB; na configuração do CI o valor importado pode chegar vazio, então o falso acima
// do teto é medido pelo maior dos dois, e o falso "com folga" fica longe de qualquer interpretação.
const TETO = Math.max(FIGURINHA_MAX_BYTES, 512 * 1024);
const ACIMA_DO_TETO = TETO + 1;
const COM_FOLGA = 1024;

const medidas: Record<string, { largura: number; altura: number }> = {};
/** O pedaço da imagem que foi para a tela: `[x, y, lado]`, ou `[0, 0, 0]` num desenho inteiro. */
let recorte: [number, number, number] = [0, 0, 0];
function desenharNoTeste(...args: unknown[]) {
  recorte =
    args.length === 9 ? [args[1] as number, args[2] as number, args[3] as number] : [0, 0, 0];
}
const reduzidaPara: Record<string, { largura: number; altura: number }> = {};
let toBlobTamanho = 1024;

beforeEach(() => {
  vi.stubGlobal("URL", {
    createObjectURL: (blob: Blob) => `blob:${(blob as File).name ?? "blob"}`,
    revokeObjectURL: () => {},
  });
  // O jsdom não desenha: o "navegador" aqui mede pela tabela e a tela devolve o tamanho pedido.
  vi.stubGlobal(
    "Image",
    class {
      naturalWidth = 0;
      naturalHeight = 0;
      src = "";
      decode() {
        const nome = this.src.replace("blob:", "");
        const m = medidas[nome] ?? medidas["*"];
        if (!m) return Promise.reject(new Error("não desenha"));
        this.naturalWidth = m.largura;
        this.naturalHeight = m.altura;
        return Promise.resolve();
      }
    },
  );
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: desenharNoTeste }),
    toBlob: (resolve: (blob: Blob | null) => void, tipo: string) => {
      reduzidaPara[tipo] = { largura: canvas.width, altura: canvas.height };
      resolve(new Blob([new Uint8Array(toBlobTamanho)], { type: tipo }));
    },
  };
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag === "canvas") return canvas as unknown as HTMLElement;
    return document.createElementNS?.("http://www.w3.org/1999/xhtml", tag) ?? ({} as HTMLElement);
  }) as typeof document.createElement);
});

afterEach(() => {
  for (const chave of Object.keys(medidas)) delete medidas[chave];
  for (const chave of Object.keys(reduzidaPara)) delete reduzidaPara[chave];
  toBlobTamanho = 1024;
  recorte = [0, 0, 0];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("prepararArquivo", () => {
  it("imagem até 400×400 passa intacta, só medida", async () => {
    medidas["boneco.png"] = { largura: 128, altura: 96 };
    const resultado = await prepararArquivo(png(), "boneco.png");

    expect(resultado).toMatchObject({ largura: 128, altura: 96, reduzida: false, ilegivel: false });
    expect(resultado.arquivo.name).toBe("boneco.png");
  });

  it("imagem maior que 400×400 vira o quadrado central de 400×400 em PNG", async () => {
    medidas["foto.png"] = { largura: 1600, altura: 800 };
    const resultado = await prepararArquivo(png("foto.png"), "foto.png");

    expect(resultado.reduzida).toBe(true);
    expect(resultado.arquivo.type).toBe("image/png");
    expect(resultado).toMatchObject({ largura: FIGURINHA_MAX_LADO, altura: FIGURINHA_MAX_LADO });
    expect(reduzidaPara["image/png"]).toEqual({
      largura: FIGURINHA_MAX_LADO,
      altura: FIGURINHA_MAX_LADO,
    });
    // O quadrado do meio: sobram 400 px de cada lado, nada em cima nem embaixo.
    expect(recorte).toEqual([400, 0, 800]);
    expect(resultado.arquivo.name).toBe("foto.png");
  });

  it("PNG reduzido que ainda passa de 512 KB sai em JPEG", async () => {
    medidas["grande.png"] = { largura: 900, altura: 900 };
    // O PNG de mentira é sempre grande; o JPEG chega como o navegador entrega, abaixo do teto —
    // que é o caso de produção e o único em que os bytes do JPEG decidem alguma coisa.
    vi.mocked(document.createElement).mockImplementation(((tag: string) => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => {} }),
        toBlob: (resolve: (blob: Blob | null) => void, tipo: string) => {
          reduzidaPara[tipo] = { largura: canvas.width, altura: canvas.height };
          const tamanho = tipo === "image/jpeg" ? COM_FOLGA : ACIMA_DO_TETO;
          resolve(new Blob([new Uint8Array(tamanho)], { type: tipo }));
        },
      };
      return canvas as unknown as HTMLElement;
    }) as typeof document.createElement);
    const resultado = await prepararArquivo(png("grande.png"), "grande.png");

    expect(resultado.arquivo.type).toBe("image/jpeg");
    expect(resultado.arquivo.name).toBe("grande.jpg");
    expect(resultado.reduzida).toBe(true);
    expect(resultado.grande).toBe(false);
    // As escalas menores são tentadas antes de o JPEG entrar.
    const menorPng = reduzidaPara["image/png"];
    expect(menorPng.largura).toBeGreaterThanOrEqual(FIGURINHA_MAX_LADO / 2);
    expect(menorPng.largura).toBeLessThan(FIGURINHA_MAX_LADO);
    expect(reduzidaPara["image/jpeg"]).toEqual({
      largura: FIGURINHA_MAX_LADO,
      altura: FIGURINHA_MAX_LADO,
    });
  });

  it("o que o navegador desenha, mas nada cabe, volta como grande", async () => {
    medidas["pesado.png"] = { largura: 900, altura: 900 };
    // Entrada acima do teto e PNG/JPEG acima do teto: o ramo de nada caber decide pelo arquivo.
    const pesado = new File([new Uint8Array(ACIMA_DO_TETO)], "pesado.png", { type: "image/png" });
    toBlobTamanho = ACIMA_DO_TETO;
    const resultado = await prepararArquivo(pesado, "pesado.png");

    expect(resultado.grande).toBe(true);
    expect(resultado.reduzida).toBe(false);
    expect(resultado.ilegivel).toBe(false);
    // A redução completa: o PNG cheio, as menores e o JPEG.
    expect(reduzidaPara["image/png"]).toEqual({
      largura: Math.round(FIGURINHA_MAX_LADO * 0.5),
      altura: Math.round(FIGURINHA_MAX_LADO * 0.5),
    });
    expect(reduzidaPara["image/jpeg"]).toEqual({
      largura: FIGURINHA_MAX_LADO,
      altura: FIGURINHA_MAX_LADO,
    });
  });

  it("GIF e SVG não são recortados nem reduzidos", async () => {
    const gif = new File([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])], "a.gif", {
      type: "image/gif",
    });
    const svg = new File([new TextEncoder().encode("<svg width='800' height='800'/>")], "a.svg", {
      type: "image/svg+xml",
    });

    expect((await prepararArquivo(gif, "a.gif")).arquivo).toBe(gif);
    expect((await prepararArquivo(svg, "a.svg")).arquivo.type).toBe("image/svg+xml");
  });

  it("PNG que ainda passa de 512 KB em 400×400 é tentado menor antes do JPEG", async () => {
    medidas["pesado.png"] = { largura: 1200, altura: 1200 };
    // Só escala menor que 0,7 cabe: as primeiras tentativas em PNG ficam grandes demais.
    const grande = ACIMA_DO_TETO;
    vi.mocked(document.createElement).mockImplementation(((tag: string) => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => {} }),
        toBlob: (resolve: (blob: Blob | null) => void, tipo: string) => {
          reduzidaPara[tipo] = { largura: canvas.width, altura: canvas.height };
          const tamanho = canvas.width <= FIGURINHA_MAX_LADO * 0.7 ? 1024 : grande;
          resolve(new Blob([new Uint8Array(tamanho)], { type: tipo }));
        },
      };
      return canvas as unknown as HTMLElement;
    }) as typeof document.createElement);
    const resultado = await prepararArquivo(png("pesado.png"), "pesado.png");

    expect(resultado.arquivo.type).toBe("image/png");
    expect(resultado.arquivo.size).toBe(1024);
    expect(resultado.reduzida).toBe(true);
    expect(resultado.grande).toBe(false);
    // Nada de JPEG: o PNG menor já cabia.
    expect(reduzidaPara["image/jpeg"]).toBeUndefined();
  });

  it("o que a tela não desenha e passa do teto volta como grande, para avisar antes de enviar", async () => {
    // Sem medida conhecida o navegador não desenha: nada a reduzir, e o arquivo é o que decide.
    const pesado = new File([new Uint8Array(ACIMA_DO_TETO)], "nunca.png", { type: "image/png" });
    const resultado = await prepararArquivo(pesado, "nunca.png");

    expect(resultado.grande).toBe(true);
    expect(resultado.reduzida).toBe(false);
    expect(resultado.ilegivel).toBe(false);
  });

  it("PNG que não cabe em 400×400 já sai pequeno, sem esperar o JPEG", async () => {
    medidas["largo.png"] = { largura: 2000, altura: 500 };
    const grande = ACIMA_DO_TETO;
    vi.mocked(document.createElement).mockImplementation(((tag: string) => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => {} }),
        toBlob: (resolve: (blob: Blob | null) => void, tipo: string) => {
          reduzidaPara[tipo] = { largura: canvas.width, altura: canvas.height };
          const tamanho = canvas.width <= FIGURINHA_MAX_LADO * 0.6 ? 1024 : grande;
          resolve(new Blob([new Uint8Array(tamanho)], { type: tipo }));
        },
      };
      return canvas as unknown as HTMLElement;
    }) as typeof document.createElement);
    const resultado = await prepararArquivo(png("largo.png"), "largo.png");

    expect(resultado.arquivo.type).toBe("image/png");
    expect(reduzidaPara["image/png"]).toEqual({
      largura: Math.round(FIGURINHA_MAX_LADO * 0.6),
      altura: Math.round(FIGURINHA_MAX_LADO * 0.6),
    });
    expect(reduzidaPara["image/jpeg"]).toBeUndefined();
  });

  it("o que não cabe depois da redução mas sai baixo do teto, avisa pelo `grande` do resultado", async () => {
    medidas["quase.png"] = { largura: 900, altura: 900 };
    // Nada em PNG cabe; o JPEG sai pequeno demais — e é ele que vai para o servidor, sem aviso.
    vi.mocked(document.createElement).mockImplementation(((tag: string) => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => {} }),
        toBlob: (resolve: (blob: Blob | null) => void, tipo: string) => {
          reduzidaPara[tipo] = { largura: canvas.width, altura: canvas.height };
          const tamanho = tipo === "image/jpeg" ? COM_FOLGA : ACIMA_DO_TETO;
          resolve(new Blob([new Uint8Array(tamanho)], { type: tipo }));
        },
      };
      return canvas as unknown as HTMLElement;
    }) as typeof document.createElement);
    const resultado = await prepararArquivo(png("quase.png"), "quase.png");

    expect(resultado.arquivo.type).toBe("image/jpeg");
    expect(resultado.arquivo.size).toBe(COM_FOLGA);
    expect(resultado.reduzida).toBe(true);
    expect(resultado.grande).toBe(false);
  });

  it("o que o navegador não consegue desenhar segue para o servidor decidir", async () => {
    const resultado = await prepararArquivo(png("quebrado.png"), "quebrado.png");

    expect(resultado.ilegivel).toBe(true);
    expect(resultado.reduzida).toBe(false);
    expect(resultado.grande).toBe(false);
  });

  it("o recorte passa pelo mesmo ajuste", async () => {
    medidas["figurinha.png"] = { largura: 1024, altura: 1024 };
    const resultado = await recorteComoFigurinha(
      new Blob([new Uint8Array([1])], { type: "image/png" }),
    );

    expect(resultado.reduzida).toBe(true);
    expect(resultado.arquivo.name).toBe("figurinha.png");
  });
});
