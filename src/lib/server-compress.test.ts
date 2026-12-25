import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import {
  COMPRESS_MIN_BYTES,
  compressResponse,
  isCompressible,
  pickEncoding,
} from "./server-compress";

function page(size = 8_000): string {
  return `<html><body>${"<p>olá mundo</p>".repeat(Math.ceil(size / 18))}</body></html>`;
}

function html(body: string, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  });
}

describe("pickEncoding", () => {
  it("prefere brotli quando o navegador aceita os dois", () => {
    expect(pickEncoding("gzip, deflate, br")).toBe("br");
    expect(pickEncoding("br;q=1, gzip;q=0.8")).toBe("br");
  });

  it("usa gzip quando brotli está fora ou vem com q menor", () => {
    expect(pickEncoding("gzip, deflate")).toBe("gzip");
    expect(pickEncoding("br;q=0.5, gzip")).toBe("gzip");
    expect(pickEncoding("br;q=0, gzip")).toBe("gzip");
  });

  it("não comprime sem Accept-Encoding nem com tudo zerado", () => {
    expect(pickEncoding(null)).toBeNull();
    expect(pickEncoding("")).toBeNull();
    expect(pickEncoding("*")).toBeNull();
    expect(pickEncoding("br;q=0, gzip;q=0")).toBeNull();
  });
});

describe("isCompressible", () => {
  it("aceita os tipos de texto do app", () => {
    expect(isCompressible("text/html; charset=utf-8")).toBe(true);
    expect(isCompressible("text/javascript")).toBe(true);
    expect(isCompressible("text/css")).toBe(true);
    expect(isCompressible("application/javascript")).toBe(true);
    expect(isCompressible("application/json")).toBe(true);
    expect(isCompressible("image/svg+xml")).toBe(true);
    expect(isCompressible("application/manifest+json")).toBe(true);
  });

  it("não mexe com binário já comprimido", () => {
    expect(isCompressible("image/webp")).toBe(false);
    expect(isCompressible("image/png")).toBe(false);
    expect(isCompressible("video/mp4")).toBe(false);
    expect(isCompressible("application/octet-stream")).toBe(false);
  });
});

describe("compressResponse", () => {
  it("comprime o HTML com brotli, acerta o content-length e marca Vary", async () => {
    const original = page();
    const response = await compressResponse(html(original), "gzip, br");
    const raw = new Uint8Array(await response.arrayBuffer());

    expect(response.headers.get("content-encoding")).toBe("br");
    expect(Number(response.headers.get("content-length"))).toBe(raw.byteLength);
    expect(raw.byteLength).toBeLessThan(original.length);
    expect(brotliDecompressSync(raw).toString("utf8")).toBe(original);
    expect(response.headers.get("vary")).toContain("Accept-Encoding");
  });

  it("usa gzip quando só ele é aceito", async () => {
    const original = page();
    const response = await compressResponse(html(original), "gzip");
    const raw = new Uint8Array(await response.arrayBuffer());

    expect(response.headers.get("content-encoding")).toBe("gzip");
    expect(gunzipSync(raw).toString("utf8")).toBe(original);
  });

  it("sem Accept-Encoding devolve o corpo intacto, mas ainda avisa Vary", async () => {
    const original = page();
    const response = await compressResponse(html(original), null);

    expect(response.headers.get("content-encoding")).toBeNull();
    expect(await response.text()).toBe(original);
    expect(response.headers.get("vary")).toContain("Accept-Encoding");
  });

  it("não comprime resposta pequena", async () => {
    const response = await compressResponse(html("<p>oi</p>"), "br");

    expect(response.headers.get("content-encoding")).toBeNull();
    expect(await response.text()).toBe("<p>oi</p>");
  });

  it("não comprime resposta que já tem Content-Encoding", async () => {
    const response = await compressResponse(html(page(), { "content-encoding": "gzip" }), "br");

    expect(response.headers.get("content-encoding")).toBe("gzip");
  });

  it("não toca em resposta binária", async () => {
    const bytes = new Uint8Array(COMPRESS_MIN_BYTES * 2).fill(7);
    const response = await compressResponse(
      new Response(bytes, { headers: { "content-type": "image/webp" } }),
      "br",
    );

    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("vary")).toBeNull();
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it("preserva os demais cabeçalhos da resposta (CSP, cache)", async () => {
    const response = await compressResponse(
      html(page(), {
        "content-security-policy": "default-src 'self'",
        "cache-control": "no-store",
      }),
      "br",
    );

    expect(response.headers.get("content-security-policy")).toBe("default-src 'self'");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("compacta chunks JS grandes do bundle", async () => {
    const source = `export const a = ${JSON.stringify("x".repeat(30_000))};\n`;
    const response = await compressResponse(
      new Response(source, { headers: { "content-type": "text/javascript; charset=utf-8" } }),
      "br",
    );
    const raw = new Uint8Array(await response.arrayBuffer());

    expect(response.headers.get("content-encoding")).toBe("br");
    expect(raw.byteLength).toBeLessThan(source.length / 4);
    expect(brotliDecompressSync(raw).toString("utf8")).toBe(source);
  });
});
