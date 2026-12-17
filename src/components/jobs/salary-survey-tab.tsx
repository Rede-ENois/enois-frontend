import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { SalarySurveyInput } from "@/types/application/job/salary-survey-input";
import type { SalarySurveyTabProps } from "@/types/application/job/salary-survey-props";
import { useToast } from "@rede-enois/design-system/ui";

import { jobsApi } from "@/lib/api";

import { SalarySurveyView } from "@/components/design-system/salary-survey-view";

const copy = texts.jobs.salarySurvey;

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Régua contínua de cargos e salários (#1402): o formulário fica aberto para sempre — responder de
 * novo atualiza a resposta da pessoa — e o relatório do mês agrega por cargo e senioridade. Recortes
 * com menos de três respostas não vêm do servidor, então a tela não precisa esconder nada.
 */
export function SalarySurveyTab({ authenticated }: SalarySurveyTabProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState<SalarySurveyInput>({
    role: "",
    level: "",
    salary: 0,
    referenceAt: today(),
  });

  // O estado da pessoa (resposta e tamanho da régua) só existe com sessão.
  const mine = useQuery({
    queryKey: ["jobs", "salary-survey", "mine"],
    queryFn: () => jobsApi.salarySurvey(),
    enabled: authenticated,
    staleTime: 60_000,
  });

  const report = useQuery({
    queryKey: ["jobs", "salary-survey", "report"],
    queryFn: () => jobsApi.salarySurveyReport(),
    staleTime: 60_000,
  });

  const answer = useMutation({
    mutationFn: (data: SalarySurveyInput) => jobsApi.answerSalarySurvey(data),
    onSuccess: () => {
      toast(copy.saved, "success");
      setForm((current) => ({ ...current, role: "", salary: 0 }));
      void queryClient.invalidateQueries({ queryKey: ["jobs", "salary-survey"] });
    },
    onError: (error) =>
      toast(error instanceof Error && error.message ? error.message : copy.saveError, "error"),
  });

  return (
    <SalarySurveyView
      authenticated={authenticated}
      mine={mine.data ?? null}
      report={report.data ?? null}
      reportLoading={report.isPending}
      form={form}
      saving={answer.isPending}
      onFormChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
      onSubmit={() => answer.mutate({ ...form, role: form.role.trim() })}
      today={today()}
    />
  );
}
