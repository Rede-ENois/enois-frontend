import { useQuery } from "@tanstack/react-query";

import {
  FeaturedProjectCard as FeaturedProjectCardView,
  type FeaturedProjectData,
} from "@rede-enois/design-system/domain";

import { communityProjectsApi } from "@/lib/api";

/**
 * "Projeto em destaque" no rail do feed: um projeto publicado sorteado pelo servidor a cada
 * carga. Sem projeto elegível o card some; erro e carregamento ficam dentro do próprio cartão.
 */
export function FeaturedProjectCard({ enabled }: { enabled: boolean }) {
  const featured = useQuery({
    queryKey: ["projects", "featured"],
    queryFn: async () => (await communityProjectsApi.featured()) ?? null,
    enabled,
    staleTime: 0,
  });

  const project = featured.data;
  const data: FeaturedProjectData | null =
    enabled && project
      ? {
          title: project.title,
          summary: project.shortDescription || project.description,
          author: project.username,
          cover: project.cover,
          category: project.category,
          href: project.username
            ? `/projetos/${encodeURIComponent(project.username)}/${encodeURIComponent(project.slug)}`
            : "/projetos",
        }
      : null;

  return (
    <FeaturedProjectCardView
      project={data}
      projectsHref="/projetos"
      loading={enabled && featured.isLoading}
      error={enabled && featured.isError}
      onRetry={enabled ? () => void featured.refetch() : undefined}
    />
  );
}
