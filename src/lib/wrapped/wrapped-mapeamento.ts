import type { WrappedResposta } from "@/types/application/wrapped/wrapped-resposta";
import type { WrappedRetrospectiva as ApiRetrospectiva } from "@/types/application/wrapped/wrapped-retrospectiva";
import type { WrappedVitrine } from "@/types/components/wrapped/wrapped-vitrine";
import type {
  WrappedRetrospectiva as DsRetrospectiva,
  WrappedEstado,
} from "@rede-enois/design-system/domain";

import { partesDaData } from "@/lib/date/format";

/**
 * O ano da retrospectiva: o ano corrente no fuso do app. Em dezembro o servidor processa o próprio
 * ano, com a contagem cheia até 31/12 — então quem abre em 1º de dezembro vê os dias vividos, e quem
 * abre depois da virada (até 1º de janeiro) vê o ano inteiro, desde que ainda não processado.
 */
export function anoDoWrapped(agora: Date = new Date()): number {
  return partesDaData(agora)?.ano ?? agora.getFullYear();
}

/** O ano corrente do app, para as chaves de consulta e o convite de dezembro. */
export const WRAPPED_ANO = anoDoWrapped();

/** O estado da casca da página (carregando, sem dados, ainda não pronta, fora da janela, erro). */
export function paraEstadoDaPagina(resposta: WrappedResposta | undefined): WrappedEstado {
  if (!resposta) return { kind: "loading" };
  switch (resposta.status) {
    case "READY":
      return resposta.retrospectiva
        ? {
            kind: "ready",
            retrospectiva: mapearParaDS(resposta.retrospectiva),
          }
        : { kind: "sem-dados" };
    case "NAO_ELEGIVEL":
      return { kind: "sem-dados" };
    case "NOT_READY":
      return { kind: "nao-pronta" };
    case "FORA_DA_JANELA":
    case "NOT_FOUND":
      return { kind: "fora-da-janela" };
  }
}

/** A resposta crua vira a vitrine das telas; `null` quando ainda não há retrospectiva pronta. */
export function retrospectivaDa(resposta: WrappedResposta | undefined): ApiRetrospectiva | null {
  return resposta?.status === "READY" ? resposta.retrospectiva : null;
}

/**
 * A retrospectiva no formato do DS: a página usa as telas do app, e o DS só precisa do estado
 * "ready" para a casca (e para as mensagens que ele já tem). As seções com link viram vazias aqui
 * — as telas do app desenham os links a partir da vitrine.
 */
function mapearParaDS(r: ApiRetrospectiva): DsRetrospectiva {
  return {
    ano: r.ano,
    dadosInsuficientes: r.dadosInsuficientes,
    metricas: paraMetricas(r),
    assuntosPublicados: r.assuntosPublicados,
    assuntosComentados: r.assuntosComentados,
    publicacoesMarcantes: [],
    tretas: [],
    interacoes: [],
    ritmo: {
      diaSemanaMaisAtivo: r.ritmo.diaSemanaMaisAtivo,
      horaMaisAtiva: r.ritmo.horaMaisAtiva,
      mesMaisAtivo: r.ritmo.mesMaisAtivo,
      porMes: r.ritmo.porMes,
      porDiaSemana: r.ritmo.porDiaSemana,
      porHora: r.ritmo.porHora,
      comportamento: r.ritmo.comportamento,
    },
    perfil: {
      principal: r.perfil.principal,
      caracteristicas: r.perfil.caracteristicas,
    },
    impacto: r.impacto,
    comunidades: r.comunidades.map((c) => ({
      communityId: c.communityId,
      nome: c.nome,
      href: `/comunidades/${c.communityId}`,
      publicacoes: c.publicacoes,
    })),
    encerramento: r.encerramento,
  };
}

function paraMetricas(r: ApiRetrospectiva): WrappedVitrine["metricas"] {
  return {
    publicacoes: r.metricas.publicacoes,
    comentarios: r.metricas.comentariosProprios,
    interacoesFeitas:
      r.metricas.reacoesFeitas +
      r.metricas.comentariosFeitos +
      r.metricas.compartilhamentosFeitos +
      r.metricas.repostsFeitos +
      r.metricas.votosFeitos +
      r.metricas.salvos,
    interacoesRecebidas:
      r.metricas.reacoesRecebidas +
      r.metricas.comentariosRecebidos +
      r.metricas.compartilhamentosRecebidos +
      r.metricas.repostsRecebidos,
    comunidades: r.metricas.comunidadesParticipadas,
    diasAtivos: r.metricas.diasAtivos,
    mesMaisAtivo: r.metricas.mesMaisAtivo,
  };
}

/** A retrospectiva traduzida para as telas: o estado do DS segue valendo para a casca da página. */
export function paraVitrine(r: ApiRetrospectiva | null): WrappedVitrine | null {
  if (!r) return null;
  const anos = r.anoAtivo;
  return {
    ano: r.ano,
    dadosInsuficientes: r.dadosInsuficientes,
    metricas: paraMetricas(r),
    assuntosPublicados: r.assuntosPublicados,
    assuntosComentados: r.assuntosComentados,
    marcantes: r.publicacoesMarcantes.map((p) => ({
      id: p.id,
      href: `/post/${p.id}`,
      autor: p.autorNome ?? p.autorUsername ?? "",
      autorHref: p.autorUsername ? `/perfil/${p.autorUsername}` : null,
      trecho: p.trecho,
      metrica: p.metrica,
      propria: p.motivo === "PROPRIA_ENGAJADA",
    })),
    tretas: r.tretas.map((t) => ({
      publicacaoId: t.publicacaoId,
      href: `/post/${t.publicacaoId}`,
      comentarios: t.comentarios,
      diasDistintos: t.diasDistintos,
      duracaoDias: t.duracaoDias,
      trecho: t.trecho,
    })),
    interacoes: r.interacoes.map((i) => ({
      userId: i.userId,
      href: `/perfil/${i.username}`,
      nome: i.nome || i.username,
      vezes: i.vezes,
      tipo: i.tipo,
    })),
    ritmo: {
      diaSemanaMaisAtivo: r.ritmo.diaSemanaMaisAtivo,
      horaMaisAtiva: r.ritmo.horaMaisAtiva,
      mesMaisAtivo: r.ritmo.mesMaisAtivo,
      porMes: r.ritmo.porMes,
      porDiaSemana: r.ritmo.porDiaSemana,
      porHora: r.ritmo.porHora,
      porTrimestre: r.ritmo.comportamento.porTrimestre,
      sentido: r.ritmo.comportamento.sentido,
    },
    porMesDaConta: r.porMesDaConta,
    anoAtivo: {
      diasAtivos: anos.diasAtivos,
      maiorDia: anos.maiorDia,
      porDia: anos.porDia,
    },
    perfil: r.perfil.caracteristicas.map((c) => ({ chave: c.chave, motivo: c.motivo })),
    principal: r.perfil.principal,
    impacto: r.impacto,
    comunidades: r.comunidades.map((c) => ({
      communityId: c.communityId,
      nome: c.nome,
      href: `/comunidades/${c.communityId}`,
      publicacoes: c.publicacoes,
    })),
    encerramento: r.encerramento,
  };
}

/** O texto curto do card compartilhado: só fatos da retrospectiva (tema principal), sem dado privado. */
export function textoCompartilhado(vitrine: WrappedVitrine | null, nome: string): string {
  const tema = topAssunto(vitrine);
  const ano = vitrine?.ano ?? anoDoWrapped();
  const base = `${nome}, esse foi o meu ${ano} no Énóis!`;
  return tema ? `${base} Meu maior assunto foi ${tema}.` : base;
}

export function topAssunto(vitrine: WrappedVitrine | null): string | null {
  if (!vitrine || vitrine.assuntosPublicados.length === 0) return null;
  return vitrine.assuntosPublicados[0].expressao;
}
