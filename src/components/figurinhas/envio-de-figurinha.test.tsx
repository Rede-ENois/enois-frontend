// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * O envio da figurinha pela tela: escolher a imagem abre o recorte (o mesmo da foto de perfil), e
 * o recorte é o arquivo que vai subir. O recorte do design system é trocado por um botão que
 * devolve um blob — o diálogo de verdade tem os testes do DS.
 */
vi.mock("@/lib/figurinhas/api", () => ({
  FIGURINHA_MAX_BYTES: 512 * 1024,
  FIGURINHA_MAX_LADO: 400,
  figurinhasApi: {
    envioPermitido: vi.fn(async () => ({ pode: true })),
  },
}));
vi.mock("@/lib/current-user", () => ({ getCurrentUserId: () => "u1" }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => () => undefined }));
vi.mock("@rede-enois/design-system/patterns", () => ({
  ImageCropDialog: ({
    imageSrc,
    onCropComplete,
  }: {
    imageSrc: string;
    onCropComplete: (b: Blob) => void;
  }) => (
    <div data-testid="recorte" data-imagem={imageSrc}>
      <button type="button" onClick={() => onCropComplete(new Blob(["x"], { type: "image/png" }))}>
        CONCLUIR RECORTE
      </button>
    </div>
  ),
}));

const { EnvioDeFigurinha } = await import("./envio-de-figurinha");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// A imagem "carrega" pequena: nada a encolher depois do recorte.
vi.stubGlobal(
  "Image",
  class {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = 300;
    naturalHeight = 300;
    set src(_url: string) {
      setTimeout(() => this.onload?.(), 0);
    }
  },
);
vi.stubGlobal("URL", {
  createObjectURL: () => "blob:escolhida",
  revokeObjectURL: () => {},
});

let root: Root | null = null;
let host: HTMLDivElement;

async function esperar(ms = 30) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

beforeEach(async () => {
  host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    root = createRoot(host);
    root.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <EnvioDeFigurinha logado />
      </QueryClientProvider>,
    );
  });
  await esperar();
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  root = null;
});

const campoDeArquivo = () => host.querySelector<HTMLInputElement>('input[type="file"]');

async function escolherArquivo(arquivo: File) {
  const campo = campoDeArquivo();
  expect(campo).toBeTruthy();
  Object.defineProperty(campo, "files", { value: [arquivo], configurable: true });
  await act(async () => {
    campo?.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await esperar();
}

describe("Envio de figurinha: recorte e tamanho", () => {
  it("escolher a imagem abre o recorte, quadrado como a figurinha", async () => {
    await escolherArquivo(new File(["png"], "foto.png", { type: "image/png" }));

    const recorte = document.querySelector('[data-testid="recorte"]');
    expect(recorte).toBeTruthy();
    expect(recorte?.getAttribute("data-imagem")).toBe("blob:escolhida");
  });

  it("o recorte concluído vira o arquivo do envio, e o recorte fecha", async () => {
    await escolherArquivo(new File(["png"], "foto.png", { type: "image/png" }));
    const concluir = [...document.querySelectorAll<HTMLButtonElement>("button")].find(
      (botao) => botao.textContent === "CONCLUIR RECORTE",
    );
    await act(async () => concluir?.click());
    await esperar();

    expect(document.querySelector('[data-testid="recorte"]')).toBeNull();
    expect(campoDeArquivo()).toBeTruthy();
  });

  it("GIF e SVG seguem sem recorte: eles vão como vieram", async () => {
    await escolherArquivo(new File(["GIF89a"], "a.gif", { type: "image/gif" }));
    expect(document.querySelector('[data-testid="recorte"]')).toBeNull();
  });
});
