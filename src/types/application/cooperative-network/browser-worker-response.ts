import type { BrowserTaskResult } from "./browser-task-result";
import type { BrowserWorkerErrorCode } from "./browser-worker-error-code";

/** Mensagem worker → main (protocolo 1): resultado tipado ou erro com código fechado. */
export type BrowserWorkerResponse =
  | {
      protocol: 1;
      type: "result";
      jobId: string;
      result: BrowserTaskResult;
    }
  | {
      protocol: 1;
      type: "error";
      jobId: string;
      code: BrowserWorkerErrorCode;
    };
