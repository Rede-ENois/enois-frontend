import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useParams, useSearch } from "@tanstack/react-router";

import { texts } from "@/texts";
import type { ModeracaoAcao } from "@/types/routes/moderacao/moderacao-acao";
import { Badge, Button } from "@rede-enois/design-system/ui";
import { FileQuestion, ShieldAlert, TriangleAlert } from "lucide-react";

import { ApiError } from "@/lib/api-client";
import { reportsAdminApi } from "@/lib/api/reports-admin";
import { dataHora } from "@/lib/date/format";
import { requireAuth } from "@/lib/require-auth";
import { isNotFoundError } from "@/lib/route-not-found";

import { AppContainer } from "@/components/app-container";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";

export const Route = createFileRoute("/moderacao/$reportId")({
  beforeLoad: requireAuth,
  component: ModeracaoDenuncia,
});

/**
 * Revisão de uma denúncia — o destino dos links rápidos do e-mail de suporte.
 *
 * O e-mail chega com `?acao=…` sugerindo a ação; aqui a pessoa confirma com a própria
 * sessão de admin (os endpoints são POST com AdminGuard — nada executa por clique de
 * e-mail, porque clientes de e-mail pré-carregam links).
 */
function ModeracaoDenuncia() {
  const { reportId } = useParams({ from: "/moderacao/$reportId" });
  const { acao } = useSearch({ from: "/moderacao/$reportId" }) as { acao?: ModeracaoAcao };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "report", reportId],
    queryFn: () => reportsAdminApi.review(reportId),
    retry: false,
  });

  const apply = useMutation({
    mutationFn: (action: ModeracaoAcao) => {
      if (action === "penalizar") return reportsAdminApi.penalize(reportId);
      if (action === "avisar") return reportsAdminApi.warn(reportId);
      if (action === "banir") return reportsAdminApi.ban(reportId);
      if (action === "empresa") return reportsAdminApi.removeCompany(reportId);
      return reportsAdminApi.deletePost(reportId, "Excluído pelo painel de revisão");
    },
  });

  // Página empresarial tem ação própria: fechar a página, sem tocar na conta do dono. Banir ou
  // penalizar o dono por algo que a página publicou é recusado pelo servidor.
  const isCompany = data?.report.targetType === "COMPANY";

  // Chamada não tem post para excluir: o alvo é a sala, e o que se decide é sobre quem foi apontado.
  const isCall = data?.report.targetType === "CALL";

  // A captura é prova privada: vem por quem tem sessão de admin (o storage exige moderador).
  const captureUrl =
    data?.media?.cdnUrl || (data?.media?.objectKey ? `/api/storage/${data.media.objectKey}` : "");

  const acoes: {
    id: ModeracaoAcao;
    label: string;
    variant: "default" | "outline" | "destructive";
  }[] = isCompany
    ? [
        { id: "empresa", label: texts.moderacaoReview.removeCompany, variant: "destructive" },
        { id: "avisar", label: texts.moderacaoReview.warn, variant: "outline" },
      ]
    : isCall
      ? [
          { id: "penalizar", label: texts.moderacaoReview.penalize, variant: "default" },
          { id: "avisar", label: texts.moderacaoReview.warn, variant: "outline" },
          { id: "banir", label: texts.moderacaoReview.ban, variant: "destructive" },
        ]
      : [
          { id: "penalizar", label: texts.moderacaoReview.penalize, variant: "default" },
          { id: "avisar", label: texts.moderacaoReview.warn, variant: "outline" },
          { id: "excluir", label: texts.moderacaoReview.deletePost, variant: "outline" },
          { id: "banir", label: texts.moderacaoReview.ban, variant: "destructive" },
        ];

  if (error) {
    const missing = isNotFoundError(error);
    const semAcesso = error instanceof ApiError && (error.status === 401 || error.status === 403);
    return (
      <AppContainer>
        <RouteFallbackView
          icon={missing ? FileQuestion : semAcesso ? ShieldAlert : TriangleAlert}
          title={
            missing
              ? texts.moderacaoReview.notFound
              : semAcesso
                ? texts.moderacaoReview.forbidden
                : texts.root.error.title
          }
          description={
            missing
              ? texts.moderacaoReview.notFoundDescription
              : semAcesso
                ? undefined
                : texts.root.error.description
          }
          backHref="/moderacao"
          backLabel={texts.sanctions.moderationTitle}
          retryLabel={missing || semAcesso ? undefined : texts.root.error.retry}
          onRetry={missing || semAcesso ? undefined : () => void refetch()}
        />
      </AppContainer>
    );
  }

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">{texts.moderacaoReview.title}</h1>

        {isLoading && <p className="text-sm text-muted-foreground">{texts.common.loading}</p>}

        {data && (
          <>
            <section className="surface-card space-y-2 p-4 text-sm">
              <p>
                <span className="text-muted-foreground">{texts.moderacaoReview.type}: </span>

                <span className="font-medium">{data.report.reason}</span>

                <span className="text-muted-foreground">
                  {" "}
                  · {data.report.targetType.toLowerCase()}
                </span>
              </p>

              <p>
                <span className="text-muted-foreground">{texts.moderacaoReview.reporter}: </span>
                {data.reporter}
              </p>

              <p>
                <span className="text-muted-foreground">{texts.moderacaoReview.reported}: </span>
                {data.author || texts.moderacaoReview.noAuthor}
              </p>

              <p className="text-xs text-text-date">#{data.report.id}</p>
            </section>

            {data.content && (
              <section className="surface-card p-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-subtle">
                  {texts.moderacaoReview.content}
                </p>

                <p className="whitespace-pre-wrap break-words text-sm">{data.content}</p>
              </section>
            )}

            {data.call && (
              <section className="surface-card space-y-2 p-4">
                <p className="text-xs font-medium uppercase tracking-wider text-text-subtle">
                  {texts.moderacaoReview.capture}
                </p>

                {captureUrl ? (
                  <img
                    src={captureUrl}
                    alt={texts.moderacaoReview.capture}
                    className="w-full rounded-xl border border-border-soft"
                  />
                ) : (
                  <p className="text-sm text-text-muted">{texts.moderacaoReview.captureMissing}</p>
                )}

                {data.call.participants.length > 0 && (
                  <p className="text-xs text-text-subtle">
                    {texts.moderacaoReview.participants}: {data.call.participants.join(", ")}
                  </p>
                )}

                {/* O horário da denúncia já vinha na resposta e não aparecia: sem ele, a
                    captura não se ancora no momento em que a pessoa relatou o caso. */}
                <Badge variant="outline">
                  {texts.moderacaoReview.reportedAt(dataHora(data.call.reportedAt))}
                </Badge>
              </section>
            )}

            <section className="surface-card space-y-2 p-4">
              <p className="text-xs text-muted-foreground">{texts.moderacaoReview.confirmHint}</p>

              <div className="flex flex-wrap gap-2">
                {acoes.map((action) => (
                  <Button
                    key={action.id}
                    variant={action.variant}
                    className={`rounded-full ${acao === action.id ? "ring-2 ring-primary" : ""}`}
                    disabled={apply.isPending || data.report.status !== "PENDING"}
                    onClick={() => apply.mutate(action.id)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>

              {apply.isPending && (
                <p className="text-xs text-muted-foreground">{texts.common.sending}</p>
              )}

              {apply.isSuccess && (
                <p className="text-sm text-growth">{texts.moderacaoReview.applied}</p>
              )}

              {apply.isError && (
                <p className="text-sm text-destructive">{texts.moderacaoReview.actionError}</p>
              )}

              {data.report.status !== "PENDING" && (
                <p className="text-xs text-text-date">{texts.moderacaoReview.alreadyReviewed}</p>
              )}
            </section>
          </>
        )}
      </div>
    </AppContainer>
  );
}
