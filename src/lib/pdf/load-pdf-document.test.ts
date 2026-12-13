// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadPdfDocument } from "./load-pdf-document";

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({ numPages: 1, getPage: vi.fn() }),
  })),
}));

vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => ({
  default: "/mock-worker.mjs",
}));

describe("loadPdfDocument", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("envia credentials include ao buscar PDF do storage do app", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new Uint8Array([37, 80, 68, 70]).buffer),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await loadPdfDocument("https://enois-api-qa.b7cloud.tech/api/storage/qa/media_1/file.pdf");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://enois-api-qa.b7cloud.tech/api/storage/qa/media_1/file.pdf",
      { credentials: "include" },
    );
  });

  it("nao envia credentials include para URLs externas arbitrarias", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new Uint8Array([37, 80, 68, 70]).buffer),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await loadPdfDocument("https://cdn.terceiro.example/documento.pdf");

    expect(fetchMock).toHaveBeenCalledWith("https://cdn.terceiro.example/documento.pdf", undefined);
  });
});
