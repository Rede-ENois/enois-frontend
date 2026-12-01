import { createElement as h, useState } from "react";

import { texts } from "@/texts";
import type { WrappedTelaChave } from "@/types/components/wrapped/wrapped-tela-chave";
import type { WrappedTelaItem } from "@/types/components/wrapped/wrapped-tela-item";
import type { WrappedTelasProps } from "@/types/components/wrapped/wrapped-telas-props";
import type { WrappedVitrine } from "@/types/components/wrapped/wrapped-vitrine";
import { WrappedExperience } from "@rede-enois/design-system/domain";
import { Button } from "@rede-enois/design-system/ui";

import {
  DIAS_SEMANA,
  DIAS_SEMANA_ORDEM,
  MESES,
  MESES_CURTOS,
  PERFIL,
  posicaoNoGrafico,
} from "@/lib/wrapped/rotulos";
import { hora, numero } from "@/lib/wrapped/series";

import {
  BarrasDaHora,
  BarrasEmpilhadas,
  BarrasSimples,
  Legenda,
  LinkPublicacao,
  MapaDoAno,
  Numero,
  Tags,
  caixa,
  frase,
  subtitulo,
  tela,
  texto,
  titulo,
} from "./pecas-telas";
import { Capa } from "./wrapped-capa";

/**
 * O Énóis Wrapped em telas: a capa bento com os números e os gráficos do ano e, depois dela, uma
 * tela por destaque — assuntos, posts, tretas, com quem se cruzou, ritmo, comunidades, perfil,
 * impacto e o fecho. Uma tela de cada vez, com a entrada animada (ver `styles.css`); tela sem dado
 * não aparece.
 *
 * A casca (carregando, sem dados, ainda não pronta, fora da janela, erro) continua no DS, que já
 * tem as mensagens certas.
 */
export function WrappedTelas({ vitrine, ...casca }: WrappedTelasProps) {
  if (casca.estado.kind !== "ready" || !vitrine) {
    return (
      <WrappedExperience
        state={casca.estado}
        nome={casca.nome}
        onRetry={casca.onRetry}
        onShare={casca.onShare}
      />
    );
  }
  return <Telas vitrine={vitrine} nome={casca.nome} onShare={casca.onShare} />;
}

/** A ordem das telas, conforme o que o backend entregou (o que está vazio fica de fora). */
export function telasDoWrapped(v: WrappedVitrine): WrappedTelaItem[] {
  const telas: WrappedTelaItem[] = [{ key: "capa", rotulo: texts.wrapped.telaCapa }];
  if (v.assuntosPublicados.length > 0 || v.assuntosComentados.length > 0) {
    telas.push({ key: "assuntos", rotulo: texts.wrapped.telaAssuntos });
  }
  if (v.marcantes.length > 0) telas.push({ key: "marcantes", rotulo: texts.wrapped.telaMarcantes });
  if (v.tretas.length > 0) telas.push({ key: "tretas", rotulo: texts.wrapped.telaTretas });
  if (v.interacoes.length > 0)
    telas.push({ key: "interacoes", rotulo: texts.wrapped.telaInteracoes });
  telas.push({ key: "ritmo", rotulo: texts.wrapped.telaRitmo });
  if (v.comunidades.length > 0)
    telas.push({ key: "comunidades", rotulo: texts.wrapped.telaComunidades });
  if (v.perfil.length > 0) telas.push({ key: "perfil", rotulo: texts.wrapped.telaPerfil });
  telas.push({ key: "impacto", rotulo: texts.wrapped.telaImpacto });
  telas.push({ key: "fecho", rotulo: texts.wrapped.telaFecho });
  return telas;
}

function Telas({
  vitrine,
  nome,
  onShare,
}: {
  vitrine: WrappedVitrine;
  nome: string;
  onShare: () => void;
}) {
  const [indice, setIndice] = useState(0);
  const telas = telasDoWrapped(vitrine);
  const atual = Math.min(indice, telas.length - 1);
  const telaAtual = telas[atual];
  const ultima = atual === telas.length - 1;

  return h(
    "div",
    { className: "wrapped-palco" },
    h("p", { className: "wrapped-etapa" }, texts.wrapped.etapa(atual + 1, telas.length)),
    h(
      "ul",
      { className: "wrapped-pontos", "aria-label": texts.wrapped.listaDeTelas },
      ...telas.map((t, i) =>
        h(
          "li",
          { key: t.key },
          h("button", {
            type: "button",
            className: i === atual ? "wrapped-ponto wrapped-ponto--atual" : "wrapped-ponto",
            "aria-label": t.rotulo,
            "aria-current": i === atual ? "step" : undefined,
            onClick: () => setIndice(i),
          }),
        ),
      ),
    ),
    // A chave remonta o conteúdo e reinicia as animações de entrada a cada troca de tela.
    h(
      "div",
      { key: telaAtual.key, className: "wrapped-tela-palco" },
      h(ConteudoDaTela, { chave: telaAtual.key, v: vitrine, nome, onShare }),
    ),
    h(
      "div",
      { className: "wrapped-passos" },
      h(
        Button,
        {
          variant: "secondary",
          disabled: atual === 0,
          onClick: () => setIndice((i) => Math.max(0, i - 1)),
        },
        texts.wrapped.voltar,
      ),
      ultima
        ? h(Button, { onClick: onShare }, texts.wrapped.compartilhar)
        : h(
            Button,
            { onClick: () => setIndice((i) => Math.min(telas.length - 1, i + 1)) },
            texts.wrapped.avancar,
          ),
    ),
  );
}

function ConteudoDaTela({
  chave,
  v,
  nome,
  onShare,
}: {
  chave: WrappedTelaChave;
  v: WrappedVitrine;
  nome: string;
  onShare: () => void;
}) {
  switch (chave) {
    case "capa":
      return <Capa vitrine={v} />;
    case "assuntos":
      return <Assuntos v={v} />;
    case "marcantes":
      return <Marcantes v={v} />;
    case "tretas":
      return <Tretas v={v} />;
    case "interacoes":
      return <Interacoes v={v} />;
    case "ritmo":
      return <Ritmo v={v} />;
    case "comunidades":
      return <Comunidades v={v} />;
    case "perfil":
      return <Perfil v={v} />;
    case "impacto":
      return <Impacto v={v} />;
    case "fecho":
      return <Fecho v={v} nome={nome} onShare={onShare} />;
  }
}

function Assuntos({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--assuntos",
    titulo(texts.wrapped.telaAssuntos),
    subtitulo(texts.wrapped.telaAssuntosTexto),
    v.assuntosPublicados.length > 0
      ? caixa(
          "wrapped-caixa--atraso-1",
          texto(texts.wrapped.assuntosPublicados),
          Tags({ itens: v.assuntosPublicados.slice(0, 10) }),
        )
      : null,
    v.assuntosComentados.length > 0
      ? caixa(
          "wrapped-caixa--atraso-2",
          texto(texts.wrapped.assuntosComentados),
          Tags({ itens: v.assuntosComentados.slice(0, 10) }),
        )
      : null,
  );
}

function Marcantes({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--marcantes",
    titulo(texts.wrapped.telaMarcantes),
    ...v.marcantes.slice(0, 3).map((p, i) =>
      caixa(
        `wrapped-caixa--atraso-${i + 1}`,
        frase(p.propria ? texts.wrapped.marcantePropria : texts.wrapped.marcanteComunidade),
        p.trecho ? texto(p.trecho) : null,
        Numero({
          valor: p.metrica,
          rotulo: p.propria ? texts.wrapped.marcanteMetricaPropria : texts.wrapped.marcanteMetrica,
        }),
        p.href ? LinkPublicacao({ href: p.href }) : null,
      ),
    ),
  );
}

function Tretas({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--tretas",
    titulo(texts.wrapped.telaTretas),
    subtitulo(texts.wrapped.telaTretasTexto),
    ...v.tretas
      .slice(0, 3)
      .map((t, i) =>
        caixa(
          `wrapped-caixa--atraso-${i + 1}`,
          t.trecho ? frase(`“${t.trecho}”`) : null,
          Numero({ valor: t.comentarios, rotulo: texts.wrapped.tretaComentarios }),
          texto(
            t.diasDistintos > 1
              ? texts.wrapped.tretaDias(t.diasDistintos)
              : texts.wrapped.tretaMesmoDia,
          ),
          t.href ? LinkPublicacao({ href: t.href }) : null,
        ),
      ),
  );
}

function Interacoes({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--interacoes",
    titulo(texts.wrapped.telaInteracoes),
    subtitulo(texts.wrapped.telaInteracoesTexto),
    ...v.interacoes.slice(0, 5).map((i, indice) =>
      caixa(
        `wrapped-caixa--atraso-${Math.min(indice + 1, 4)}`,
        Numero({
          valor: i.vezes,
          rotulo: i.vezes === 1 ? texts.wrapped.vezesSingular : texts.wrapped.vezes,
        }),
        titulo(i.nome),
        texto(i.tipo === "INTERAGI" ? texts.wrapped.euFuiAtras : texts.wrapped.veioAtras),
        i.href ? LinkPublicacao({ href: i.href, rotulo: texts.wrapped.verPerfil }) : null,
      ),
    ),
  );
}

function Ritmo({ v }: { v: WrappedVitrine }) {
  const mes = v.ritmo.mesMaisAtivo == null ? null : (MESES[v.ritmo.mesMaisAtivo] ?? null);
  const dia =
    v.ritmo.diaSemanaMaisAtivo == null ? null : (DIAS_SEMANA[v.ritmo.diaSemanaMaisAtivo] ?? null);
  const picoDaHora = hora(v.ritmo.horaMaisAtiva);
  return tela(
    "wrapped-tela--ritmo",
    titulo(texts.wrapped.telaRitmo),
    mes ? frase(texts.wrapped.picoMes(mes)) : null,
    caixa(
      "wrapped-caixa--atraso-1",
      BarrasEmpilhadas({ meses: v.porMesDaConta, rotulos: MESES, rotulosCurtos: MESES_CURTOS }),
      Legenda(),
    ),
    dia ? frase(texts.wrapped.picoDia(dia)) : null,
    caixa(
      "wrapped-caixa--atraso-2",
      BarrasSimples({
        serie: DIAS_SEMANA_ORDEM.map((d) => v.ritmo.porDiaSemana[d] ?? 0),
        rotulos: DIAS_SEMANA_ORDEM.map((d) => DIAS_SEMANA[d] ?? ""),
        destaque: posicaoNoGrafico(v.ritmo.diaSemanaMaisAtivo),
        rotulo: texts.wrapped.graficoSemana,
      }),
    ),
    caixa(
      "wrapped-caixa--atraso-3",
      picoDaHora ? frase(texts.wrapped.picoHora(picoDaHora)) : null,
      BarrasDaHora({ serie: v.ritmo.porHora, pico: v.ritmo.horaMaisAtiva }),
    ),
    v.ritmo.sentido === "CRESCEU" ? texto(texts.wrapped.cresceu) : null,
    v.ritmo.sentido === "DESACELEROU" ? texto(texts.wrapped.desacelerou) : null,
  );
}

function Comunidades({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--comunidades",
    titulo(texts.wrapped.telaComunidades),
    ...[...v.comunidades]
      .sort((a, b) => b.publicacoes - a.publicacoes)
      .slice(0, 5)
      .map((c, i) =>
        caixa(
          `wrapped-caixa--atraso-${Math.min(i + 1, 4)}`,
          Numero({
            valor: c.publicacoes,
            rotulo:
              c.publicacoes === 1 ? texts.wrapped.publicacaoSingular : texts.wrapped.publicacoes,
          }),
          titulo(c.nome),
          c.href ? LinkPublicacao({ href: c.href, rotulo: texts.wrapped.verComunidade }) : null,
        ),
      ),
  );
}

function Perfil({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--perfil",
    titulo(texts.wrapped.telaPerfil),
    v.principal ? frase(PERFIL[v.principal]) : null,
    ...v.perfil.map((c, i) =>
      caixa(
        `wrapped-caixa--atraso-${Math.min(i + 1, 4)}`,
        titulo(PERFIL[c.chave]),
        texto(c.motivo),
      ),
    ),
  );
}

function Impacto({ v }: { v: WrappedVitrine }) {
  return tela(
    "wrapped-tela--impacto",
    titulo(texts.wrapped.telaImpacto),
    caixa(
      "wrapped-caixa--atraso-1",
      MapaDoAno({ ano: v.ano, dias: v.anoAtivo.porDia, maior: Math.max(v.anoAtivo.maiorDia, 1) }),
    ),
    frase(texts.wrapped.diasComÉnois(v.anoAtivo.diasAtivos)),
    caixa(
      "wrapped-caixa--atraso-2",
      Numero({ valor: v.impacto.publicacoesComConversa, rotulo: texts.wrapped.impactoConversas }),
      Numero({ valor: v.impacto.interacoesRecebidas, rotulo: texts.wrapped.interacoesRecebidas }),
      Numero({ valor: v.impacto.comunidades, rotulo: texts.wrapped.labelComunidades }),
    ),
    texto(texts.wrapped.impactoCredibilidade(numero(v.impacto.credibilidade))),
  );
}

function Fecho({ v, nome, onShare }: { v: WrappedVitrine; nome: string; onShare: () => void }) {
  return tela(
    "wrapped-tela--fecho",
    titulo(texts.wrapped.fechoTitulo(v.ano)),
    frase(nome ? texts.wrapped.fechoNome(nome) : texts.wrapped.fechoFrase),
    v.encerramento.temaPrincipal
      ? texto(texts.wrapped.encerramentoTema(v.encerramento.temaPrincipal))
      : null,
    v.encerramento.caracteristica ? texto(PERFIL[v.encerramento.caracteristica]) : null,
    v.encerramento.estatistica ? texto(v.encerramento.estatistica) : null,
    texto(texts.wrapped.obrigado),
    <Button key="compartilhar" onClick={onShare}>
      {texts.wrapped.compartilhar}
    </Button>,
  );
}
