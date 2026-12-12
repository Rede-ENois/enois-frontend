import { TOPIC_LABELS } from "@/constants/community-topics";
import { PAGE_HTML_MAX_LENGTH } from "@/constants/post-page";
import { texts } from "@/texts";
import type { ScheduledPostView } from "@/types/application/feed/scheduled-post-view";
import type { ScheduledDetailsView } from "@/types/components/feed/scheduled-details-view";
import type { ScheduledIssue } from "@/types/components/feed/scheduled-issue";
import type { ScheduledPageLabel } from "@/types/components/feed/scheduled-page-label";
import type { ScheduledPlan } from "@/types/components/feed/scheduled-plan";
import type { ScheduledPreviewView } from "@/types/components/feed/scheduled-preview-view";

import { dataHora } from "@/lib/date/format";
import { HTML_CSS_MAX_LENGTH, htmlCssLength } from "@/lib/portfolio/portfolio-css";

const htmlLabel = (length: number, max: number) =>
  `${length.toLocaleString("pt-BR")} de ${max.toLocaleString("pt-BR")}`;

// A conta de HTML/CSS que o detalhe mostra; o teto é o mesmo do backend (issue #1194: nada de
// descobrir só na hora marcada que a página passava do limite).
function pageIssues(html: string): ScheduledIssue[] {
  const issues: ScheduledIssue[] = [];
  if (html.length > PAGE_HTML_MAX_LENGTH) {
    issues.push({
      level: "error",
      text: `A página tem ${htmlLabel(html.length, PAGE_HTML_MAX_LENGTH)} caracteres de HTML; o limite é ${PAGE_HTML_MAX_LENGTH.toLocaleString("pt-BR")}.`,
    });
  }
  const css = htmlCssLength(html);
  if (css > HTML_CSS_MAX_LENGTH) {
    issues.push({
      level: "error",
      text: `A página tem ${htmlLabel(css, HTML_CSS_MAX_LENGTH)} caracteres de CSS.`,
    });
  }
  return issues;
}

/**
 * O que impediria o agendado de ir ao ar na hora marcada, pelo que o servidor guarda.
 *
 * O backend recusa a publicação pelo mesmo caso de uso do composer, e o motivo viaja em
 * `lastError` — mas só DEPOIS da tentativa. Aqui a conferência vem antes dela, sem esperar.
 */
export function scheduledIssues(agendado: ScheduledPostView): ScheduledIssue[] {
  const issues: ScheduledIssue[] = [];
  if (agendado.lastError) {
    issues.push({ level: "error", text: agendado.lastError });
  }
  if (agendado.pageHtml) {
    issues.push(...pageIssues(agendado.pageHtml));
  }
  // O assunto é regra do feed (comunidade ou tópico); o post do blog não tem nenhum dos dois.
  if (agendado.type !== "BLOG" && !agendado.communityId && !agendado.topic) {
    issues.push({ level: "error", text: "O agendado não tem assunto." });
  }
  if (agendado.type === "ARTICLE" && !agendado.articleBody?.trim()) {
    issues.push({ level: "error", text: "O artigo está sem o corpo." });
  }
  if (agendado.type === "POLL" && (agendado.pollOptions?.length ?? 0) < 2) {
    issues.push({ level: "error", text: "A enquete está com menos de duas alternativas." });
  }
  if (!agendado.pageHtml && !agendado.content?.trim() && agendado.type !== "ARTICLE") {
    issues.push({ level: "error", text: "O agendado está sem texto." });
  }
  return issues;
}

/** A pessoa vai agendar isto agora: o plano é o que está no compositor, não o que já está na fila. */
export function planIssues(plan: ScheduledPlan): ScheduledIssue[] {
  const issues: ScheduledIssue[] = [];
  if (!plan.topic.trim()) {
    issues.push({ level: "error", text: "Escolha o assunto da publicação." });
  }
  if (plan.type === "PAGE") {
    if (!plan.pageHtml.trim()) {
      return [...issues, { level: "error", text: "A página está vazia." }];
    }
    issues.push(...pageIssues(plan.pageHtml));
    if (htmlCssLength(plan.pageHtml) === 0) {
      issues.push({
        level: "hint",
        text: "A página não tem CSS: vai sair com o estilo do navegador.",
      });
    }
  } else if (!plan.draft.trim()) {
    issues.push({ level: "error", text: "O texto está vazio." });
  }
  if (plan.type === "ARTICLE" && !plan.articleBody.trim()) {
    issues.push({ level: "error", text: "O artigo está sem o corpo." });
  }
  if (plan.type === "POLL" && plan.pollOptions.length < 2) {
    issues.push({ level: "error", text: "A enquete precisa de pelo menos duas alternativas." });
  }
  return issues;
}

/** O assunto pelo nome que a pessoa escolheu ("TECNOLOGIA" → "Tecnologia"). */
export function assuntoPorNome(topic: string | null | undefined): string {
  const assunto = topic ?? "";
  const labels: Record<string, string> = TOPIC_LABELS;
  return labels[assunto] || assunto;
}

/** O texto que vai ao ar, para a prévia: conteúdo, corpo do artigo ou a página. */
export function scheduledPreviewText(
  agendado: ScheduledPostView,
  pageLabel: ScheduledPageLabel,
): string {
  if (agendado.content?.trim()) {
    return agendado.content;
  }
  if (agendado.pageHtml) {
    return texts.feed.composer.scheduledPage;
  }
  return agendado.articleBody?.trim() ?? "";
}

/** Tudo que a tela desenha de um agendado da fila vem pronto daqui. */
export function scheduledDetailsView(
  agendado: ScheduledPostView,
  pageLabel: ScheduledPageLabel,
): ScheduledDetailsView {
  const html = agendado.pageHtml ?? null;
  const cssLength = html ? htmlCssLength(html) : 0;
  return {
    key: agendado.id,
    summary:
      agendado.content ||
      (agendado.pageHtml
        ? pageLabel(texts.feed.composer.scheduledPage)
        : (agendado.articleBody?.trim() ?? "") || agendado.type),
    scheduledAt: dataHora(agendado.scheduledAt),
    // Em comunidade o assunto vem dela, não da pessoa: a tela diz onde o post vai.
    topic: agendado.communityId
      ? texts.feed.composer.scheduledInCommunity
      : assuntoPorNome(agendado.topic),
    mediaCount: agendado.mediaCount ?? null,
    attempts: agendado.attempts,
    issues: scheduledIssues(agendado),
    pageHtml: html,
    pageHtmlLabel: htmlLabel(html?.length ?? 0, PAGE_HTML_MAX_LENGTH),
    pageCssLabel: htmlLabel(cssLength, HTML_CSS_MAX_LENGTH),
    preview: scheduledPreviewText(agendado, pageLabel),
    pollOptions: agendado.pollOptions ?? [],
  };
}

export function scheduledListPresenter(
  agendados: ScheduledPostView[],
  pageLabel: ScheduledPageLabel,
): ScheduledDetailsView[] {
  return agendados.map((agendado) => scheduledDetailsView(agendado, pageLabel));
}

/** A prévia de um agendado que já está na fila, com o horário escrito para a tela. */
export function scheduledPreviewView(
  agendado: ScheduledPostView,
  pageLabel: ScheduledPageLabel,
): ScheduledPreviewView {
  const detalhe = scheduledDetailsView(agendado, pageLabel);
  return { ...detalhe, scheduledFor: texts.feed.composer.scheduledFor(detalhe.scheduledAt) };
}

/** A prévia do que o compositor vai agendar agora. */
export function planView(plan: ScheduledPlan, scheduledFor: string): ScheduledPreviewView {
  const pagina = plan.type === "PAGE";
  const cssLength = pagina ? htmlCssLength(plan.pageHtml) : 0;
  return {
    key: "plan",
    summary: "",
    scheduledFor,
    scheduledAt: "",
    topic: assuntoPorNome(plan.topic),
    mediaCount: plan.mediaCount > 0 ? plan.mediaCount : null,
    attempts: 0,
    issues: planIssues(plan),
    pageHtml: pagina ? plan.pageHtml : null,
    pageHtmlLabel: htmlLabel(pagina ? plan.pageHtml.length : 0, PAGE_HTML_MAX_LENGTH),
    pageCssLabel: htmlLabel(cssLength, HTML_CSS_MAX_LENGTH),
    preview: pagina ? "" : plan.draft.trim(),
    pollOptions: plan.pollOptions,
  };
}
