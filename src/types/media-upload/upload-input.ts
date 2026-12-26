import type { UploadPhase } from "./upload-phase.js";

export type UploadInput = {
  file: File;
  purpose?: string;
  /** Identidade do anexo no compositor: é por ela que a pílula lê o envio daquele arquivo. */
  attachment?: string;
  /** Observa as fases do envio sem mudar o contrato de retorno. */
  onPhase?: (phase: UploadPhase) => void;
};
