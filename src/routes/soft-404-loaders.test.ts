import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

/**
 * O loader é quem transforma o status da API em HTTP de verdade: 404 vira `notFound()` (status
 * 404 no SSR), 5xx/rede sobe para o `errorComponent` e, nos conteúdos que só o dono enxerga,
 * o 404 do SSR com pista de sessão fica para o cliente tentar de novo com cookie.
 */

const mocks = vi.hoisted(() => ({
  authHint: false,
  jobsGet: vi.fn(),
  companiesBySlug: vi.fn(),
  groupsGet: vi.fn(),
  roleplayGet: vi.fn(),
  feedGet: vi.fn(),
  mediaGet: vi.fn(),
  gamesDeveloper: vi.fn(),
  gamesBySlug: vi.fn(),
  projectsByUser: vi.fn(),
  projectsBySlug: vi.fn(),
  corporateByUsername: vi.fn(),
  blogsGet: vi.fn(),
  communitiesGet: vi.fn(),
}));

vi.mock("@/lib/auth-hint", () => ({ readAuthHint: () => mocks.authHint }));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  notFound: () => ({ __notFound: true }),
  Link: () => null,
  Outlet: () => null,
  useNavigate: () => vi.fn(),
  useRouter: () => ({ invalidate: vi.fn(), navigate: vi.fn() }),
  useMatchRoute: () => () => false,
  useParams: () => ({}),
  useSearch: () => ({}),
  redirect: (options: unknown) => ({ __redirect: options }),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const original = await importOriginal<Record<string, Record<string, unknown>>>();
  return {
    ...original,
    jobsApi: { ...original.jobsApi, get: mocks.jobsGet },
    companiesApi: { ...original.companiesApi, bySlug: mocks.companiesBySlug },
    groupsApi: { ...original.groupsApi, get: mocks.groupsGet },
    roleplayApi: { ...original.roleplayApi, get: mocks.roleplayGet },
    feedApi: { ...original.feedApi, get: mocks.feedGet },
    mediaApi: { ...original.mediaApi, get: mocks.mediaGet },
    gamesApi: {
      ...original.gamesApi,
      developer: mocks.gamesDeveloper,
      bySlug: mocks.gamesBySlug,
    },
    communityProjectsApi: {
      ...original.communityProjectsApi,
      byUser: mocks.projectsByUser,
      bySlug: mocks.projectsBySlug,
    },
    corporateApi: { ...original.corporateApi, byUsername: mocks.corporateByUsername },
    communitiesApi: { ...original.communitiesApi, get: mocks.communitiesGet },
  };
});

vi.mock("@/lib/api/blogs", async (importOriginal) => {
  const original = await importOriginal<{ blogsApi: Record<string, unknown> }>();
  return { ...original, blogsApi: { ...original.blogsApi, get: mocks.blogsGet } };
});

const { Route: PostRoute } = await import("./post.$postId");
const { Route: JobRoute } = await import("./vagas.$jobId");
const { Route: CompanyRoute } = await import("./empresa.$slug");
const { Route: GroupRoute } = await import("./grupos.$slug");
const { Route: RoleplayRoute } = await import("./roleplay.$slug");
const { Route: DeveloperRoute } = await import("./games.$username");
const { Route: GameRoute } = await import("./games.$username.$gameSlug");
const { Route: ProjectsRoute } = await import("./projetos.$username");
const { Route: ProjectRoute } = await import("./projetos.$username.$projectSlug");
const { Route: ProfessionalRoute } = await import("./profissional_.$username");
const { Route: BlogRoute } = await import("./blog.$username");
const { Route: CommunityRoute } = await import("./comunidades.$communityId");
const { Route: BlogPostRoute } = await import("./blog.$username_.$postId");

const loaderOf = (route: unknown) =>
  (
    route as {
      options: {
        loader: (args: {
          params: Record<string, string>;
          location?: { pathname: string };
        }) => Promise<unknown>;
      };
    }
  ).options.loader;

const notFound = new ApiError(404, "NOT_FOUND", "não encontrado");
const serverError = new ApiError(500, "INTERNAL_ERROR", "estourou");
const networkError = new TypeError("Failed to fetch");

const publicRoutes = () => [
  {
    name: "vaga",
    fail: (error: unknown) => mocks.jobsGet.mockRejectedValueOnce(error),
    load: () => loaderOf(JobRoute)({ params: { jobId: "vaga-1" } }),
  },
  {
    name: "empresa",
    fail: (error: unknown) => mocks.companiesBySlug.mockRejectedValueOnce(error),
    load: () => loaderOf(CompanyRoute)({ params: { slug: "acme" } }),
  },
  {
    name: "grupo",
    fail: (error: unknown) => mocks.groupsGet.mockRejectedValueOnce(error),
    load: () => loaderOf(GroupRoute)({ params: { slug: "grupo-1" } }),
  },
  {
    name: "campanha de roleplay",
    fail: (error: unknown) => mocks.roleplayGet.mockRejectedValueOnce(error),
    load: () => loaderOf(RoleplayRoute)({ params: { slug: "campanha-1" } }),
  },
  {
    name: "perfil profissional",
    fail: (error: unknown) => mocks.corporateByUsername.mockRejectedValueOnce(error),
    load: () => loaderOf(ProfessionalRoute)({ params: { username: "ana" } }),
  },
  {
    name: "lista de projetos do criador",
    fail: (error: unknown) => mocks.projectsByUser.mockRejectedValueOnce(error),
    load: () =>
      loaderOf(ProjectsRoute)({
        params: { username: "ana" },
        location: { pathname: "/projetos/ana" },
      }),
  },
  {
    name: "blog",
    fail: (error: unknown) => mocks.blogsGet.mockRejectedValueOnce(error),
    load: () => loaderOf(BlogRoute)({ params: { username: "ana" } }),
  },
  {
    name: "comunidade",
    fail: (error: unknown) => mocks.communitiesGet.mockRejectedValueOnce(error),
    load: () => loaderOf(CommunityRoute)({ params: { communityId: "comunidade-1" } }),
  },
  {
    name: "post do blog",
    fail: (error: unknown) => mocks.blogsGet.mockRejectedValueOnce(error),
    load: () => loaderOf(BlogPostRoute)({ params: { username: "ana", postId: "post-1" } }),
  },
];

const ownerOnlyRoutes = () => [
  {
    name: "post de comunidade privada",
    fail: (error: unknown) => mocks.feedGet.mockRejectedValueOnce(error),
    load: () => loaderOf(PostRoute)({ params: { postId: "post-1" } }),
    deferred: { post: null, media: null },
  },
  {
    name: "página de criador de jogos",
    fail: (error: unknown) => mocks.gamesDeveloper.mockRejectedValueOnce(error),
    load: () =>
      loaderOf(DeveloperRoute)({
        params: { username: "dev" },
        location: { pathname: "/games/dev" },
      }),
    deferred: null,
  },
  {
    name: "detalhe do jogo",
    fail: (error: unknown) => mocks.gamesBySlug.mockRejectedValueOnce(error),
    load: () => loaderOf(GameRoute)({ params: { username: "dev", gameSlug: "jogo" } }),
    deferred: null,
  },
  {
    name: "detalhe do projeto",
    fail: (error: unknown) => mocks.projectsBySlug.mockRejectedValueOnce(error),
    load: () => loaderOf(ProjectRoute)({ params: { username: "ana", projectSlug: "app" } }),
    deferred: null,
  },
];

describe("loaders das rotas dinâmicas: 404 real e falha de carregamento", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authHint = false;
  });

  it("404 da API vira notFound()", async () => {
    for (const route of publicRoutes()) {
      route.fail(notFound);
      await expect(route.load(), route.name).rejects.toEqual({ __notFound: true });
    }
  });

  it("5xx, 429 e falha de rede sobem em vez de virar 'não encontrado'", async () => {
    for (const route of publicRoutes()) {
      route.fail(serverError);
      await expect(route.load(), route.name).rejects.toMatchObject({ status: 500 });

      route.fail(new ApiError(429, "RATE_LIMITED", "devagar"));
      await expect(route.load(), route.name).rejects.toMatchObject({ status: 429 });

      route.fail(networkError);
      await expect(route.load(), route.name).rejects.toBeInstanceOf(TypeError);
    }
  });

  it("404 no SSR sem pista de sessão é 404 de verdade também nos conteúdos do dono", async () => {
    for (const route of ownerOnlyRoutes()) {
      route.fail(notFound);
      await expect(route.load(), route.name).rejects.toEqual({ __notFound: true });
    }
  });

  it("5xx e falha de rede sobem nos conteúdos do dono", async () => {
    for (const route of ownerOnlyRoutes()) {
      route.fail(serverError);
      await expect(route.load(), route.name).rejects.toMatchObject({ status: 500 });

      route.fail(networkError);
      await expect(route.load(), route.name).rejects.toBeInstanceOf(TypeError);
    }
  });

  it("404 no SSR com pista de sessão fica para o cliente buscar com cookie", async () => {
    mocks.authHint = true;
    for (const route of ownerOnlyRoutes()) {
      route.fail(notFound);
      await expect(route.load(), route.name).resolves.toEqual(route.deferred);
    }
  });

  it("no cliente, a pista de sessão não segura o 404", async () => {
    mocks.authHint = true;
    vi.stubGlobal("window", {});
    try {
      for (const route of ownerOnlyRoutes()) {
        route.fail(notFound);
        await expect(route.load(), route.name).rejects.toEqual({ __notFound: true });
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("post do blog: post inexistente na lista vira notFound()", async () => {
    mocks.blogsGet.mockResolvedValueOnce({ items: [] });
    await expect(
      loaderOf(BlogPostRoute)({ params: { username: "ana", postId: "sumiu" } }),
    ).rejects.toEqual({ __notFound: true });
  });

  it("rotas-mãe de criador não carregam o filho (o detalhe busca o próprio dado)", async () => {
    await expect(
      loaderOf(DeveloperRoute)({
        params: { username: "dev" },
        location: { pathname: "/games/dev/jogo" },
      }),
    ).resolves.toBeNull();
    await expect(
      loaderOf(ProjectsRoute)({
        params: { username: "ana" },
        location: { pathname: "/projetos/ana/app" },
      }),
    ).resolves.toBeNull();
    expect(mocks.gamesDeveloper).not.toHaveBeenCalled();
    expect(mocks.projectsByUser).not.toHaveBeenCalled();
  });

  it("caminho felizes continuam devolvendo o dado da API", async () => {
    const job = { id: "vaga-1", title: "Backend" };
    mocks.jobsGet.mockResolvedValueOnce(job);
    await expect(loaderOf(JobRoute)({ params: { jobId: "vaga-1" } })).resolves.toBe(job);

    const game = { slug: "jogo", title: "Jogo" };
    mocks.gamesBySlug.mockResolvedValueOnce(game);
    await expect(
      loaderOf(GameRoute)({ params: { username: "dev", gameSlug: "jogo" } }),
    ).resolves.toBe(game);

    const project = { slug: "app", title: "App" };
    mocks.projectsBySlug.mockResolvedValueOnce(project);
    await expect(
      loaderOf(ProjectRoute)({ params: { username: "ana", projectSlug: "app" } }),
    ).resolves.toBe(project);
  });
});
