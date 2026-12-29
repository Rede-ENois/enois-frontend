/** Fase local do runtime de participação do navegador na rede cooperativa. */
export type BrowserRuntimePhase =
  "initializing" | "unsupported" | "inactive" | "activating" | "active" | "revoked" | "error";
