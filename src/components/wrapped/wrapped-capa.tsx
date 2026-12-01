import { createElement as h } from "react";

import { texts } from "@/texts";
import type { WrappedVitrine } from "@/types/components/wrapped/wrapped-vitrine";

import {
  DIAS_SEMANA,
  DIAS_SEMANA_ORDEM,
  MESES,
  MESES_CURTOS,
  posicaoNoGrafico,
} from "@/lib/wrapped/rotulos";
import { numero } from "@/lib/wrapped/series";

import {
  BarrasEmpilhadas,
  BarrasSimples,
  Legenda,
  MapaDoAno,
  Metrica,
  caixa,
  etiqueta,
  frase,
  subtitulo,
  tela,
  texto,
  titulo,
} from "./pecas-telas";

/**
 * A capa do Wrapped: o card bento do "meu ano", com o número grande do ano, os blocos de métrica,
 * o gráfico dos meses (empilhado, como o "commits by weekday" do print), os dias da semana, o mapa
 * do ano e os assuntos no rodapé. Os cards entram em cascata (atraso por posição) e as barras
 * sobem uma depois da outra — a animação mora no `styles.css`.
 */
export function Capa({ vitrine }: { vitrine: WrappedVitrine }) {
  const total = vitrine.porMesDaConta.reduce((soma, m) => soma + m.total, 0);
  return tela(
    "wrapped-tela--capa",
    texto(texts.wrapped.capaEtiqueta(vitrine.ano)),
    h(
      "div",
      { className: "wrapped-ano" },
      h("span", { className: "wrapped-ano-numero" }, String(vitrine.ano)),
      frase(texts.wrapped.capaFrase),
    ),
    titulo(texts.wrapped.telaCapa),
    subtitulo(texts.wrapped.capaSub),
    h(
      "div",
      { className: "wrapped-bento" },
      h(
        "div",
        { className: "wrapped-bento-bloco wrapped-bento-bloco--largo" },
        Metrica({
          valor: numero(vitrine.metricas.interacoesFeitas + vitrine.metricas.interacoesRecebidas),
          rotulo: texts.wrapped.labelInteracoes,
          tom: "primaria",
          secundario: texts.wrapped.labelInteracoesSub,
        }),
      ),
      Metrica({
        valor: numero(vitrine.metricas.publicacoes),
        rotulo: texts.wrapped.labelPublicacoes,
        tom: "destaque",
      }),
      Metrica({
        valor: numero(vitrine.metricas.comentarios),
        rotulo: texts.wrapped.labelComentarios,
        tom: "oportunidade",
      }),
      Metrica({
        valor: numero(vitrine.metricas.diasAtivos),
        rotulo: texts.wrapped.labelDiasAtivos,
        tom: "crescimento",
      }),
      Metrica({
        valor: numero(vitrine.metricas.comunidades),
        rotulo: texts.wrapped.labelComunidades,
        tom: "amor",
      }),
      Metrica({ valor: numero(total), rotulo: texts.wrapped.labelMovimento, tom: "oposta" }),
    ),
    caixa(
      "wrapped-caixa--atraso-1",
      etiqueta(texts.wrapped.graficoMeses),
      BarrasEmpilhadas({
        meses: vitrine.porMesDaConta,
        rotulos: MESES,
        rotulosCurtos: MESES_CURTOS,
      }),
      Legenda(),
    ),
    caixa(
      "wrapped-caixa--atraso-2",
      etiqueta(texts.wrapped.graficoSemana),
      BarrasSimples({
        serie: DIAS_SEMANA_ORDEM.map((d) => vitrine.ritmo.porDiaSemana[d] ?? 0),
        rotulos: DIAS_SEMANA_ORDEM.map((d) => DIAS_SEMANA[d] ?? ""),
        destaque: posicaoNoGrafico(vitrine.ritmo.diaSemanaMaisAtivo),
        rotulo: texts.wrapped.graficoSemana,
      }),
    ),
    caixa(
      "wrapped-caixa--atraso-3",
      etiqueta(texts.wrapped.graficoAno),
      MapaDoAno({
        ano: vitrine.ano,
        dias: vitrine.anoAtivo.porDia,
        maior: Math.max(vitrine.anoAtivo.maiorDia, 1),
      }),
      texto(texts.wrapped.diasComÉnois(vitrine.anoAtivo.diasAtivos)),
    ),
    vitrine.assuntosPublicados.length > 0
      ? caixa(
          "wrapped-caixa--atraso-4",
          etiqueta(texts.wrapped.assuntosPublicados),
          frase(vitrine.assuntosPublicados[0].expressao),
        )
      : null,
  );
}
