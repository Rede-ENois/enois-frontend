import { TOPIC_LABELS } from "@/constants/community-topics";
import { texts } from "@/texts";
import type { ScheduledPostView } from "@/types/application/feed/scheduled-post-view";
import type { ScheduledPageLabel } from "@/types/components/feed/scheduled-page-label";
import type { ScheduledPlan } from "@/types/components/feed/scheduled-plan";
import { describe, expect, it } from "vitest";

import {
  planIssues,
  planView,
  scheduledDetailsView,
  scheduledIssues,
  scheduledPreviewView,
} from "./scheduled-post-presenter";

const t: ScheduledPageLabel = () => texts.feed.composer.scheduledPage;

const agendado = (overrides: Partial<ScheduledPostView> = {}): ScheduledPostView => ({
  id: "s1",
  type: "INSIGHT",
  content: "Texto do agendado",
  topic: "TECNOLOGIA",
  scheduledAt: "2026-12-01T15:00:00Z",
  createdAt: "2026-11-29T15:00:00Z",
  attempts: 0,
  ...overrides,
});

const plano = (overrides: Partial<ScheduledPlan> = {}): ScheduledPlan => ({
  type: "INSIGHT",
  draft: "Texto",
  pageHtml: "",
  articleBody: "",
  topic: "TECNOLOGIA",
  pollOptions: [],
  mediaCount: 0,
  ...overrides,
});

describe("conferência do agendado (#1194)", () => {
  it("um agendado completo está pronto para ir ao ar", () => {
    expect(scheduledIssues(agendado())).toEqual([]);
  });

  it("o motivo da última tentativa do servidor aparece como erro", () => {
    const issues = scheduledIssues(agendado({ lastError: "CONTA_RESTRITA" }));
    expect(issues).toContainEqual({ level: "error", text: "CONTA_RESTRITA" });
  });

  it("página acima do teto de HTML é apontada antes da hora marcada", () => {
    const issues = scheduledIssues(agendado({ pageHtml: "a".repeat(200_001) }));
    expect(issues.map((issue) => issue.text).join(" ")).toContain("200.001 de 200.000");
  });

  it("página acima do teto de CSS é apontada com o número do CSS", () => {
    const html = `<style>${"a{color:red}".repeat(6_000)}</style>`;
    const issues = scheduledIssues(agendado({ pageHtml: html }));
    expect(issues.map((issue) => issue.text).join(" ")).toContain("caracteres de CSS");
  });

  it("agendado avulso sem assunto, artigo sem corpo e enquete com uma alternativa", () => {
    expect(scheduledIssues(agendado({ topic: null })).map((issue) => issue.text)).toEqual([
      "O agendado não tem assunto.",
    ]);
    expect(
      scheduledIssues(agendado({ type: "ARTICLE", content: "Título", articleBody: "  " })).map(
        (issue) => issue.text,
      ),
    ).toContain("O artigo está sem o corpo.");
    expect(
      scheduledIssues(agendado({ type: "POLL", pollOptions: ["só uma"] })).map(
        (issue) => issue.text,
      ),
    ).toContain("A enquete está com menos de duas alternativas.");
  });

  it("post do blog agendado não tem assunto: não falta assunto", () => {
    // Antes da regra do blog, a fila acusava "O agendado não tem assunto." em todo post do blog.
    expect(scheduledIssues(agendado({ type: "BLOG", topic: null }))).toEqual([]);
  });

  it("em comunidade o assunto é dela: não falta assunto", () => {
    expect(scheduledIssues(agendado({ topic: null, communityId: "c1" }))).toEqual([]);
    expect(scheduledDetailsView(agendado({ topic: null, communityId: "c1" }), t).topic).toBe(
      "Em comunidade",
    );
  });
});

describe("prévia de quem vai agendar", () => {
  it("plano completo sem erros, com o assunto pelo nome", () => {
    expect(planIssues(plano())).toEqual([]);
    // O assunto aparece pelo nome que a pessoa escolheu, não pela chave.
    expect(planView(plano(), "Vai ao ar em 01/12").topic).toBe(TOPIC_LABELS.TECNOLOGIA);
  });

  it("sem assunto, sem texto e enquete curta barram o agendamento", () => {
    expect(planIssues(plano({ topic: "" })).map((issue) => issue.text)).toContain(
      "Escolha o assunto da publicação.",
    );
    expect(planIssues(plano({ draft: "   " })).map((issue) => issue.text)).toContain(
      "O texto está vazio.",
    );
    expect(
      planIssues(plano({ type: "POLL", pollOptions: ["a"] })).map((issue) => issue.text),
    ).toContain("A enquete precisa de pelo menos duas alternativas.");
  });

  it("página vazia é erro; página sem CSS só uma dica", () => {
    expect(
      planIssues(plano({ type: "PAGE", pageHtml: "  ", draft: "" })).map((issue) => issue.level),
    ).toContain("error");
    const semCss = planIssues(plano({ type: "PAGE", pageHtml: "<h1>Oi</h1>" }));
    expect(semCss).toContainEqual({
      level: "hint",
      text: "A página não tem CSS: vai sair com o estilo do navegador.",
    });
  });

  it("a prévia do plano mostra a página e a conta de HTML/CSS", () => {
    const view = planView(plano({ type: "PAGE", pageHtml: "<h1>Oi</h1>" }), "Vai ao ar em 01/12");
    expect(view.pageHtml).toBe("<h1>Oi</h1>");
    expect(view.pageHtmlLabel).toBe("11 de 200.000");
    expect(view.preview).toBe("");
  });
});

describe("a prévia do que está na fila", () => {
  it("mostra o texto que vai ao ar e o horário escrito", () => {
    const view = scheduledPreviewView(agendado(), t);
    expect(view.preview).toBe("Texto do agendado");
    expect(view.scheduledFor).toContain("Vai ao ar em");
    expect(view.pageHtml).toBeNull();
  });

  it("artigo sem conteúdo mostra o corpo; página mostra a própria página", () => {
    expect(
      scheduledPreviewView(agendado({ type: "ARTICLE", content: null, articleBody: "Corpo" }), t)
        .preview,
    ).toBe("Corpo");
    expect(scheduledPreviewView(agendado({ content: null, pageHtml: "<p>x</p>" }), t).preview).toBe(
      "Página agendada",
    );
  });
});
