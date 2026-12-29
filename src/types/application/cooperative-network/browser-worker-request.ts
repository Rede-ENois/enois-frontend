import type { BrowserTaskKind } from "./browser-task-kind";
import type { BrowserTaskPayload } from "./browser-task-payload";

/** Mensagem main → worker (protocolo 1). O worker só aceita este contrato fechado. */
export type BrowserWorkerRequest = {
  protocol: 1;
  type: "execute";
  jobId: string;
  kind: BrowserTaskKind;
  payload: BrowserTaskPayload;
  cpuMs: number;
};
