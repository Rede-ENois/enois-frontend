// Régua de cargos e salários (#1402): a tela desenha o formulário e o relatório do mês. Vive aqui,
// e não em src/components/jobs, porque o design system não pode ser importado para dentro dele
// mesmo — a aba só liga as buscas e a resposta.
import { JOB_LEVELS, jobLevelLabel } from "@/constants/job-options";
import { texts } from "@/texts";
import type { SalarySurveyAnswer } from "@/types/application/job/salary-survey-answer";
import type { SalarySurveyInput } from "@/types/application/job/salary-survey-input";
import type { SalarySurveyReport } from "@/types/application/job/salary-survey-report";
import type { SalarySurveyState } from "@/types/application/job/salary-survey-state";
import type { SalarySurveyViewProps } from "@/types/components/jobs/salary-survey-view-props";
import { Button, EmptyState, Input, Label, LoadingState, Pill } from "@rede-enois/design-system/ui";
import { Scale } from "lucide-react";

import { cn } from "@/lib/utils";

const copy = texts.jobs.salarySurvey;

/** Faíscas inteiras a partir do mF (o backend guarda o salário em milésimos). */
function scarabs(salaryMf: number): string {
  return Math.round(salaryMf / 1000).toLocaleString("pt-BR");
}

export function SalarySurveyView({
  authenticated,
  mine,
  report,
  reportLoading,
  form,
  saving,
  onFormChange,
  onSubmit,
  today,
}: SalarySurveyViewProps) {
  const own: SalarySurveyAnswer | null = mine?.answer ?? null;
  const total = mine?.total ?? report?.responses ?? 0;
  const canSubmit =
    form.role.trim().length >= 2 &&
    form.level !== "" &&
    Number.isFinite(form.salary) &&
    form.salary >= 1 &&
    /^\d{4}-\d{2}-\d{2}$/.test(form.referenceAt);

  const rows = report?.rows ?? [];

  return (
    <div className="space-y-4">
      <div className="surface-card p-5">
        <h2 className="font-semibold">{copy.title}</h2>

        <p className="mt-1 text-sm text-muted-foreground">{copy.description}</p>

        <p className="mt-2 text-xs text-text-subtle">{copy.total(total)}</p>
      </div>

      {authenticated ? (
        <form
          className="surface-card space-y-3 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) onSubmit();
          }}
        >
          <div>
            <h3 className="font-semibold">{copy.formTitle}</h3>

            <p className="mt-1 text-xs text-text-subtle">{copy.formHint}</p>

            {own && (
              <p className="mt-2 text-sm text-primary">
                {copy.answered(own.role, jobLevelLabel(own.level))}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="salary-survey-role">{copy.role}</Label>

              <Input
                id="salary-survey-role"
                value={form.role}
                maxLength={120}
                placeholder={copy.rolePlaceholder}
                onChange={(event) => onFormChange({ role: event.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="salary-survey-salary">{copy.salary}</Label>

              <Input
                id="salary-survey-salary"
                inputMode="numeric"
                value={String(form.salary || "")}
                placeholder="9000"
                onChange={(event) => {
                  const digits = Number.parseInt(event.target.value.replace(/[^\d]/g, ""), 10);
                  onFormChange({ salary: Number.isFinite(digits) ? digits : 0 });
                }}
              />

              <p className="text-xs text-text-subtle">{copy.salaryHint}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{copy.level}</Label>

            <div className="flex flex-wrap gap-2">
              {JOB_LEVELS.map((code) => (
                <Pill
                  key={code}
                  size="sm"
                  active={form.level === code}
                  onClick={() => onFormChange({ level: form.level === code ? "" : code })}
                >
                  {jobLevelLabel(code)}
                </Pill>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="salary-survey-reference">{copy.referenceAt}</Label>

            <Input
              id="salary-survey-reference"
              type="date"
              max={today}
              value={form.referenceAt}
              onChange={(event) => onFormChange({ referenceAt: event.target.value })}
            />

            <p className="text-xs text-text-subtle">{copy.referenceHint}</p>
          </div>

          <Button type="submit" className="rounded-full" disabled={!canSubmit || saving}>
            {own ? copy.update : copy.submit}
          </Button>
        </form>
      ) : (
        <p className="surface-card p-5 text-sm text-muted-foreground">{copy.loginToAnswer}</p>
      )}

      <div className="surface-card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold">{copy.reportTitle}</h3>

          {report && (
            <span className="text-sm text-text-subtle">
              {copy.reportPeriod(report.month, report.year)} ·{" "}
              {copy.reportResponses(report.responses)}
            </span>
          )}
        </div>

        {reportLoading ? (
          <LoadingState />
        ) : rows.length === 0 ? (
          <EmptyState icon={Scale} title={copy.reportEmpty} description={copy.reportHidden} />
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-border-soft text-left text-xs text-text-subtle">
                  <th className="py-2 pr-3 font-medium">{copy.reportRole}</th>

                  <th className="py-2 pr-3 font-medium">{copy.reportLevel}</th>

                  <th className="py-2 pr-3 text-right font-medium">{copy.reportMin}</th>

                  <th className="py-2 pr-3 text-right font-medium">{copy.reportMedian}</th>

                  <th className="py-2 text-right font-medium">{copy.reportMax}</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.role}|${row.level}`}
                    className={cn(
                      "border-b border-border-soft/60 last:border-0",
                      row.level === "ALL" && "bg-muted/40 font-medium",
                    )}
                  >
                    <td className="py-2 pr-3">{row.role}</td>

                    <td className="py-2 pr-3">
                      {row.level === "ALL" ? copy.reportAllLevels : jobLevelLabel(row.level)}
                    </td>

                    <td className="py-2 pr-3 text-right">{scarabs(row.minSalaryMf)}</td>

                    <td className="py-2 pr-3 text-right">{scarabs(row.medianaMf)}</td>

                    <td className="py-2 text-right">{scarabs(row.maxSalaryMf)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="mt-2 text-xs text-text-subtle">{copy.reportHidden}</p>
          </div>
        )}
      </div>
    </div>
  );
}
