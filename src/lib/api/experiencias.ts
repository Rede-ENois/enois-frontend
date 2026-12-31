import type { ExperienciasResultRequest } from "@/types/experiencias/experiencias-result-request";
import type { ExperienciasResultResponse } from "@/types/experiencias/experiencias-result-response";
import type { ExperienciasRulesResponse } from "@/types/experiencias/experiencias-rules-response";

import { api } from "../api-client";

export const experienciasApi = {
  /** Regras publicadas pelo servidor: meta, prêmio do dia e limites da partida. */
  rules: () => api.get<ExperienciasRulesResponse>("/experiencias/regras"),
  /** Envia o resultado da partida; o servidor valida e decide a faísca diária. */
  submitResult: (body: ExperienciasResultRequest) =>
    api.post<ExperienciasResultResponse>("/experiencias/resultado", body),
};
