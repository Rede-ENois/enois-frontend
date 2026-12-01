import type { WrappedResposta } from "@/types/application/wrapped/wrapped-resposta";
import type { WrappedRetrospectiva } from "@/types/application/wrapped/wrapped-retrospectiva";
import { describe, expect, it } from "vitest";

import { paraEstadoDaPagina, paraVitrine, textoCompartilhado } from "./wrapped-mapeamento";

/**
 * A tradução da resposta do backend para os estados e view models do design system. O backend
 * entrega tudo calculado; este teste prende a tradução — principalmente o que NÃO pode acontecer:
 * status sem retrospectiva nunca vira uma retrospectiva vazia, e o texto compartilhado não carrega
 * dado privado.
 */

const base: WrappedRetrospectiva = {
  ano: 2026,
  versaoAlgoritmo: 1,
  dadosInsuficientes: false,
  metricas: {
    publicacoes: 3,
    comentariosProprios: 4,
    reacoesRecebidas: 10,
    comentariosRecebidos: 2,
    compartilhamentosRecebidos: 1,
    repostsRecebidos: 0,
    reacoesFeitas: 20,
    comentariosFeitos: 5,
    compartilhamentosFeitos: 1,
    repostsFeitos: 0,
    votosFeitos: 0,
    salvos: 0,
    comunidadesParticipadas: 2,
    diasAtivos: 30,
    mesMaisAtivo: 4,
  },
  assuntosPublicados: [{ expressao: "rust", ocorrencias: 4 }],
  assuntosComentados: [],
  publicacoesMarcantes: [
    {
      id: "p1",
      autorId: "u1",
      autorUsername: "ana",
      autorNome: "Ana",
      trecho: "texto público",
      motivo: "PROPRIA_ENGAJADA",
      metrica: 13,
      dataIso: "2026-05-01",
    },
  ],
  tretas: [],
  interacoes: [],
  ritmo: {
    diaSemanaMaisAtivo: 1,
    horaMaisAtiva: 9,
    mesMaisAtivo: 4,
    porMes: Array.from({ length: 12 }, () => 0),
    porDiaSemana: Array.from({ length: 7 }, () => 0),
    porHora: Array.from({ length: 24 }, () => 0),
    comportamento: { porTrimestre: [1, 1, 1, 1], sentido: "ESTAVEL" },
  },
  perfil: { principal: "CRIADOR", caracteristicas: [] },
  impacto: {
    publicacoesComConversa: 1,
    comentariosComReacao: 0,
    interacoesRecebidas: 13,
    comunidades: 2,
    credibilidade: 500,
  },
  comunidades: [],
  porMesDaConta: Array.from({ length: 12 }, (_, i) =>
    i === 3
      ? { total: 2, publicacoes: 1, comentarios: 0, recebidas: 1, feitas: 0 }
      : { total: 0, publicacoes: 0, comentarios: 0, recebidas: 0, feitas: 0 },
  ),
  anoAtivo: { diasAtivos: 2, maiorDia: 1, porDia: [0, 1, 1] },
  encerramento: { temaPrincipal: "rust", caracteristica: "CRIADOR", estatistica: null },
};

const resposta = (
  status: WrappedResposta["status"],
  r: WrappedRetrospectiva | null,
): WrappedResposta => ({
  status,
  retrospectiva: r,
  dadosInsuficientes: r ? r.dadosInsuficientes : null,
});

describe("wrapped-mapeamento", () => {
  it("sem resposta é carregando", () => {
    expect(paraEstadoDaPagina(undefined)).toEqual({ kind: "loading" });
  });

  it("FORA_DA_JANELA e NOT_FOUND nunca viram retrospectiva", () => {
    expect(paraEstadoDaPagina(resposta("FORA_DA_JANELA", null))).toEqual({
      kind: "fora-da-janela",
    });
    expect(paraEstadoDaPagina(resposta("NOT_FOUND", null))).toEqual({ kind: "fora-da-janela" });
  });

  it("NOT_READY e NAO_ELEGIVEL não fabricam dada", () => {
    expect(paraEstadoDaPagina(resposta("NOT_READY", null))).toEqual({ kind: "nao-pronta" });
    expect(paraEstadoDaPagina(resposta("NAO_ELEGIVEL", null))).toEqual({ kind: "sem-dados" });
  });

  it("READY monta a vitrine com os links do app", () => {
    const vitrine = paraVitrine(base);
    expect(vitrine).not.toBeNull();
    if (!vitrine) return;
    expect(vitrine.metricas.interacoesRecebidas).toBe(13);
    expect(vitrine.marcantes[0].href).toBe("/post/p1");
    expect(vitrine.marcantes[0].autorHref).toBe("/perfil/ana");
    expect(vitrine.marcantes[0].propria).toBe(true);
    expect(vitrine.porMesDaConta[3].total).toBe(2);
    expect(vitrine.anoAtivo.diasAtivos).toBe(2);
    expect(vitrine.ritmo.sentido).toBe("ESTAVEL");
    expect(vitrine.ritmo.porTrimestre).toEqual([1, 1, 1, 1]);
  });

  it("a resposta que não está pronta não vira vitrine", () => {
    expect(paraVitrine(null)).toBeNull();
  });

  it("o texto compartilhado usa o tema, nunca conteúdo privado", () => {
    const texto = textoCompartilhado(paraVitrine(base), "Ana");
    expect(texto).toContain("Ana");
    expect(texto).toContain("rust");
    expect(texto).not.toContain("texto público");
  });

  it("sem retrospectiva o texto é neutro, sem quebrar", () => {
    expect(textoCompartilhado(null, "Ana")).toContain("Ana");
  });
});
