// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * "Publicações recentes" começa com respiro igual ao de entre os cards (#1330): a lista abre
 * abaixo da faixa das abas e o primeiro card encostava nela, porque o `space-y-4` só espaça ENTRE
 * os itens. O espaço é da lista, não do card.
 */

const posts = [
  { id: "p-1", content: "primeiro" },
  { id: "p-2", content: "segundo" },
  { id: "p-3", content: "terceiro" },
];

const mocks = vi.hoisted(() => ({
  meId: "u-dono" as string | null,
  tab: "ALL" as string,
  posts: [] as unknown[],
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useLoaderData: () => ({
      user: {
        id: "u-dono",
        username: "ana",
        name: "Ana Souza",
        banido: false,
        birthdayToday: false,
        skills: [],
        goals: [],
        externalLinks: [],
      },
    }),
  }),
  useNavigate: () => () => undefined,
  Link: (props: Record<string, React.ReactNode>) => <a>{props.children}</a>,
  notFound: () => undefined,
}));
vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({
    user: mocks.meId ? { id: mocks.meId } : null,
    requireAuth: () => undefined,
  }),
  useIsAuthenticated: () => mocks.meId !== null,
}));
vi.mock("@/lib/use-professional-identity", () => ({
  useProfessionalIdentity: () => ({ applicant: null, professionalSetupHref: null }),
}));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({
    status: "idle",
    progress: 0,
    upload: vi.fn().mockResolvedValue({ mediaId: "m1", cdnUrl: "https://cdn.test/a.jpg" }),
    uploadAll: vi.fn(),
    cancel: vi.fn(),
  }),
}));
vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  contributorSealsApi: {},
  feedApi: {
    listByUserId: vi.fn(async () => ({ items: mocks.posts, nextCursor: null })),
    listReplies: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
  },
  gamesApi: {},
  messagesApi: {},
  networkApi: {},
  profileApi: {
    me: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue({}),
  },
  rankingApi: {},
  recommendationsApi: {},
  authApi: { me: vi.fn().mockResolvedValue(null) },
}));
vi.mock("@/lib/api/media", () => ({ resolveCdnUrl: (url: string | null) => url ?? "" }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
// Componentes fora do gesto em teste: stub de uma linha cada, para a rota montar enxuta.
const Stub = ({ children }: { children?: React.ReactNode }) => <>{children ?? null}</>;
const PerfilStub = ({ user }: { user: { name: string } }) => <h2>{user.name}</h2>;
vi.mock("@/components/appearance/appearance-dialog", () => ({ AppearanceDialog: Stub }));
vi.mock("@/components/appearance/profile-look-dialog", () => ({ ProfileLookDialog: Stub }));
vi.mock("@/components/banner-html-frame", () => ({ BannerHtmlFrame: Stub }));
vi.mock("@/components/block-user-dialog", () => ({ BlockUserDialog: Stub }));
vi.mock("@/components/edit-profile-dialog", () => ({ EditProfileDialog: Stub }));
vi.mock("@/components/events/saci-spot", () => ({ SaciSpot: Stub }));
vi.mock("@/components/mute-user-dialog", () => ({ MuteUserDialog: Stub }));
vi.mock("@/components/post-card", () => ({
  PostCard: ({ post }: { post: { id: string } }) => <div>{post.id}</div>,
}));
vi.mock("@/components/post/report-dialog", () => ({ ReportDialog: Stub }));
vi.mock("@/components/post/rich-text", () => ({ RichText: Stub }));
vi.mock("@/components/post/sandboxed-html-frame", () => ({ SandboxedHtmlFrame: Stub }));
vi.mock("@/components/presence-indicator", () => ({ PresenceIndicator: Stub }));
vi.mock("@/components/profile-banner-dialog", () => ({ ProfileBannerDialog: Stub }));
vi.mock("@/components/profile-bio-dialog", () => ({ ProfileBioDialog: Stub }));
vi.mock("@/components/profile-resume-dialog", () => ({ ProfileResumeDialog: Stub }));
vi.mock("@/components/profile-seals", () => ({ ProfileSeals: Stub }));
vi.mock("@/components/profile/experiences-section", () => ({ ProfileExperiencesSection: Stub }));
vi.mock("@/components/profile/profile-city-dialog", () => ({ ProfileCityDialog: Stub }));
vi.mock("@/components/profile/profile-community-shelf", () => ({
  ProfileCommunityShelf: Stub,
}));
vi.mock("@/components/profile/profile-explore-panel", () => ({ ProfileExplorePanel: Stub }));
vi.mock("@/components/profile/profile-gamification-panel", () => ({
  ProfileGamificationPanel: Stub,
}));
vi.mock("@/components/profile/profile-network-dialog", () => ({ ProfileNetworkDialog: Stub }));
vi.mock("@/components/profile/profile-peek", () => ({ ProfilePeek: Stub }));
vi.mock("@/components/profile/profile-quick-composer", () => ({ ProfileQuickComposer: Stub }));
vi.mock("@/components/profile/profile-status-dialog", () => ({ ProfileStatusDialog: Stub }));
vi.mock("@/components/profile/projects-section", () => ({ ProfileProjectsSection: Stub }));
vi.mock("@/components/verified-contributor-prompt", () => ({ VerifiedContributorPrompt: Stub }));
vi.mock("@rede-enois/design-system/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/domain")>();
  return {
    ...actual,
    ProfileCard: ({ profile, bio }: { profile: { name: string }; bio?: React.ReactNode }) => (
      <section>
        <PerfilStub user={profile} />
        {bio}
      </section>
    ),
    ProfileContentTabs: (props: { onTabChange: (tab: string) => void; activeTab: string }) => {
      mocks.tab = props.activeTab;
      return (
        <button type="button" onClick={() => props.onTabChange("POSTS")}>
          aba
        </button>
      );
    },
  };
});

const { Route } = await import("./perfil.$username");
const Profile = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

/** A lista de "Publicações recentes", achada pelo texto do primeiro card, subindo até o card. */
const listaDaSecao = (host: HTMLElement): HTMLElement | null => {
  const primeiro = Array.from(host.querySelectorAll("div")).find((el) => el.textContent === "p-1");
  return primeiro?.parentElement ?? null;
};

describe("o respiro acima do primeiro card de Publicações recentes (#1330)", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const render = async () => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <Profile />
        </QueryClientProvider>,
      );
    });
    await settle();
    await settle();
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.meId = "u-outro";
    mocks.tab = "ALL";
    mocks.posts = posts;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("a lista dos cards tem o mesmo espaçamento no topo e entre os cards", async () => {
    await render();

    const lista = listaDaSecao(host);
    expect(lista).not.toBeNull();
    const classes = (lista?.getAttribute("class") ?? "").split(/\s+/);
    expect(classes).toContain("space-y-4");
    expect(classes).toContain("pt-4");
  });

  it("o espaço é da lista, não do card: o card não ganha margem própria", async () => {
    await render();

    const card = Array.from(host.querySelectorAll("div")).find((el) => el.textContent === "p-1");
    expect(card?.getAttribute("class")).toBeNull();
  });

  it("vale também na aba que troca o conteúdo da lista", async () => {
    await render();

    const aba = host.querySelector("button");
    await act(async () => {
      aba?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();

    const lista = listaDaSecao(host);
    expect(mocks.tab).toBe("POSTS");
    expect((lista?.getAttribute("class") ?? "").split(/\s+/)).toEqual(
      expect.arrayContaining(["space-y-4", "pt-4"]),
    );
  });
});
