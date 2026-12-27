/** Fase observável do envio de um anexo, usada para alimentar a pipeline de estados. */
export type UploadPhase = "preparing" | "uploading" | "reviewing";
