import type { ReactNode } from "react";
import { createElement as h } from "react";

import { texts } from "@/texts";
import type { WrappedMetricaProps } from "@/types/components/wrapped/wrapped-metrica-props";
import { AppLink } from "@rede-enois/design-system/ui";

/**
 * As peças de desenho das telas do Wrapped. O app compõe views do design system; os gráficos e as
 * caixas com animação são estrutura dele e ficam fora do JSX, no construtor com o tema — como no
 * seletor de figurinhas. As cores vêm dos tokens do DS, em `styles.css` (nada de valor fixo aqui).
 */

const TOM: Record<WrappedMetricaProps["tom"], string> = {
  primaria: "wrapped-card wrapped-card--primaria",
  oposta: "wrapped-card wrapped-card--oposta",
  destaque: "wrapped-card wrapped-card--destaque",
  crescimento: "wrapped-card wrapped-card--crescimento",
  oportunidade: "wrapped-card wrapped-card--oportunidade",
  amor: "wrapped-card wrapped-card--amor",
};

/** A tela: o card grande com o conteúdo; `classe` muda a paleta (cada tela tem o seu clima). */
export const tela = (classe: string, ...filhos: (ReactNode | null)[]) =>
  h("div", { className: `wrapped-tela ${classe}`.trim() }, ...filhos);

/** Uma tira de destaque: texto grande, com animação. */
export const frase = (...filhos: (ReactNode | null)[]) =>
  h("p", { className: "wrapped-frase" }, ...filhos);

export const titulo = (texto: string) => h("h2", { className: "wrapped-titulo" }, texto);
export const subtitulo = (texto: string) => h("p", { className: "wrapped-subtitulo" }, texto);
export const texto = (texto: string) => h("p", { className: "wrapped-texto" }, texto);

/** A etiqueta pequena em cima de um bloco (o "publicações" do card bento). */
export const etiqueta = (texto: string) => h("span", { className: "wrapped-rotulo" }, texto);

/** O número grande, com o rótulo: o bloco de métrica. */
export const Metrica = ({
  valor,
  rotulo,
  tom,
  secundario,
}: WrappedMetricaProps & { secundario?: string }) =>
  h(
    "div",
    { className: TOM[tom] },
    h("span", { className: "wrapped-numero" }, valor),
    h("span", { className: "wrapped-rotulo" }, rotulo),
    secundario
      ? h("span", { className: "wrapped-rotulo wrapped-rotulo--fraco" }, secundario)
      : null,
  );

/** Número médio dentro de uma tela. */
export const Numero = ({ valor, rotulo }: { valor: number | string; rotulo: string }) =>
  h(
    "div",
    { className: "wrapped-numero-bloco" },
    h("span", { className: "wrapped-numero-medio" }, valor),
    h("span", { className: "wrapped-rotulo" }, rotulo),
  );

/** Uma caixa dentro da tela (conteúdo com borda, com animação de entrada). */
export const caixa = (classe: string, ...filhos: (ReactNode | null)[]) =>
  h("div", { className: `wrapped-caixa ${classe}`.trim() }, ...filhos);

/** As tags de assunto, cada uma com a ocorrência. */
export const Tags = ({ itens }: { itens: { expressao: string; ocorrencias: number }[] }) =>
  h(
    "ul",
    { className: "wrapped-tags" },
    ...itens.map((a) =>
      h(
        "li",
        { key: a.expressao, className: "wrapped-tag" },
        h("span", null, a.expressao),
        h("span", { className: "wrapped-tag-vezes" }, `${a.ocorrencias}x`),
      ),
    ),
  );

/**
 * As barras empilhadas mês a mês: publicações, comentários, recebidas e feitas em cada barra. A
 * altura vai em `--h` e cada barra sobe com atraso `--i` (a cascata da entrada).
 */
export const BarrasEmpilhadas = ({
  meses,
  rotulos,
  rotulosCurtos,
}: {
  meses: {
    total: number;
    publicacoes: number;
    comentarios: number;
    recebidas: number;
    feitas: number;
  }[];
  rotulos: readonly string[];
  rotulosCurtos: readonly string[];
}) => {
  const maior = Math.max(...meses.map((m) => m.total), 1);
  return h(
    "div",
    { className: "wrapped-barras", role: "img", "aria-label": texts.wrapped.graficoMeses },
    ...meses.map((m, i) => {
      const altura = Math.max(m.total > 0 ? 4 : 1, Math.round((m.total / maior) * 100));
      const pedaco = (nome: string, valor: number) =>
        valor > 0
          ? h("span", {
              key: nome,
              className: `wrapped-pedaco wrapped-pedaco--${nome}`,
              style: { ["--p" as string]: `${(valor / Math.max(m.total, 1)) * 100}%` },
            })
          : null;
      return h(
        "div",
        { key: i, className: "wrapped-barra-coluna" },
        h(
          "div",
          {
            className: m.total > 0 ? "wrapped-barra" : "wrapped-barra wrapped-barra--vazia",
            style: { ["--h" as string]: `${altura}%`, ["--i" as string]: `${i}` },
            title: `${rotulos[i]}: ${m.total}`,
          },
          pedaco("feitas", m.feitas),
          pedaco("recebidas", m.recebidas),
          pedaco("comentarios", m.comentarios),
          pedaco("publicacoes", m.publicacoes),
        ),
        h("span", { className: "wrapped-barra-rotulo" }, rotulosCurtos[i]),
      );
    }),
  );
};

/** As barras simples de uma série pequena (dias da semana), com o pico destacado. */
export const BarrasSimples = ({
  serie,
  rotulos,
  destaque,
  rotulo,
}: {
  serie: readonly number[];
  rotulos: readonly string[];
  destaque: number | null;
  rotulo: string;
}) => {
  const maior = Math.max(...serie, 1);
  return h(
    "div",
    { className: "wrapped-barras-simples", role: "img", "aria-label": rotulo },
    ...serie.map((valor, i) =>
      h(
        "div",
        { key: i, className: "wrapped-barra-coluna" },
        h("span", { className: "wrapped-barra-simples-valor" }, valor > 0 ? valor : ""),
        h("div", {
          className:
            i === destaque
              ? "wrapped-barra-simples wrapped-barra-simples--pico"
              : "wrapped-barra-simples",
          style: {
            ["--h" as string]: `${Math.max(valor > 0 ? 8 : 2, Math.round((valor / maior) * 100))}%`,
            ["--i" as string]: `${i}`,
          },
          title: `${rotulos[i]}: ${valor}`,
        }),
        h("span", { className: "wrapped-barra-rotulo" }, rotulos[i]),
      ),
    ),
  );
};

/** O relógio do dia: 24 barrinhas, com a hora de pico em destaque. */
export const BarrasDaHora = ({
  serie,
  pico,
}: {
  serie: readonly number[];
  pico: number | null;
}) => {
  const maior = Math.max(...serie, 1);
  return h(
    "div",
    { className: "wrapped-horas", role: "img", "aria-label": texts.wrapped.graficoHoras },
    ...Array.from({ length: 24 }, (_, i) => {
      const valor = serie[i] ?? 0;
      return h("span", {
        key: i,
        className: [
          "wrapped-hora",
          valor > 0 ? "" : "wrapped-hora--vazia",
          i === pico ? "wrapped-hora--pico" : "",
        ].join(" "),
        style: {
          ["--h" as string]: `${Math.max(valor > 0 ? 10 : 4, Math.round((valor / maior) * 100))}%`,
        },
        title: `${i}h: ${valor}`,
      });
    }),
  );
};

/** O mapa do ano: 12 colunas (uma por mês), com os dias do mês pintados pela intensidade. */
export const MapaDoAno = ({
  ano,
  dias,
  maior,
}: {
  ano: number;
  dias: readonly number[];
  maior: number;
}) => {
  const primeiroDoAno = Date.UTC(ano, 0, 1);
  const meses = Array.from({ length: 12 }, (_, mes) => ({
    inicio: (Date.UTC(ano, mes, 1) - primeiroDoAno) / 86_400_000,
    fim: (Date.UTC(ano, mes + 1, 0) - primeiroDoAno) / 86_400_000,
  }));
  const escala = (valor: number) =>
    valor <= 0
      ? "0"
      : valor >= maior
        ? "4"
        : valor >= maior * 0.66
          ? "3"
          : valor >= maior * 0.33
            ? "2"
            : "1";
  return h(
    "div",
    { className: "wrapped-mapa", role: "img", "aria-label": texts.wrapped.graficoAno },
    ...meses.map(({ inicio, fim }, mes) =>
      h(
        "div",
        { key: mes, className: "wrapped-mapa-mes" },
        ...Array.from({ length: fim - inicio + 1 }, (_, d) =>
          h("span", {
            key: d,
            className: "wrapped-mapa-dia",
            "data-nivel": escala(dias[inicio + d] ?? 0),
            title: `${d + 1}: ${dias[inicio + d] ?? 0}`,
          }),
        ),
      ),
    ),
  );
};

/** O vínculo das telas: link do DS com o texto padrão da retrospectiva. */
export const LinkPublicacao = ({ href, rotulo }: { href: string; rotulo?: string }) =>
  h(AppLink, { href, className: "wrapped-link" }, rotulo ?? texts.wrapped.verPublicacao);

/** A legenda das quatro cores do gráfico de meses. */
export const Legenda = () =>
  h(
    "ul",
    { className: "wrapped-legenda" },
    ...(
      [
        ["publicacoes", texts.wrapped.legendaPublicacoes],
        ["comentarios", texts.wrapped.legendaComentarios],
        ["recebidas", texts.wrapped.legendaRecebidas],
        ["feitas", texts.wrapped.legendaFeitas],
      ] as const
    ).map(([chave, rotulo]) =>
      h(
        "li",
        { key: chave, className: `wrapped-legenda-item wrapped-legenda-item--${chave}` },
        rotulo,
      ),
    ),
  );
