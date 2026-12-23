import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SalarySurveyView } from "./salary-survey-view";

const form = { role: "", level: "", salary: 0, referenceAt: "2099-01-02" };

function view(overrides: Partial<Parameters<typeof SalarySurveyView>[0]> = {}) {
  return (
    <SalarySurveyView
      authenticated={overrides.authenticated ?? true}
      mine={overrides.mine ?? null}
      report={overrides.report ?? null}
      reportLoading={overrides.reportLoading ?? false}
      form={overrides.form ?? form}
      saving={overrides.saving ?? false}
      onFormChange={vi.fn()}
      onSubmit={vi.fn()}
      today="2099-01-01"
    />
  );
}

function markup(props: Partial<Parameters<typeof SalarySurveyView>[0]> = {}): string {
  return renderToStaticMarkup(view(props));
}

describe("SalarySurveyView", () => {
  it("visitante lê o relatório e é convidado a entrar para responder", () => {
    const html = markup({
      authenticated: false,
      report: {
        year: 2099,
        month: 1,
        responses: 6,
        rows: [
          {
            role: "Backend",
            level: "ALL",
            responses: 6,
            minSalaryMf: 8_000_000,
            medianaMf: 10_000_000,
            maxSalaryMf: 12_000_000,
          },
        ],
      },
    });

    expect(html).not.toContain("salary-survey-role");
    expect(html).toContain("Entre na sua conta para responder a régua.");
    expect(html).toContain("Todas as senioridades");
    expect(html).toContain("10.000");
  });

  it("quem já respondeu vê a resposta e o botão de atualizar", () => {
    const html = markup({
      mine: {
        answer: {
          role: "Backend",
          level: "SENIOR",
          salaryMf: 9_000_000,
          referenceAt: "2099-01-01",
          updatedAt: "2099-01-01T00:00:00",
        },
        total: 1,
      },
    });

    expect(html).toContain("Você respondeu: Backend");
    expect(html).toContain("Atualizar resposta");
    expect(html).toContain("Ainda não há respostas suficientes neste mês.");
  });
});
