import type { ExperienciasAchievementsResponse } from "@/types/experiencias/experiencias-achievements-response";
import type { ExperienciasGameId } from "@/types/experiencias/experiencias-game-id";
import type { ExperienciasLojaCatalogo } from "@/types/experiencias/experiencias-loja-catalogo";
import type { ExperienciasLojaCompra } from "@/types/experiencias/experiencias-loja-compra";
import type { ExperienciasLojaMinhas } from "@/types/experiencias/experiencias-loja-minhas";
import type { ExperienciasMinaResgate } from "@/types/experiencias/experiencias-mina-resgate";
import type { ExperienciasProfileResponse } from "@/types/experiencias/experiencias-profile-response";
import type { ExperienciasRankingResponse } from "@/types/experiencias/experiencias-ranking-response";
import type { ExperienciasResultRequest } from "@/types/experiencias/experiencias-result-request";
import type { ExperienciasResultResponse } from "@/types/experiencias/experiencias-result-response";
import type { ExperienciasRulesResponse } from "@/types/experiencias/experiencias-rules-response";
import type { ExperienciasRunStartResponse } from "@/types/experiencias/experiencias-run-start-response";
import type { ExperienciasTavernaResgate } from "@/types/experiencias/experiencias-taverna-resgate";
import type {
  MinaMarcoId,
  MinaMelhoriaId,
  MinaState,
  TavernaFuncionarioId,
  TavernaMelhoriaId,
  TavernaObjetivoId,
  TavernaState,
} from "@rede-enois/design-system/domain";

import { api } from "../api-client";

export const experienciasApi = {
  /** Regras publicadas pelo servidor: meta, prêmio do dia e limites da partida. */
  rules: () => api.get<ExperienciasRulesResponse>("/experiencias/regras"),
  /** Abre a rodada no servidor: id e horário oficiais para validar o resultado. */
  startRun: (game: ExperienciasGameId) =>
    api.post<ExperienciasRunStartResponse>("/experiencias/rodada", { game }),
  /** Envia o resultado da partida; o servidor valida e decide a faísca diária. */
  submitResult: (body: ExperienciasResultRequest) =>
    api.post<ExperienciasResultResponse>("/experiencias/resultado", body),
  /** Ranking público do jogo (top validado pelo servidor). */
  ranking: (game: ExperienciasGameId) =>
    api.get<ExperienciasRankingResponse>(`/experiencias/ranking?game=${encodeURIComponent(game)}`),
  /** Sequência diária e recorde/posição pessoal por jogo (sessão obrigatória). */
  profile: () => api.get<ExperienciasProfileResponse>("/experiencias/perfil"),
  /** Conquistas compartilhadas e estado de cada uma para a pessoa (sessão obrigatória). */
  achievements: () => api.get<ExperienciasAchievementsResponse>("/experiencias/conquistas"),
  /** Loja cosmética dos jogos persistentes: catálogo, posse e compra na carteira oficial. */
  loja: {
    catalog: () => api.get<ExperienciasLojaCatalogo>("/experiencias/loja/cosmeticos"),
    owned: () => api.get<ExperienciasLojaMinhas>("/experiencias/loja/cosmeticos/minhas"),
    buy: (itemId: string) =>
      api.post<ExperienciasLojaCompra>(
        `/experiencias/loja/cosmeticos/${encodeURIComponent(itemId)}/comprar`,
      ),
  },
  /** Mina Infinita (jogo persistente): estado, cliques, chefes, melhorias e marcos. */
  mina: {
    state: () => api.get<MinaState>("/experiencias/mina"),
    mine: (expectedVersion: number, cliques: number) =>
      api.post<MinaState>("/experiencias/mina/minerar", { expectedVersion, cliques }),
    hitBoss: (expectedVersion: number, cliques: number) =>
      api.post<MinaState>("/experiencias/mina/golpear", { expectedVersion, cliques }),
    improve: (expectedVersion: number, melhoriaId: MinaMelhoriaId) =>
      api.post<MinaState>("/experiencias/mina/melhorar", { expectedVersion, melhoriaId }),
    dig: (expectedVersion: number) =>
      api.post<MinaState>("/experiencias/mina/escavar", { expectedVersion }),
    claim: (expectedVersion: number, marcoId: MinaMarcoId) =>
      api.post<ExperienciasMinaResgate>("/experiencias/mina/resgatar", {
        expectedVersion,
        marcoId,
      }),
  },
  /** Taverna Idle (jogo persistente): estado autoritativo, ações e resgate de objetivos. */
  taverna: {
    state: () => api.get<TavernaState>("/experiencias/taverna"),
    improve: (expectedVersion: number, melhoriaId: TavernaMelhoriaId) =>
      api.post<TavernaState>("/experiencias/taverna/melhorar", { expectedVersion, melhoriaId }),
    hire: (expectedVersion: number, funcionarioId: TavernaFuncionarioId) =>
      api.post<TavernaState>("/experiencias/taverna/contratar", {
        expectedVersion,
        funcionarioId,
      }),
    claim: (expectedVersion: number, objetivoId: TavernaObjetivoId) =>
      api.post<ExperienciasTavernaResgate>("/experiencias/taverna/resgatar", {
        expectedVersion,
        objetivoId,
      }),
  },
};
