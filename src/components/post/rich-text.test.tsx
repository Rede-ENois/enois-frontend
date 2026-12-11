// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { EnoisProvider } from "@rede-enois/design-system";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/lib/api-client";
import { isOwnMediaUrl, resolveCdnUrl, withImageKitOriginal } from "@/lib/api/media";

import { RichText } from "./rich-text";
import { CLASSE_DA_FIGURINHA } from "./stickers-inline";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Caminhos do proxy, iguais aos que `GET /emotes/index` devolve. */
const KEKW = "/emotes/image/BTTV/abc123?variant=full";
const CATJAM = "/emotes/image/FFZ/9?variant=full&a=1";

let indiceFora = false;

/**
 * O mapa que o leitor recebe. Com ele o leitor sabe que o texto entre dois-pontos é figurinha e a
 * desenha no tamanho do texto; sem ele, a imagem sai como mídia anexada (issue #1100).
 */
let mapaRecebido: Record<string, { url: string; alt: string }> | undefined;

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const real = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...real,
    RichText: (props: Parameters<typeof real.RichText>[0]) => {
      mapaRecebido = props.inlineStickers;
      return <real.RichText {...props} />;
    },
  };
});

/**
 * O texto só conhece o índice do NOSSO backend; aqui um `fetch` falso devolve a mesma forma, então
 * o caminho testado é o de verdade (busca, índice, troca do código e desenho do RichText).
 */
/** O índice da comunidade, 1:1 código → endereço, como `GET /figurinhas/index` responde. */
const FIGURINHA_DA_COMUNIDADE = "/storage/qa/media_figurinha/dancando.gif";

function fakeFetch(input: RequestInfo | URL) {
  const url = new URL(String(input), "http://localhost");
  if (!indiceFora && url.pathname.endsWith("/figurinhas/index")) {
    return resposta({ dancando: FIGURINHA_DA_COMUNIDADE });
  }
  if (indiceFora || !url.pathname.endsWith("/emotes/index")) {
    return resposta({ code: undefined, message: undefined }, false);
  }
  return resposta({
    entries: { KEKW, catJAM: CATJAM },
    generatedAt: "2026-10-29T00:00:00Z",
  });
}

/**
 * Resposta mínima que o cliente da API entende. Ele lê o corpo por `text()` e só então faz o
 * `JSON.parse`, então a resposta falsa precisa das duas leituras — só `json()` deixava o corpo
 * vazio e o índice nunca chegava ao texto.
 */
function resposta(body: unknown, ok = true) {
  const texto = JSON.stringify(body);
  return {
    ok,
    status: ok ? 200 : 503,
    statusText: ok ? "OK" : "Service Unavailable",
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => texto,
    json: async () => body,
  };
}

let root: Root | null = null;
let host: HTMLDivElement;

beforeEach(() => {
  indiceFora = false;
  mapaRecebido = undefined;
  // O índice é guardado no `localStorage`: sem limpar, uma cópia de outro teste vazaria para cá.
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  root = null;
  vi.unstubAllGlobals();
});

async function render(content: string, writtenAt?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  await act(async () => {
    root?.render(
      <QueryClientProvider client={client}>
        {/* Os MESMOS adapters do app: com os padrões do leitor o caminho da figurinha nunca passa
            pelo resolvedor de mídia, e o teste deixa de mostrar o que o produto faz. */}
        <EnoisProvider
          isOwnMediaUrl={isOwnMediaUrl}
          resolveMediaUrl={resolveCdnUrl}
          resolveMediaOriginalUrl={withImageKitOriginal}
        >
          <RichText content={content} writtenAt={writtenAt} />
        </EnoisProvider>
      </QueryClientProvider>,
    );
  });

  // O índice chega por promise: sem esperar, o primeiro desenho ainda mostra o código cru.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

  return host.innerHTML;
}

describe("RichText com figurinhas", () => {
  it("o leitor recebe o mapa das figurinhas do catálogo e do pacote (#1100)", async () => {
    await render("oi :KEKW: e :catJAM:, que orgulho 👍");

    const mapa = mapaRecebido ?? {};
    // Só o código entre dois-pontos é figurinha: o mapa não tem a chave solta, porque o leitor
    // casaria a palavra comum que também é código.
    expect(mapa[":KEKW:"]?.url).toBe(apiUrl(KEKW));
    expect(mapa[":catJAM:"]?.url).toBe(apiUrl(CATJAM));
    expect(mapa.KEKW).toBeUndefined();
    // O pacote É Nóis também vira figurinha pelo código, não só pelo emoji — e o endereço é o do
    // APP (`/emojis/...`), não o da API: no host da API esse caminho responde sem corpo, e a
    // figurinha do pacote aparecia como o texto alternativo dela ("enois_like") no meio da frase.
    expect(mapa[":enois_like:"]?.url).toBe("/emojis/enois/like.webp");
    expect(mapa[":enois_like:"]?.alt).toBe("enois_like");
    expect(mapa.inexistente).toBeUndefined();
  });

  it("a figurinha do pacote É Nóis sai do app, e não do host da API nem do CDN", async () => {
    const html = await render("oi :enois_like: tudo bem?");
    const src = /<img[^>]*src="([^"]+)"/.exec(html)?.[1];

    expect(src).toBe("/emojis/enois/like.webp");
    expect(html).not.toContain("/api/emojis/");
    // O leitor pede o endereço "original" de toda figurinha do mapa, e o resolvedor do app entende
    // caminho relativo como caminho de CDN: o pacote tem que sair como é, senão vira um endereço
    // que não tem o arquivo e a figurinha aparece só como o texto alternativo ("enois_like").
    expect(html).not.toContain("imagekit.io");
    // Sai como imagem no meio da frase, não como link nem como texto solto.
    expect(html).toContain('alt="enois_like"');
    expect(html).not.toContain("<a ");
  });

  it("desenha a figurinha no meio da frase", async () => {
    const html = await render("oi :KEKW: tudo bem?");

    expect(html).toContain(`src="${apiUrl(KEKW)}"`);
    expect(html).toContain("<p");
    expect(html).not.toContain("KEKW tudo");
  });

  it("pede a imagem ao nosso proxy, não ao CDN do provedor", async () => {
    const html = await render("aí :catJAM:");
    // O atributo sai com `&amp;` no HTML, como qualquer `&` de URL.
    const src = /<img[^>]*src="([^"]+)"/.exec(html)?.[1]?.replace(/&amp;/g, "&");

    expect(src).toBe(apiUrl(CATJAM));
    expect(html).not.toContain("cdn.frankerfacez.com");
    expect(html).not.toContain("cdn.betterttv.net");
  });

  it("mantém a pontuação em volta da figurinha", async () => {
    const html = await render("(:KEKW:)");
    const imagem = html.match(/<img[^>]*>/)?.[0];

    expect(imagem).toBeTruthy();
    expect(html).toContain(`(${imagem})`);
  });

  it("não mexe em palavra que só parece o código", async () => {
    const html = await render("o kekw minúsculo e o KEKWzão continuam texto");

    expect(html).not.toContain("<img");
    expect(html).toContain("kekw");
  });

  it("código solto colado a outra palavra continua texto, também no texto antigo (#556)", async () => {
    const novo = await render("o KEKWzão não é figurinha", "2026-11-10T12:00:00Z");
    const antigo = await render("o KEKWzão não é figurinha", "2026-10-30T12:00:00Z");

    for (const html of [novo, antigo]) {
      expect(html).not.toContain("<img");
      expect(html).toContain("KEKWzão");
    }
  });

  it("text written before the colon prefix keeps its bare-code stickers", async () => {
    const html = await render("oi KEKW", "2026-10-30T12:00:00Z");

    expect(html).toContain(`src="${apiUrl(KEKW)}"`);
  });

  it("com o índice fora do ar o texto sai com o código cru, sem erro", async () => {
    indiceFora = true;
    const html = await render("oi :KEKW:");

    expect(html).not.toContain("<img");
    expect(html).toContain("KEKW");
  });

  it("a figurinha da comunidade no texto é quadrada, e a foto no mesmo /storage/ não (#1318)", async () => {
    const html = await render("oi :dancando: ![foto](/storage/qa/media_foto/praia.png)");

    const imagens = [...html.matchAll(/<img[^>]*>/g)].map((encontrada) => encontrada[0]);
    const figurinha = imagens.find((imagem) => imagem.includes("dancando.gif"));
    const foto = imagens.find((imagem) => imagem.includes("praia.png"));
    // O mesmo caminho `/storage/` para as duas: quem separa é o mapa do texto, não o `src`.
    expect(figurinha).toBeDefined();
    expect(foto).toBeDefined();
    expect(figurinha).toContain(`class="${CLASSE_DA_FIGURINHA}"`);
    expect(foto).not.toContain(CLASSE_DA_FIGURINHA);
  });

  it("texto sem figurinha sai como sempre", async () => {
    const html = await render("só um **texto** normal");

    expect(html).not.toContain("<img");
    expect(html).toContain("<strong");
  });
});
