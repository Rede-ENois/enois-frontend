import type { ExperienciasAchievementsResponse } from "@/types/experiencias/experiencias-achievements-response";
import type { ExperienciasCronicasResgateEmissao } from "@/types/experiencias/experiencias-cronicas-resgate-emissao";
import type { ExperienciasCronicasResgateMissao } from "@/types/experiencias/experiencias-cronicas-resgate-missao";
import type { ExperienciasFortalezaOndaResultado } from "@/types/experiencias/experiencias-fortaleza-onda-resultado";
import type { ExperienciasFortalezaResgate } from "@/types/experiencias/experiencias-fortaleza-resgate";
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
  CronicasAcao,
  CronicasAtributoId,
  CronicasClasseId,
  CronicasConquistaId,
  CronicasItemId,
  CronicasMissaoId,
  CronicasReceitaId,
  CronicasSlotId,
  CronicasState,
  CronicasZonaId,
  FortalezaConquistaId,
  FortalezaDificuldadeId,
  FortalezaEspecializacaoId,
  FortalezaMapaId,
  FortalezaRanking,
  FortalezaState,
  FortalezaTorreId,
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
  /** Crônicas de Énóis (RPG persistente): estado, classes, combate por turnos, forja e resgates. */
  cronicas: {
    state: () => api.get<CronicasState>("/experiencias/cronicas"),
    start: (expectedVersion: number, classe: CronicasClasseId) =>
      api.post<CronicasState>("/experiencias/cronicas/iniciar", { expectedVersion, classe }),
    spendAttribute: (expectedVersion: number, atributo: CronicasAtributoId) =>
      api.post<CronicasState>("/experiencias/cronicas/atributo", { expectedVersion, atributo }),
    startExpedition: (
      expectedVersion: number,
      zona: CronicasZonaId,
      apostaOuro: number,
      confirmarRisco: boolean,
    ) =>
      api.post<CronicasState>("/experiencias/cronicas/expedicao/iniciar", {
        expectedVersion,
        zona,
        apostaOuro,
        confirmarRisco,
      }),
    action: (expectedVersion: number, acao: CronicasAcao, itemId?: CronicasItemId) =>
      api.post<CronicasState>(
        "/experiencias/cronicas/acao",
        itemId ? { expectedVersion, acao, itemId } : { expectedVersion, acao },
      ),
    rest: (expectedVersion: number) =>
      api.post<CronicasState>("/experiencias/cronicas/descansar", { expectedVersion }),
    equip: (expectedVersion: number, itemId: CronicasItemId) =>
      api.post<CronicasState>("/experiencias/cronicas/equipar", { expectedVersion, itemId }),
    unequip: (expectedVersion: number, slot: CronicasSlotId) =>
      api.post<CronicasState>("/experiencias/cronicas/desequipar", { expectedVersion, slot }),
    buy: (expectedVersion: number, itemId: CronicasItemId) =>
      api.post<CronicasState>("/experiencias/cronicas/loja/comprar", { expectedVersion, itemId }),
    craft: (expectedVersion: number, receitaId: CronicasReceitaId) =>
      api.post<CronicasState>("/experiencias/cronicas/forjar", { expectedVersion, receitaId }),
    claimMission: (expectedVersion: number, missaoId: CronicasMissaoId) =>
      api.post<ExperienciasCronicasResgateMissao>("/experiencias/cronicas/missao/resgatar", {
        expectedVersion,
        missaoId,
      }),
    claimAchievement: (expectedVersion: number, conquistaId: CronicasConquistaId) =>
      api.post<ExperienciasCronicasResgateEmissao>("/experiencias/cronicas/conquista/resgatar", {
        expectedVersion,
        conquistaId,
      }),
    claimDaily: (expectedVersion: number) =>
      api.post<ExperienciasCronicasResgateEmissao>("/experiencias/cronicas/diaria/resgatar", {
        expectedVersion,
      }),
  },
  /** Última Fortaleza (tower defense persistente): partidas, torres, ondas, desafio e ranking. */
  fortaleza: {
    state: () => api.get<FortalezaState>("/experiencias/fortaleza"),
    start: (expectedVersion: number, mapa: FortalezaMapaId, dificuldade: FortalezaDificuldadeId) =>
      api.post<FortalezaState>("/experiencias/fortaleza/partida", {
        expectedVersion,
        mapa,
        dificuldade,
      }),
    startChallenge: (expectedVersion: number, entradaFaiscas: 0 | 1, confirmarEntrada: boolean) =>
      api.post<FortalezaState>("/experiencias/fortaleza/desafio/iniciar", {
        expectedVersion,
        entradaFaiscas,
        confirmarEntrada,
      }),
    startWave: (expectedVersion: number) =>
      api.post<ExperienciasFortalezaOndaResultado>("/experiencias/fortaleza/onda/iniciar", {
        expectedVersion,
      }),
    buildTower: (expectedVersion: number, tipo: FortalezaTorreId, x: number, y: number) =>
      api.post<FortalezaState>("/experiencias/fortaleza/torre", { expectedVersion, tipo, x, y }),
    upgradeTower: (expectedVersion: number, torreId: number) =>
      api.post<FortalezaState>("/experiencias/fortaleza/torre/melhorar", {
        expectedVersion,
        torreId,
      }),
    specializeTower: (
      expectedVersion: number,
      torreId: number,
      especializacao: FortalezaEspecializacaoId,
    ) =>
      api.post<FortalezaState>("/experiencias/fortaleza/torre/especializar", {
        expectedVersion,
        torreId,
        especializacao,
      }),
    sellTower: (expectedVersion: number, torreId: number) =>
      api.post<FortalezaState>("/experiencias/fortaleza/torre/vender", {
        expectedVersion,
        torreId,
      }),
    abandon: (expectedVersion: number) =>
      api.post<FortalezaState>("/experiencias/fortaleza/abandonar", { expectedVersion }),
    claimAchievement: (expectedVersion: number, conquistaId: FortalezaConquistaId) =>
      api.post<ExperienciasFortalezaResgate>("/experiencias/fortaleza/conquista/resgatar", {
        expectedVersion,
        conquistaId,
      }),
    claimChallenge: (expectedVersion: number) =>
      api.post<ExperienciasFortalezaResgate>("/experiencias/fortaleza/desafio/resgatar", {
        expectedVersion,
      }),
    ranking: (mapa: FortalezaMapaId, dificuldade: FortalezaDificuldadeId) =>
      api.get<FortalezaRanking>(
        `/experiencias/fortaleza/ranking?mapa=${encodeURIComponent(mapa)}&dificuldade=${encodeURIComponent(dificuldade)}`,
      ),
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
