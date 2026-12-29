// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "u-dono",
    username: "ana",
    name: "Ana Souza",
    banner: "https://cdn.test/capa-antiga.jpg",
    bannerHtml: "<section>capa HTML antiga</section>",
    avatar: "https://cdn.test/avatar-antigo.jpg",
    banido: false,
    skills: [],
    goals: [],
    externalLinks: [],
  },
  meId: "u-dono" as string | null,
  upload: vi.fn(),
  update: vi.fn(),
  profileGet: vi.fn(),
  toast: vi.fn(),
  crop: null as null | { aspect: number; onCropComplete: (blob: Blob) => Promise<void> },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useLoaderData: () => ({ user: mocks.user }),
  }),
  useNavigate: () => () => undefined,
  useRouter: () => ({ invalidate: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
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
    upload: mocks.upload,
    uploadAll: vi.fn(),
    cancel: vi.fn(),
  }),
}));

vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  contributorSealsApi: { byUsername: vi.fn().mockResolvedValue([]) },
  feedApi: {
    listByUserId: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
    listReplies: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
    pinnedOnProfile: vi.fn().mockResolvedValue(null),
  },
  gamesApi: { developer: vi.fn().mockResolvedValue({ games: [], links: [] }) },
  messagesApi: {},
  networkApi: {},
  profileApi: {
    get: mocks.profileGet,
    me: vi.fn().mockResolvedValue(null),
    update: mocks.update,
  },
  rankingApi: { list: vi.fn().mockResolvedValue([]) },
  recommendationsApi: { listReceived: vi.fn().mockResolvedValue([]) },
  authApi: { me: vi.fn().mockResolvedValue(null) },
}));

vi.mock("@/lib/api-client", () => ({ randomUUID: () => "request-id" }));
vi.mock("@/lib/api/media", () => ({ resolveCdnUrl: (url: string | null) => url ?? "" }));
vi.mock("@/lib/admin/use-is-platform-admin", () => ({ useIsPlatformAdmin: () => false }));
vi.mock("@/lib/conversation-error", () => ({ conversationErrorMessage: () => "erro" }));
vi.mock("@/lib/cosmetics", () => ({ profileCardData: () => ({}) }));
vi.mock("@/lib/emotes/birthday-stickers", () => ({ BIRTHDAY_CELEBRATION_STICKERS: [] }));
vi.mock("@/lib/feed/repeated-posts", () => ({
  withoutRepeatedPosts: (pages: unknown[]) => pages,
}));
vi.mock("@/lib/media/cropped-file", () => ({
  croppedFile: (blob: Blob) => new File([blob], "crop.jpg", { type: blob.type }),
}));
vi.mock("@/lib/network/connection-action", () => ({ connectionAction: () => null }));
vi.mock("@/lib/open-graph", () => ({ buildShareTags: () => [] }));
vi.mock("@/lib/portfolio/use-my-portfolio-entry", () => ({
  useMyPortfolioEntry: () => ({ isSuccess: false }),
}));
vi.mock("@/lib/profile-name-style", () => ({ authorNameStyle: () => ({}) }));
vi.mock("@/lib/profile/profile-look", () => ({ resolveProfileLook: () => null }));
vi.mock("@/lib/query-options/profiles", () => ({
  profileQueries: { byId: (id: string) => ({ queryKey: ["profile", id], queryFn: vi.fn() }) },
}));
vi.mock("@/lib/seo", () => ({
  canonicalLink: () => ({}),
  canonicalUrl: () => "",
  jsonLd: () => ({}),
  profileJsonLd: () => ({}),
}));
vi.mock("@/lib/soundcloud-embed", () => ({ isApprovedSoundCloudEmbed: () => false }));

vi.mock("@/stores/preferences.store", () => ({
  usePreferencesStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      displayNameFont: null,
      displayNameColor: null,
      displayNameTheme: null,
      theme: "light",
    }),
}));

const Stub = ({ children }: { children?: React.ReactNode }) => <>{children ?? null}</>;
vi.mock("@/components/admin/admin-profile-panel", () => ({ AdminProfilePanel: Stub }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/banner-html-frame", () => ({
  BannerHtmlFrame: ({ html }: { html: string }) => <div data-testid="banner-html">{html}</div>,
}));
vi.mock("@/components/block-user-dialog", () => ({ BlockUserDialog: Stub }));
vi.mock("@/components/design-system/profile-card-actions", () => ({ ProfileActionsRow: Stub }));
vi.mock("@/components/edit-profile-dialog", () => ({ EditProfileDialog: Stub }));
vi.mock("@/components/events/saci-spot", () => ({ SaciSpot: Stub }));
vi.mock("@/components/mute-user-dialog", () => ({ MuteUserDialog: Stub }));
vi.mock("@/components/post-card", () => ({ PostCard: Stub }));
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
vi.mock("@/components/profile/profile-community-shelf", () => ({ ProfileCommunityShelf: Stub }));
vi.mock("@/components/profile/profile-explore-panel", () => ({ ProfileExplorePanel: Stub }));
vi.mock("@/components/profile/profile-gamification-panel", () => ({
  ProfileGamificationPanel: Stub,
}));
vi.mock("@/components/profile/profile-network-dialog", () => ({ ProfileNetworkDialog: Stub }));
vi.mock("@/components/profile/profile-peek", () => ({ ProfilePeek: Stub }));
vi.mock("@/components/profile/profile-quick-composer", () => ({ ProfileQuickComposer: Stub }));
vi.mock("@/components/profile/profile-status-dialog", () => ({ ProfileStatusDialog: Stub }));
vi.mock("@/components/profile/projects-section", () => ({ ProfileProjectsSection: Stub }));
vi.mock("@/components/profile/recruiter-mode-switch", () => ({ RecruiterModeSwitch: Stub }));
vi.mock("@/components/verified-contributor-prompt", () => ({ VerifiedContributorPrompt: Stub }));

vi.mock("@rede-enois/design-system/domain", () => ({
  BirthdayCelebration: Stub,
  BirthdaySeal: Stub,
  ContributorTag: Stub,
  DiarioLinhaTempo: Stub,
  HumanitySeal: Stub,
  PostCardSkeletons: Stub,
  ProfileCard: ({ bannerSlot }: { bannerSlot?: React.ReactNode }) => (
    <div data-testid="profile-card">{bannerSlot}</div>
  ),
  ProfileContentTabs: Stub,
  ProfileEditMenu: Stub,
  ProfilePhotoCarousel: Stub,
  ProfileReplyCard: Stub,
  ProfileThemeScope: Stub,
  StyledName: Stub,
  UserAvatar: Stub,
}));

vi.mock("@rede-enois/design-system/patterns", () => ({
  ImageCropDialog: (props: NonNullable<typeof mocks.crop>) => {
    mocks.crop = props;
    return <div data-testid="crop-dialog" />;
  },
  InfiniteScroll: Stub,
  LocationLine: Stub,
  formatLocation: () => "",
}));

vi.mock("@rede-enois/design-system/ui", () => ({
  Button: ({ children }: { children?: React.ReactNode }) => <button>{children}</button>,
  Dialog: Stub,
  DialogContent: Stub,
  DialogHeader: Stub,
  DialogTitle: Stub,
  DialogTrigger: Stub,
  Textarea: Stub,
  useToast: () => ({ toast: mocks.toast }),
}));

const { Route } = await import("./perfil.$username");
const Profile = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component;

describe("envio da capa no perfil", () => {
  let root: Root;
  let host: HTMLDivElement;
  let client: QueryClient;

  const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)));

  const pick = async (index: number, file: File) => {
    const input = host.querySelectorAll<HTMLInputElement>('input[type="file"][accept="image/*"]')[
      index
    ];
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
    await settle();
  };

  const expectHtmlCover = () => {
    expect(host.querySelector('[data-testid="banner-html"]')?.textContent).toBe(
      "<section>capa HTML antiga</section>",
    );
  };

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    URL.createObjectURL = vi.fn(() => "blob:picked");
    URL.revokeObjectURL = vi.fn();
    mocks.meId = "u-dono";
    mocks.crop = null;
    mocks.upload
      .mockReset()
      .mockResolvedValue({ mediaId: "m1", cdnUrl: "https://cdn.test/nova.jpg" });
    mocks.update.mockReset().mockResolvedValue({});
    mocks.profileGet.mockReset().mockResolvedValue(mocks.user);
    mocks.toast.mockReset();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Profile />
        </QueryClientProvider>,
      ),
    );
    await settle();
    await settle();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    client.clear();
    vi.unstubAllGlobals();
  });

  it("substitui o HTML pela foto depois de concluir o recorte", async () => {
    expectHtmlCover();
    await pick(0, new File(["foto"], "capa.png", { type: "image/png" }));

    expect(mocks.crop?.aspect).toBe(3);
    expect(mocks.upload).not.toHaveBeenCalled();

    await act(() => mocks.crop!.onCropComplete(new Blob(["recorte"], { type: "image/jpeg" })));

    expect(mocks.upload).toHaveBeenCalledWith(expect.any(File), "BANNER", "request-id");
    expect(mocks.update).toHaveBeenCalledWith({
      banner: "https://cdn.test/nova.jpg",
      bannerHtml: "",
    });
  });

  it("substitui o HTML pelo GIF sem passar pelo recorte", async () => {
    expectHtmlCover();
    await pick(0, new File(["gif"], "capa.gif", { type: "image/gif" }));

    expect(mocks.crop).toBeNull();
    expect(mocks.upload).toHaveBeenCalledWith(expect.any(File), "BANNER", "request-id");
    expect(mocks.update).toHaveBeenCalledWith({
      banner: "https://cdn.test/nova.jpg",
      bannerHtml: "",
    });
  });

  it("preserva a capa HTML quando o upload do GIF falha", async () => {
    expectHtmlCover();
    mocks.upload.mockRejectedValueOnce(new Error("falha no envio"));

    await pick(0, new File(["gif"], "capa.gif", { type: "image/gif" }));

    expect(mocks.update).not.toHaveBeenCalled();
    expectHtmlCover();
    expect(mocks.toast).toHaveBeenCalledWith(texts.profile.imageUploadError, "error");
  });

  it("troca o avatar sem alterar a capa HTML", async () => {
    expectHtmlCover();
    await pick(1, new File(["gif"], "avatar.gif", { type: "image/gif" }));

    expect(mocks.update).toHaveBeenCalledWith({ avatar: "https://cdn.test/nova.jpg" });
    expectHtmlCover();
  });
});
