import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, useMatchRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import { EmptyState, LoadingState } from "@rede-enois/design-system/ui";
import { FolderKanban, TriangleAlert } from "lucide-react";

import { communityProjectsApi } from "@/lib/api";
import { isNotFoundError, throwNotFoundOn404 } from "@/lib/route-not-found";

import { AppContainer } from "@/components/app-container";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";

export const Route = createFileRoute("/projetos/$username")({
  loader: async ({ params, location }) => {
    // Rota-mãe de /projetos/$username/$projectSlug: no detalhe quem carrega é o filho.
    if (location.pathname.replace(/\/+$/, "").split("/").filter(Boolean).length > 2) return null;
    try {
      return await communityProjectsApi.byUser(params.username);
    } catch (error) {
      throwNotFoundOn404(error);
    }
  },
  head: ({ params }) => ({
    meta: [{ title: `${params.username} · ${texts.projects.seoTitle}` }],
  }),
  notFoundComponent: () => (
    <AppContainer>
      <RouteFallbackView
        icon={FolderKanban}
        title={texts.projects.creatorNotFound}
        backHref="/projetos"
        backLabel={texts.projects.title}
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
        backLabel={texts.projects.title}
      />
    </AppContainer>
  ),
  component: CreatorProjects,
});

/** Página do criador: precisa do Outlet para /projetos/{user}/{slug} renderizar o detalhe. */
function CreatorProjects() {
  const { username } = Route.useParams();
  const matchRoute = useMatchRoute();
  const isDetail = matchRoute({ to: "/projetos/$username/$projectSlug", fuzzy: true });

  const loaded = Route.useLoaderData();
  const projects = useQuery({
    queryKey: ["projects", "user", username],
    queryFn: () => communityProjectsApi.byUser(username),
    retry: false,
    ...(loaded ? { initialData: loaded } : {}),
  });

  if (isDetail) {
    return <Outlet />;
  }

  if (projects.isError) {
    const missing = isNotFoundError(projects.error);
    return (
      <AppContainer>
        <RouteFallbackView
          icon={missing ? FolderKanban : TriangleAlert}
          title={missing ? texts.projects.creatorNotFound : texts.root.error.title}
          description={missing ? undefined : texts.root.error.description}
          retryLabel={missing ? undefined : texts.root.error.retry}
          onRetry={missing ? undefined : () => void projects.refetch()}
          backHref="/projetos"
          backLabel={texts.projects.title}
        />
      </AppContainer>
    );
  }

  if (projects.isLoading) {
    return (
      <AppContainer>
        <LoadingState />
      </AppContainer>
    );
  }

  const items = projects.data ?? [];

  return (
    <AppContainer>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{username}</h1>

          <p className="text-sm text-text-subtle">{texts.projects.title}</p>
        </header>

        {items.length === 0 ? (
          <div className="surface-card">
            <EmptyState
              icon={FolderKanban}
              title={texts.projects.empty}
              description={texts.projects.emptyHint}
            />
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((project) => (
              <li key={project.id}>
                <Link
                  to="/projetos/$username/$projectSlug"
                  params={{ username, projectSlug: project.slug }}
                  className="surface-card block h-full p-4"
                >
                  <h2 className="line-clamp-2 font-semibold text-text-strong">{project.title}</h2>

                  <p className="mt-1 line-clamp-2 text-sm text-text-subtle">
                    {project.shortDescription || project.description || " "}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppContainer>
  );
}
