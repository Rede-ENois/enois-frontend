// @vitest-environment jsdom
import { act, createElement } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { PostView } from "@/types/application/feed/post-view";
import type { PostCardProps } from "@/types/components/post/post-card-props";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Fixar uma publicação no topo do próprio perfil (#1139): a lista do perfil abre pelo fixado na aba
 * "Toda a atividade", mas nas abas filtradas ele continua com o selo e com "desafixar" — o estado do
 * botão tem de concordar com o que ele faz. E o post do `GET /pin` que não está nas páginas
 * carregadas entra na lista, em vez de ser buscado e descartado.
 */

const perfil = {
  username: "drelinx",
  id: "u-1",
  name: "Drelinx",
  postsCount: 0,
  banido: false,
  skills: [],
  goals: [],
  externalLinks: [],
};

const r = vi.hoisted(() => ({
  cards: [] as (PostCardProps & { selo: boolean; botao: "fixar" | "desafixar" | null })[],
  listByUserId: vi.fn(),
  pinnedOnProfile: vi.fn(),
  pinOnProfile: vi.fn(),
  unpinOnProfile: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useLoaderData: () => ({ user: perfil }),
  }),
  Link: ({ children }: { children?: unknown }) => children,
  notFound: () => undefined,
  useNavigate: () => () => undefined,
}));

const Stub = ({ children }: { children?: unknown }) => children ?? null;

vi.mock("@/components/app-container", () => ({ AppContainer: Stub }));
vi.mock("@/components/post-card", () => ({
  PostCard: (props: PostCardProps) => {
    const selo = Boolean(props.pinned);
    r.cards.push({
      ...props,
      selo,
      botao: !props.onTogglePin ? null : selo ? "desafixar" : "fixar",
    });
    return null;
  },
}));

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const original = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...original,
    PostCardSkeletons: () => null,
    ProfileContentTabs: (props: { onTabChange: (aba: string) => void }) =>
      createElement(
        "button",
        { "data-aba": "POSTS", onClick: () => props.onTabChange("POSTS") },
        "Posts",
      ),
    ProfileCard: (props: { profile: { name: string } }) =>
      createElement("h2", null, props.profile.name),
  };
});

vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ requireAuth: () => true, user: { id: perfil.id } }),
  useIsAuthenticated: () => true,
}));
vi.mock("@/lib/admin/use-is-platform-admin", () => ({ useIsPlatformAdmin: () => false }));
vi.mock("@/lib/use-professional-identity", () => ({
  useProfessionalIdentity: () => ({ applicant: null, professionalSetupHref: null }),
}));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({ status: "idle", progress: 0, upload: vi.fn(), cancel: vi.fn() }),
}));
vi.mock("@/lib/api/media", () => ({ resolveCdnUrl: (url: string | null) => url ?? "" }));
vi.mock("@/lib/open-graph", () => ({ buildShareTags: () => ({}) }));

vi.mock("@/lib/api", async () => {
  // O resto da árvore do perfil (selos, presença, portfolio, cosméticos) fala com a API pelo mesmo
  // módulo: cada chamada numa Promise que nunca resolve — nada aqui é o que o teste mede.
  const nomes = [
    "authApi",
    "adminNetworkApi",
    "onboardingApi",
    "parentalApi",
    "identityApi",
    "profileApi",
    "portfolioApi",
    "preferencesApi",
    "commentsApi",
    "postNotesApi",
    "developerOriginsApi",
    "reactionsApi",
    "networkApi",
    "networkParticipantApi",
    "mediaApi",
    "communitiesApi",
    "groupsApi",
    "roleplayApi",
    "colagemApi",
    "desabafosApi",
    "confessionarioApi",
    "desafiosApi",
    "termometroApi",
    "papoRetoApi",
    "muraisApi",
    "wrappedApi",
    "colecoesApi",
    "jobsApi",
    "recruitmentApi",
    "talentBanksApi",
    "eventsApi",
    "calendarApi",
    "mentorsApi",
    "messagesApi",
    "callsApi",
    "notificationsApi",
    "searchApi",
    "reportsApi",
    "sanctionsApi",
    "moderationApi",
    "monitoringApi",
    "noticesApi",
    "releaseNotesApi",
    "sealsApi",
    "contributorSealsApi",
    "doacoesApi",
    "companiesApi",
    "gamesApi",
    "projectsApi",
    "githubProfileApi",
    "communityProjectsApi",
    "freelancesApi",
    "servicesApi",
    "marketplaceApi",
    "themesApi",
    "cosmeticsApi",
    "walletApi",
    "streakApi",
    "linkedInIntegrationApi",
    "presenceApi",
    "emotesApi",
    "sealsApi",
  ] as const;
  const pendente = new Proxy(() => new Promise(() => {}), {
    get: (_, campo: string) => (campo === "then" ? undefined : pendente),
  });
  const apis = Object.fromEntries(nomes.map((n) => [n, pendente]));
  return {
    ...apis,
    ApiError: class ApiError extends Error {
      code?: string;
    },
    feedApi: {
      ...pendente,
      listByUserId: r.listByUserId,
      listReplies: () => new Promise(() => {}),
      pinnedOnProfile: r.pinnedOnProfile,
      pinOnProfile: r.pinOnProfile,
      unpinOnProfile: r.unpinOnProfile,
    },
  };
});

const { perfilComFixado, Route } = await import("./perfil.$username");
const Profile = (Route as unknown as { options: { component: () => unknown } }).options.component;

const post = (id: string, extra: Partial<PostView> = {}) =>
  ({ id, authorId: perfil.id, author: perfil, ...extra }) as unknown as PostView;

const pagina = (...items: PostView[]) => ({
  items,
  nextCursor: null,
  hasMore: false,
  total: items.length,
});

let host: HTMLDivElement;
let raiz: ReturnType<typeof createRoot>;
let client: QueryClient;

const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

/** Espera os cards entrarem no registo — os mocks não têm handlers, a espera é só de microtarefas. */
async function esperarCards(quantidade: number) {
  for (let i = 0; i < 25 && r.cards.length < quantidade; i += 1) await settle();
  if (r.cards.length < quantidade)
    throw new Error(`esperava ${quantidade} cards, veio ${r.cards.length}`);
}

/** Sobe o perfil de verdade (a rota exportada), com a atividade mockada e o resto real. */
async function montarPerfil(paginaDePosts: ReturnType<typeof pagina>, fixado: PostView | null) {
  r.cards.length = 0;
  r.listByUserId.mockImplementation(() => Promise.resolve(paginaDePosts));
  r.pinnedOnProfile.mockImplementation(() => Promise.resolve(fixado));
  const Perfil = Profile as () => ReturnType<typeof createElement>;
  await act(async () => {
    raiz.render(createElement(QueryClientProvider, { client }, createElement(Perfil)));
  });
  await esperarCards(1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  host.remove();
  client.clear();
  vi.unstubAllGlobals();
});

describe("o fixado abre o perfil na aba Toda a atividade", () => {
  it("o post fixado vai pro topo e sai do lugar cronológico, sem cópia", () => {
    const lista = [post("novo"), post("meio"), post("antigo")];
    expect(perfilComFixado(lista, null, "ALL")).toEqual({ posts: lista, pinnedId: null });

    const comSelo = perfilComFixado(lista, post("antigo"), "ALL");
    expect(comSelo.posts.map((p) => p.id)).toEqual(["antigo", "novo", "meio"]);
    expect(comSelo.pinnedId).toBe("antigo");
  });

  it("o fixado fora das páginas carregadas entra na frente", () => {
    const { posts, pinnedId } = perfilComFixado(
      [post("novo"), post("meio")],
      post("de-outra-pagina"),
      "ALL",
    );
    expect(posts.map((p) => p.id)).toEqual(["de-outra-pagina", "novo", "meio"]);
    expect(pinnedId).toBe("de-outra-pagina");
  });

  it("o fixado que já é o primeiro fica onde está", () => {
    expect(
      perfilComFixado([post("antigo"), post("novo")], post("antigo"), "ALL").posts.map((p) => p.id),
    ).toEqual(["antigo", "novo"]);
  });

  it("fora da Toda a atividade a ordem é a da aba, e o fixado que está nela continua reconhecido", () => {
    const { posts, pinnedId } = perfilComFixado(
      [post("novo"), post("antigo")],
      post("antigo"),
      "POSTS",
    );
    expect(posts.map((p) => p.id)).toEqual(["novo", "antigo"]);
    expect(pinnedId).toBe("antigo");
  });
});

describe("o card na tela", () => {
  it("na Toda a atividade, o dono vê o fixado em primeiro, com o selo e o botão de desafixar", async () => {
    await montarPerfil(pagina(post("novo"), post("post-fixado")), post("post-fixado"));
    await esperarCards(2);
    expect(r.cards.map((c) => c.post.id)).toEqual(["post-fixado", "novo"]);
    expect(r.cards.map((c) => c.selo)).toEqual([true, false]);
    expect(r.cards.map((c) => c.botao)).toEqual(["desafixar", "fixar"]);
  });

  it("numa aba filtrada, o fixado perde o lugar do topo mas mantém o selo e desafixa", async () => {
    await montarPerfil(pagina(post("novo"), post("post-fixado")), post("post-fixado"));
    await esperarCards(2);
    await act(async () => {
      (host.querySelector('[data-aba="POSTS"]') as HTMLButtonElement).click();
    });
    await esperarCards(3);
    // A aba nova recarrega a lista; os dois primeiros cards são os da Toda a atividade.
    const naAba = r.cards.slice(2);
    expect(naAba.map((c) => c.post.id)).toEqual(["novo", "post-fixado"]);
    expect(naAba.map((c) => c.selo)).toEqual([false, true]);
    expect(naAba.map((c) => c.botao)).toEqual(["fixar", "desafixar"]);
  });

  it("o post do GET /pin fora das páginas carregadas entra na lista", async () => {
    await montarPerfil(pagina(post("novo"), post("meio")), post("post-fixado"));
    await esperarCards(3);
    expect(r.cards.map((c) => c.post.id)).toEqual(["post-fixado", "novo", "meio"]);
    expect(r.cards[0].selo).toBe(true);
    expect(r.cards[0].botao).toBe("desafixar");
  });
});
