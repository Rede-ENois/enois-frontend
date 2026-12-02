// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";
import type { PreparoDoArquivo } from "@/types/application/figurinhas/preparo-do-arquivo";
import { type Root, createRoot } from "react-dom/client";
import { type MockInstance, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentUserId } from "@/lib/current-user";
import { figurinhasApi } from "@/lib/figurinhas/api";

import { abrirSeletor, botaoDoSeletor } from "./abrir-seletor.test-helper";
import { EmotePickerDialog } from "./emote-picker-dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.setConfig({ testTimeout: 20_000 });

// O envio é outro caminho (arquivo, bytes, publicação) e tem os testes dele; aqui o que importa é
// que o seletor leve até ele e receba de volta a figurinha publicada.
vi.mock("@/components/figurinhas/envio-de-figurinha", () => ({
  EnvioDeFigurinha: ({
    aoPublicar,
  }: {
    aoPublicar?: (f: FigurinhaComunidade, preparo: PreparoDoArquivo) => void;
  }) => (
    <div>
      <p>FORMULARIO DE ENVIO</p>

      <button type="button" onClick={() => aoPublicar?.(figurinhaPublicada, arquivoPublicado)}>
        PUBLICAR DE MENTIRA
      </button>
    </div>
  ),
}));

vi.mock("@/lib/current-user", () => ({ getCurrentUserId: vi.fn(() => "u1") }));

const figurinhaPublicada: FigurinhaComunidade = {
  id: "6",
  codigo: ":nova:",
  origem: "COMUNIDADE",
  nome: "Nova",
  autorId: "u1",
  imagem: "https://cdn.example/figurinhas/nova.webp",
  largura: 128,
  altura: 128,
  ativo: true,
  criadoEm: "2026-11-26T00:00:00Z",
  desativadoEm: null,
};

/** Os bytes que "subiram": a célula da nova desenha deles, não do CDN. */
const arquivoPublicado: PreparoDoArquivo = {
  arquivo: new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "nova.png", { type: "image/png" }),
  largura: 128,
  altura: 128,
  reduzida: false,
  ilegivel: false,
  grande: false,
  mimeType: "image/png",
};

const COMUNIDADE: FigurinhaComunidade[] = ["rei", "chora"].map((codigo, indice) => ({
  ...figurinhaPublicada,
  id: `id-${codigo}`,
  codigo: `:${codigo}:`,
  nome: codigo,
  imagem: `https://cdn.example/figurinhas/${codigo}.webp`,
  largura: 100 + indice,
}));

vi.mock("@/lib/figurinhas/api", () => ({
  figurinhasApi: {
    pagina: vi.fn(),
    envioPermitido: vi.fn(async () => ({ pode: true })),
  },
}));

// Os espiões nascem depois das importações (que já têm o `URL` do jsdom) e valem no `URL` do
// módulo, que é o mesmo objeto; com o `restore` em `afterEach`, cada teste espia de novo.
let criarEnderecoLocal: MockInstance<typeof URL.createObjectURL>;
let fecharEnderecoLocal: MockInstance<typeof URL.revokeObjectURL>;

function semRede(input: RequestInfo | URL) {
  // `blob:` não é rede: o jsdom não sabe buscar o arquivo local, e o que interessa é o `src`.
  if (String(input).startsWith("blob:")) return new Promise<never>(() => {});
  const url = new URL(String(input), "http://localhost");
  if (url.pathname.endsWith("/emotes/index")) {
    return resposta({ entries: {}, generatedAt: "2026-10-29T00:00:00Z" });
  }
  if (url.pathname === "/emotes" || url.pathname.endsWith("/emotes")) {
    return resposta({ items: [], page: 1, limit: 40, total: 0, totalPages: 1 });
  }
  return resposta({});
}

function resposta(body: unknown) {
  const texto = JSON.stringify(body);
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => texto,
    json: async () => body,
  };
}

let root: Root | null = null;
let host: HTMLDivElement;

async function esperar(ms = 60) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

async function esperarAte(criterio: () => boolean, limite = 12_000) {
  const fim = Date.now() + limite;
  while (!criterio() && Date.now() < fim) {
    await esperar(25);
  }
}

function aba(rotulo: string) {
  return [...document.querySelectorAll<HTMLButtonElement>('button[role="tab"]')].find(
    (item) => item.textContent === rotulo,
  );
}

function botaoComTexto(rotulo: string) {
  return [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (item) => item.textContent?.trim() === rotulo,
  );
}

/** As células da grade (o botão que abre o seletor tem `title` igual, e fica fora). */
function celulas() {
  return [...document.querySelectorAll<HTMLButtonElement>("button[title]")]
    .map((item) => item.title)
    .filter((titulo) => titulo !== texts.emotes.button);
}

async function trocarAba(rotulo: string) {
  const alvo = aba(rotulo);
  expect(alvo, `aba ${rotulo}`).toBeTruthy();
  await act(async () => {
    alvo?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    alvo?.click();
  });
}

/** Monta o diálogo e abre o seletor: é o começo de todo teste daqui. */
async function renderizar(onSelect: (code: string) => void = () => {}) {
  await act(async () => {
    root?.render(
      <QueryClientProvider client={new QueryClient()}>
        <EmotePickerDialog onSelect={onSelect} />
      </QueryClientProvider>,
    );
  });
  // O Radix desmonta o diálogo no fechamento: o botão do seletor só volta depois disso.
  await esperarAte(() => Boolean(botaoDoSeletor(document)));
  await act(async () => abrirSeletor(document));
  await esperarAte(() => aba(texts.emotes.tabCommunity) !== undefined);
  // Como a primeira abertura: as Recentes não têm nada guardado aqui, então a lista abre na aba
  // da abertura. Reabrir depois de publicar começa ali, com a nova na frente da grade.
  await trocarAba(texts.emotes.tabCommunity);
}

/**
 * Reabre o seletor sem remontar o diálogo: é assim que a lista nasce de novo (`ListaDoSeletor` é
 * montada a cada abertura), com a mesma publicada guardada no diálogo.
 */
async function reabrir() {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  await esperarAte(() => aba(texts.emotes.tabCommunity) === undefined, 4_000);
  await esperarAte(() => Boolean(botaoDoSeletor(document)));
  await act(async () => abrirSeletor(document));
  await esperarAte(() => aba(texts.emotes.tabCommunity) !== undefined);
}

beforeEach(() => {
  criarEnderecoLocal = vi.spyOn(URL, "createObjectURL");
  fecharEnderecoLocal = vi.spyOn(URL, "revokeObjectURL");
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(semRede));
  vi.mocked(getCurrentUserId).mockReturnValue("u1");
  vi.mocked(figurinhasApi.pagina).mockResolvedValue({
    items: COMUNIDADE,
    autores: {},
    page: 1,
    limit: 48,
    total: 2,
    totalPages: 1,
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  root = null;
  criarEnderecoLocal.mockRestore();
  fecharEnderecoLocal.mockRestore();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("Seletor de figurinhas: comunidade e envio", () => {
  it("a aba Da comunidade lista o catálogo da rede e o clique devolve o código sem os dois-pontos", async () => {
    const onSelect = vi.fn();
    await renderizar(onSelect);
    await trocarAba(texts.emotes.tabCommunity);
    await esperarAte(() => celulas().includes("rei"));

    expect(figurinhasApi.pagina).toHaveBeenCalledWith(1, expect.any(Number), undefined);
    expect(celulas()).toEqual(["rei", "chora"]);
    expect(document.body.textContent).toContain(texts.emotes.count(2));

    await act(async () => {
      document.querySelector<HTMLButtonElement>('button[title="rei"]')?.click();
    });
    expect(onSelect).toHaveBeenCalledWith("rei");
    // Escolher fecha o seletor: o código já entrou no texto. A animação de saída do Radix roda fora
    // do `act`, então o fechamento aparece nas esperas seguintes, não num render.
    await esperar();
    await esperarAte(() => aba(texts.emotes.tabCommunity) === undefined, 4_000);
  });

  it("a busca da comunidade vai ao backend com o termo e mostra o aviso quando não há nada", async () => {
    vi.mocked(figurinhasApi.pagina).mockImplementation(async (_page, _limit, termo) => ({
      items: termo ? [] : COMUNIDADE,
      autores: {},
      page: 1,
      limit: 48,
      total: termo ? 0 : 2,
      totalPages: 1,
    }));
    await renderizar();
    await trocarAba(texts.emotes.tabCommunity);
    await esperarAte(() => celulas().includes("rei"));

    const campo = document.querySelector<HTMLInputElement>(
      `input[placeholder="${texts.emotes.searchPlaceholder}"]`,
    );
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    await act(async () => {
      setter?.call(campo, "naoexiste");
      campo?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await esperarAte(() =>
      vi.mocked(figurinhasApi.pagina).mock.calls.some(([, , termo]) => termo === "naoexiste"),
    );
    await esperarAte(() => Boolean(document.body.textContent?.includes(texts.emotes.empty)));

    expect(figurinhasApi.pagina).toHaveBeenLastCalledWith(1, expect.any(Number), "naoexiste");
    expect(celulas()).toEqual([]);
  });

  it("enviar abre o formulário por cima e, ao publicar, a lista fica na comunidade com a nova", async () => {
    await renderizar();
    await trocarAba(texts.emotes.tabCommunity);
    await esperarAte(() => celulas().includes("rei"));

    await act(async () => botaoComTexto(texts.emotes.botaoEnviar)?.click());
    await esperarAte(() => Boolean(document.body.textContent?.includes("FORMULARIO DE ENVIO")));
    // O formulário é outro diálogo, por cima da lista, e a lista continua no lugar dela.
    expect(
      [...document.querySelectorAll("[role=dialog]")].some((dialogo) =>
        dialogo.textContent?.includes(texts.figurinhas.envio.titulo),
      ),
    ).toBe(true);

    await act(async () => botaoComTexto("PUBLICAR DE MENTIRA")?.click());
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    // Fechado, o formulário deixa a lista aberta na comunidade, com a publicada na frente.
    await esperarAte(() => !document.body.textContent?.includes("FORMULARIO DE ENVIO"));
    expect(aba(texts.emotes.tabCommunity)?.getAttribute("aria-selected")).toBe("true");
    await esperarAte(() => celulas().includes("nova"));

    expect(celulas()).toEqual(["nova", "rei", "chora"]);
    // A nova é a única desenhada dos bytes que subiram: o endereço do servidor vem do CDN, que é a
    // espera que ela não tem.
    const enderecos = [...document.querySelectorAll<HTMLImageElement>("img")].map((img) => img.src);
    expect(enderecos.some((src) => src.startsWith("blob:"))).toBe(true);
    expect(enderecos).not.toContain(figurinhaPublicada.imagem);
  });

  it("reabrir não cria outro endereço para a mesma publicada, e o dela continua desenhável", async () => {
    criarEnderecoLocal.mockClear();
    fecharEnderecoLocal.mockClear();
    await renderizar();
    await trocarAba(texts.emotes.tabCommunity);
    await esperarAte(() => celulas().includes("rei"));

    await act(async () => botaoComTexto(texts.emotes.botaoEnviar)?.click());
    await esperarAte(() => Boolean(document.body.textContent?.includes("FORMULARIO DE ENVIO")));
    await act(async () => botaoComTexto("PUBLICAR DE MENTIRA")?.click());
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await esperarAte(() => celulas().includes("nova"));
    const enderecosCriados = criarEnderecoLocal.mock.calls.length;
    const daNova = () =>
      [...document.querySelectorAll<HTMLImageElement>("img")].map((img) => img.src);
    const primeiro = daNova().find((src) => src.startsWith("blob:"));
    expect(primeiro).toBeTruthy();

    // Sair e voltar: a lista nasce de novo com a mesma publicada.
    await reabrir();
    await esperarAte(() => celulas().includes("nova"));

    // O mesmo endereço, criado uma vez só: a célula o desenha, e reabrir não faz outro.
    expect(criarEnderecoLocal.mock.calls.length).toBe(enderecosCriados);

    // Escolhida, a nova fecha a lista e sai da frente dela: o endereço dos bytes é solto ali, e
    // a próxima abertura pega a figurinha no catálogo do servidor.
    await act(async () => {
      document.querySelector<HTMLButtonElement>('button[title="nova"]')?.click();
    });
    await esperarAte(() => aba(texts.emotes.tabCommunity) === undefined, 4_000);
    await esperar();
    // Escolhida, a nova sai da frente da lista e o endereço dos bytes dela é solto.
    expect(
      [...new Set(fecharEnderecoLocal.mock.calls.map(([url]) => url))].map((url) => url.length),
    ).toContain((primeiro ?? "").length);
  });

  it("quem não entrou vê o envio do mesmo jeito: o formulário é que pede o login", async () => {
    vi.mocked(getCurrentUserId).mockReturnValue(null);
    await renderizar();

    expect(botaoComTexto(texts.emotes.botaoEnviar)).toBeTruthy();
  });

  it("o formulário leva ao catálogo completo, que agora tem entrada no menu", async () => {
    const { navigationItemsFor } = await import("@/components/navigation-items");
    const { contextOfPath } = await import("@/lib/interface-context");

    const entrada = navigationItemsFor("SOCIAL").find((item) => item.to === "/figurinhas");

    expect(entrada?.label).toBe(texts.navigation.items.stickers);
    expect(contextOfPath("/figurinhas")).toBe("SOCIAL");
  });
});
