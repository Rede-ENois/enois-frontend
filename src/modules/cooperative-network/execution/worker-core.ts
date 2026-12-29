import type { BrowserWorkerResponse } from "@/types/application/cooperative-network/browser-worker-response";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { sha256Base64Url } from "./sha256";
import { decodeTaskPayload, validateWorkerRequest } from "./task-contract";

function errorResponse(
  jobId: string,
  code: "TASK_KIND_UNSUPPORTED" | "TASK_PAYLOAD_INVALID" | "CPU_LIMIT" | "WORKER_FAILED",
): BrowserWorkerResponse {
  return { protocol: 1, type: "error", jobId, code };
}

/**
 * Núcleo do worker dedicado, sem DOM e sem rede. Recebe uma única mensagem `execute` do protocolo
 * 1, valida tudo de novo (tipo na allowlist, payload fechado, CPU) e devolve resultado tipado ou
 * erro de código fechado. Nunca avalia texto, nunca carrega script remoto, nunca importa código.
 *
 * <p>As dependências são injetáveis para teste; em produção usa `Date.now` e WebCrypto SHA-256.</p>
 */
export async function executeWorkerRequest(
  raw: unknown,
  options: {
    now?: () => number;
    digest?: (bytes: Uint8Array<ArrayBuffer>) => Promise<string>;
  } = {},
): Promise<BrowserWorkerResponse | null> {
  const jobId =
    raw && typeof raw === "object" && "jobId" in raw && typeof raw.jobId === "string"
      ? raw.jobId
      : "";
  if (!jobId) return null;
  const now = options.now ?? (() => Date.now());
  const digest = options.digest ?? sha256Base64Url;
  try {
    const request = validateWorkerRequest(raw);
    const startedAt = now();
    const decoded = decodeTaskPayload(request.payload);
    const digestBase64Url = await digest(decoded.bytes);
    if (now() - startedAt > request.cpuMs) {
      return errorResponse(request.jobId, "CPU_LIMIT");
    }
    return {
      protocol: 1,
      type: "result",
      jobId: request.jobId,
      result: {
        kind: request.kind,
        digestBase64Url,
        byteLength: decoded.payloadBytes,
      },
    };
  } catch (error) {
    if (error instanceof CooperativeNetworkError) {
      if (error.code === "TASK_KIND_UNSUPPORTED") {
        return errorResponse(jobId, "TASK_KIND_UNSUPPORTED");
      }
      if (error.code === "TASK_PAYLOAD_INVALID" || error.code === "TASK_TOO_LARGE") {
        return errorResponse(jobId, "TASK_PAYLOAD_INVALID");
      }
    }
    return errorResponse(jobId, "WORKER_FAILED");
  }
}
