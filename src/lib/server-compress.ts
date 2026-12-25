import type { AcceptedEncoding } from "@/types/server/accepted-encoding";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

/**
 * Compressão das respostas do SSR (HTML, chunks do bundle, CSS, JSON).
 *
 * A borda de produção (`enois-traefik`) entrega o que o Node responder sem o nginx que comprime
 * na homologação. Sem isto, o HTML do app (≈67 KB) e cada chunk do bundle viajam crus — o chunk
 * de entrada sozinho tem ≈540 KB, e os 138 `modulepreload` somam ≈2,2 MB. O brotli corta o HTML
 * a ≈13 KB e o chunk de entrada a ≈149 KB.
 *
 * Só comprime o que o navegador pediu, só tipos de texto, só acima de um piso (arquivo pequeno
 * não ganha nada) e nunca por cima de resposta que já tem `Content-Encoding`. `Vary:
 * Accept-Encoding` entra sempre que a resposta é candidata, para um cache intermediário não
 * servir a versão comprimida a quem não a aceita.
 */
export const COMPRESS_MIN_BYTES = 1024;

const COMPRESSIBLE_TYPES = [
  "text/",
  "application/javascript",
  "application/json",
  "application/xml",
  "application/rss+xml",
  "application/atom+xml",
  "application/xhtml+xml",
  "image/svg+xml",
  "application/manifest+json",
];

export function isCompressible(contentType: string): boolean {
  const type = (contentType.split(";")[0] ?? "").trim().toLowerCase();
  return COMPRESSIBLE_TYPES.some((prefix) => type.startsWith(prefix));
}

/** O encoding escolhido: brotli quando o navegador aceita, gzip como reserva; `null` sem suporte. */
export function pickEncoding(acceptEncoding: string | null): AcceptedEncoding {
  if (!acceptEncoding) return null;
  let br = -1;
  let gzipQ = -1;
  for (const part of acceptEncoding.split(",")) {
    const [rawName, ...params] = part.trim().split(";");
    const name = rawName.trim().toLowerCase();
    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().split("=");
      if (key?.trim().toLowerCase() === "q") q = Number.parseFloat(value ?? "0");
    }
    if (Number.isNaN(q) || q <= 0) continue;
    if (name === "br") br = q;
    else if (name === "gzip") gzipQ = q;
  }
  if (br <= 0 && gzipQ <= 0) return null;
  return br >= gzipQ ? "br" : "gzip";
}

function encode(body: Uint8Array, encoding: "br" | "gzip"): Promise<Buffer> {
  if (encoding === "br") {
    return brotliAsync(body, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 4,
        [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
      },
    });
  }
  return gzipAsync(body, { level: 6 });
}

/**
 * Devolve a resposta comprimida quando é o caso; a mesma resposta, intacta, quando não é.
 *
 * O `Vary` é decidido antes de tudo: mesmo uma resposta que não vai ser comprimida desta vez
 * (pequena, sem `Accept-Encoding`) pode ser servida comprimida a outro visitante, e um cache no
 * meio do caminho precisa saber disso.
 */
export async function compressResponse(
  response: Response,
  acceptEncoding: string | null,
): Promise<Response> {
  const headers = new Headers(response.headers);
  const contentType = headers.get("content-type") ?? "";
  const hasBody = response.body !== null && response.status !== 204 && response.status !== 304;
  if (!hasBody || !isCompressible(contentType)) return response;

  headers.append("vary", "Accept-Encoding");
  const encoding = pickEncoding(acceptEncoding);
  if (!encoding || headers.has("content-encoding")) {
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  // A resposta é lida inteira para caber num buffer só: o servidor de estáticos já entregou o
  // arquivo (o corpo vem da memória), e o HTML do SSR é um stream curto.
  const body = new Uint8Array(await response.arrayBuffer());
  if (body.byteLength < COMPRESS_MIN_BYTES) {
    headers.set("content-length", String(body.byteLength));
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
  const encoded = await encode(body, encoding);
  headers.set("content-encoding", encoding);
  headers.set("content-length", String(encoded.byteLength));
  return new Response(new Uint8Array(encoded), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
