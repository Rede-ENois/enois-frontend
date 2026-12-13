import type { PdfDocumentLike } from "@/types/pdf/pdf-document-like";

import { apiUrl } from "@/lib/api-client";

function isAppStorageUrl(url: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const parsed = new URL(url, window.location.href);
    const apiOrigin = new URL(apiUrl("/"), window.location.href).origin;
    return (
      parsed.origin === apiOrigin ||
      parsed.origin === window.location.origin ||
      parsed.pathname.startsWith("/api/storage/")
    );
  } catch {
    return false;
  }
}

/**
 * Carrega um documento PDF com a build legacy do pdfjs-dist (compatível com mobile e desktop).
 * Quando `file` é informado (prévia local no compositor), lê os bytes direto de `File` para
 * evitar `fetch(blob:...)` bloqueado por `connect-src` na CSP.
 */
export async function loadPdfDocument(url: string, file?: File): Promise<PdfDocumentLike> {
  const fetchInit: RequestInit | undefined = isAppStorageUrl(url)
    ? { credentials: "include" }
    : undefined;
  const [pdfjs, workerMod, data] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
    file
      ? file.arrayBuffer().then((buf) => new Uint8Array(buf))
      : fetch(url, fetchInit).then(async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return new Uint8Array(await response.arrayBuffer());
        }),
  ]);
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  }
  const task = pdfjs.getDocument({ data });
  return (await task.promise) as unknown as PdfDocumentLike;
}
