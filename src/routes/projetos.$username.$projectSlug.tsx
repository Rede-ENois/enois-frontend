import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import { ProjectOwnerActions } from "@rede-enois/design-system/domain";
import { ConfirmDialog, LoadingState, useToast } from "@rede-enois/design-system/ui";
import { ArrowLeft, Code2, Globe, TriangleAlert } from "lucide-react";

import { communityProjectsApi } from "@/lib/api";
import { projectQueries } from "@/lib/query-options/projects";
import { isNotFoundError, throwNotFoundOn404UnlessSessionHint } from "@/lib/route-not-found";
import { safeHref } from "@/lib/safe-url";

import { AppContainer } from "@/components/app-container";
import { ProjectsPanelLink } from "@/components/design-system/projects-panel-link";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";
import { ProjectCover } from "@/components/projects/project-cover";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";

export const Route = createFileRoute("/projetos/$username/$projectSlug")({
  loader: async ({ params }) => {
    try {
      return await communityProjectsApi.bySlug(params.username, params.projectSlug);
    } catch (error) {
      // Projeto ainda não publicado aparece para o dono; o SSR não enxerga a sessão.
      throwNotFoundOn404UnlessSessionHint(error);
      return null;
    }
  },
  head: ({ params }) => ({
    meta: [{ title: `${params.projectSlug} · ${texts.projects.seoTitle}` }],
  }),
  notFoundComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={Globe}
        title={texts.projects.notFound}
        backHref="/projetos"
        backLabel={texts.projects.back}
      />
    </AppContainer>
  ),
  errorComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={TriangleAlert}
        title={texts.root.error.title}
        description={texts.root.error.description}
        retryLabel={texts.root.error.retry}
        backHref="/projetos"
        backLabel={texts.projects.back}
      />
    </AppContainer>
  ),
  component: ProjectDetail,
});

function ProjectDetail() {
  const { username, projectSlug } = Route.useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const loaded = Route.useLoaderData();
  const project = useQuery({
    queryKey: ["projects", "detail", username, projectSlug],
    queryFn: () => communityProjectsApi.bySlug(username, projectSlug),
    retry: false,
    ...(loaded ? { initialData: loaded } : {}),
  });

  const remove = useMutation({
    mutationFn: (projectId: string) => communityProjectsApi.remove(projectId),
    onSuccess: () => {
      setRemoving(false);
      void queryClient.invalidateQueries({ queryKey: projectQueries.all });
      toast(texts.projects.panel.removed, "success");
      void navigate({ to: "/projetos", replace: true });
    },
    onError: () => toast(texts.projects.panel.removeError, "error"),
  });

  if (project.isLoading) {
    return (
      <AppContainer>
        <LoadingState />
      </AppContainer>
    );
  }

  if (project.isError || !project.data) {
    const missing = !project.isError || isNotFoundError(project.error);
    return (
      <AppContainer>
        <RouteFallbackView
          icon={missing ? Globe : TriangleAlert}
          title={missing ? texts.projects.notFound : texts.root.error.title}
          description={missing ? undefined : texts.root.error.description}
          retryLabel={missing ? undefined : texts.root.error.retry}
          onRetry={missing ? undefined : () => void project.refetch()}
          backHref="/projetos"
          backLabel={texts.projects.back}
        />
      </AppContainer>
    );
  }

  const data = project.data;
  const tags = (data.tags ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <BackLink />

        <article className="surface-card overflow-hidden">
          <ProjectCover
            src={data.cover}
            className={data.cover ? "h-56 w-full sm:h-72" : "h-40 w-full"}
          />

          <div className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1">
              {data.category && (
                <span className="inline-block rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-text">
                  {data.category}
                </span>
              )}

              <h1 className="text-2xl font-semibold tracking-tight text-text-strong">
                {data.title}
              </h1>

              <p className="text-sm text-text-subtle">
                {texts.projects.submittedBy(data.username ?? "")}
              </p>
            </div>

            {data.shortDescription && (
              <p className="text-sm font-medium text-text-strong">{data.shortDescription}</p>
            )}

            {data.description && (
              <p className="whitespace-pre-line break-words text-sm leading-relaxed text-text-subtle">
                {data.description}
              </p>
            )}

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-text-subtle"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {data.url && (
                <a href={safeHref(data.url) ?? undefined} target="_blank" rel="noopener noreferrer">
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                    <Globe className="h-4 w-4" />

                    <>{texts.projects.openProject}</>
                  </span>
                </a>
              )}

              {data.repoUrl && (
                <a
                  href={safeHref(data.repoUrl) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="inline-flex items-center gap-2 rounded-full border border-border-soft px-4 py-2 text-sm font-medium text-text-strong">
                    <Code2 className="h-4 w-4" />

                    <>{texts.projects.openRepo}</>
                  </span>
                </a>
              )}
            </div>

            {data.status !== "PUBLISHED" && (
              <p className="text-xs text-text-subtle">{texts.projects.status[data.status]}</p>
            )}
          </div>
        </article>

        {data.owned && (
          <>
            <ProjectOwnerActions
              onEdit={() => setFormOpen(true)}
              onDelete={() => setRemoving(true)}
            />
            <ProjectsPanelLink />
            <ProjectFormDialog
              open={formOpen}
              onOpenChange={setFormOpen}
              project={data}
              onSaved={(saved) => {
                if (saved.username && (saved.username !== username || saved.slug !== projectSlug)) {
                  void navigate({
                    to: "/projetos/$username/$projectSlug",
                    params: { username: saved.username, projectSlug: saved.slug },
                    replace: true,
                  });
                }
              }}
            />
            <ConfirmDialog
              open={removing}
              onOpenChange={(open) => !open && setRemoving(false)}
              title={texts.projects.panel.remove}
              description={data.title}
              confirmLabel={texts.projects.panel.remove}
              destructive
              pending={remove.isPending}
              onConfirm={() => remove.mutate(data.id)}
            />
          </>
        )}
      </div>
    </AppContainer>
  );
}

function BackLink() {
  return (
    <Link
      to="/projetos"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />

      <>{texts.projects.back}</>
    </Link>
  );
}
