import type { BrowserTaskKind } from "./browser-task-kind";

/** Resultado tipado de uma tarefa; só o formato descrito aqui é aceito de volta do worker. */
export type BrowserTaskResult = {
  kind: BrowserTaskKind;
  digestBase64Url: string;
  byteLength: number;
};
