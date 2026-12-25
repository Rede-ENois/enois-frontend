import { type ChangeEvent, useCallback, useRef, useState } from "react";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, useNavigate, useRouter } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import type { PostMedia } from "@/types/application/feed/post-media";
import type { PostView } from "@/types/application/feed/post-view";
import type { ProfileReplyView } from "@/types/application/feed/profile-reply-view";
import type { ProfileAppearance } from "@/types/application/profile/profile-appearance";
import type { UpdateProfileRequest } from "@/types/application/profile/update-profile-request";
import type { ProfileCropPurpose } from "@/types/routes/profile/profile-crop-purpose";
import type { ProfilePostsListProps } from "@/types/routes/profile/profile-posts-list-props";
import type { RecommendationItemProps } from "@/types/routes/profile/recommendation-item-props";
import type { SectionProps } from "@/types/routes/profile/section-props";
import {
  BirthdayCelebration,
  BirthdaySeal,
  ContributorTag,
  DiarioLinhaTempo,
  EMPTY_PROFILE_LOOK,
  HumanitySeal,
  PostCardSkeletons,
  ProfileCard,
  ProfileContentTabs,
  ProfileEditMenu,
  ProfilePhotoCarousel,
  ProfileReplyCard,
  ProfileThemeScope,
  StyledName,
  UserAvatar,
} from "@rede-enois/design-system/domain";
import type { ProfileContentTab, ProfilePhoto } from "@rede-enois/design-system/domain";
import {
  ImageCropDialog,
  InfiniteScroll,
  LocationLine,
  formatLocation,
} from "@rede-enois/design-system/patterns";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Textarea,
  useToast,
} from "@rede-enois/design-system/ui";
import {
  BellOff,
  Briefcase,
  Camera,
  Clock,
  Flag,
  Gamepad2,
  IdCard,
  Image as ImageIcon,
  Link as LinkIcon,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Palette,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Star,
  Target,
  ThumbsUp,
  Trophy,
} from "lucide-react";

import { useIsPlatformAdmin } from "@/lib/admin/use-is-platform-admin";
import {
  ApiError,
  contributorSealsApi,
  feedApi,
  gamesApi,
  messagesApi,
  networkApi,
  profileApi,
  rankingApi,
  recommendationsApi,
} from "@/lib/api";
import { authApi } from "@/lib/api";
import { randomUUID } from "@/lib/api-client";
import { resolveCdnUrl } from "@/lib/api/media";
import { conversationErrorMessage } from "@/lib/conversation-error";
import { profileCardData } from "@/lib/cosmetics";
import { BIRTHDAY_CELEBRATION_STICKERS } from "@/lib/emotes/birthday-stickers";
import { withoutRepeatedPosts } from "@/lib/feed/repeated-posts";
import { croppedFile } from "@/lib/media/cropped-file";
import { connectionAction } from "@/lib/network/connection-action";
import { buildShareTags } from "@/lib/open-graph";
import { useMyPortfolioEntry } from "@/lib/portfolio/use-my-portfolio-entry";
import { authorNameStyle } from "@/lib/profile-name-style";
import { resolveProfileLook } from "@/lib/profile/profile-look";
import { profileQueries } from "@/lib/query-options/profiles";
import { canonicalLink, canonicalUrl, jsonLd, profileJsonLd } from "@/lib/seo";
import { isApprovedSoundCloudEmbed } from "@/lib/soundcloud-embed";
import { useAuth } from "@/lib/use-auth";
import { useMediaUpload } from "@/lib/use-media-upload";
import { useProfessionalIdentity } from "@/lib/use-professional-identity";

import { AdminProfilePanel } from "@/components/admin/admin-profile-panel";
import { AppContainer } from "@/components/app-container";
import { AppearanceDialog } from "@/components/appearance/appearance-dialog";
import { ProfileLookDialog } from "@/components/appearance/profile-look-dialog";
import { BannerHtmlFrame } from "@/components/banner-html-frame";
import { BlockUserDialog } from "@/components/block-user-dialog";
import { EditProfileDialog } from "@/components/edit-profile-dialog";
import { SaciSpot } from "@/components/events/saci-spot";
import { MuteUserDialog } from "@/components/mute-user-dialog";
import { PostCard } from "@/components/post-card";
import { ReportDialog } from "@/components/post/report-dialog";
import { RichText } from "@/components/post/rich-text";
import { SandboxedHtmlFrame } from "@/components/post/sandboxed-html-frame";
import { PresenceIndicator } from "@/components/presence-indicator";
import { ProfileBannerDialog } from "@/components/profile-banner-dialog";
import { ProfileBioDialog } from "@/components/profile-bio-dialog";
import { ProfileResumeDialog } from "@/components/profile-resume-dialog";
import { ProfileSeals } from "@/components/profile-seals";
import { ProfileExperiencesSection } from "@/components/profile/experiences-section";
import { ProfileCityDialog } from "@/components/profile/profile-city-dialog";
import { ProfileCommunityShelf } from "@/components/profile/profile-community-shelf";
import { ProfileExplorePanel } from "@/components/profile/profile-explore-panel";
import { ProfileGamificationPanel } from "@/components/profile/profile-gamification-panel";
import { ProfileNetworkDialog } from "@/components/profile/profile-network-dialog";
import { ProfilePeek } from "@/components/profile/profile-peek";
import { ProfileQuickComposer } from "@/components/profile/profile-quick-composer";
import { ProfileStatusDialog } from "@/components/profile/profile-status-dialog";
import { ProfileProjectsSection } from "@/components/profile/projects-section";
import { RecruiterModeSwitch } from "@/components/profile/recruiter-mode-switch";
import { VerifiedContributorPrompt } from "@/components/verified-contributor-prompt";

/** Paginas de "Publicacoes recentes": o mesmo tamanho do feed, para nao sobrecarregar o perfil. */
const USER_POSTS_PAGE_SIZE = 10;

export const Route = createFileRoute("/perfil/$username")({
  loader: async ({ params }) => {
    try {
      const user = await profileApi.get(params.username);
      return { user };
    } catch (error) {
      // Só o 404 é "este perfil não existe": a API responde isso para usuário inexistente ou
      // banido. Rede caída, timeout ou 5xx caem aqui também; dizer "não encontrado" neles manda a
      // pessoa procurar um problema que não é dela — o `errorComponent` oferece tentar de novo.
      if (error instanceof ApiError && error.status === 404) throw notFound();
      throw error;
    }
  },
  head: ({ loaderData, params }) => {
    const user = loaderData?.user;
    const title = texts.profile.seoTitle(user?.name ?? texts.profile.seoFallbackTitle);
    const path = `/perfil/${encodeURIComponent(params.username)}`;
    const url = canonicalUrl(path, texts.siteUrl);
    return {
      meta: [
        ...buildShareTags({
          title,
          description: user?.headline || texts.profile.seoFallbackDescription,
          url,
          imageUrl:
            resolveCdnUrl(user?.banner || user?.avatar) || `${texts.siteUrl}/icons/icon-512.png`,
          imageAlt: user?.name ? `Perfil de ${user.name} no Énóis` : title,
        }),
        { name: "robots", content: "index, follow, max-image-preview:large" },
        ...(user ? [jsonLd(profileJsonLd({ profile: user, url, siteUrl: texts.siteUrl }))] : []),
      ],
      links: [canonicalLink(path, texts.siteUrl)],
    };
  },
  notFoundComponent: () => (
    <AppContainer>
      <div className="rounded-2xl border border-border-soft bg-surface-card p-10 text-center">
        <p className="text-base font-normal text-text-strong">{texts.profile.notFound}</p>

        <Link to="/" className="mt-2 inline-block text-sm font-normal text-primary hover:underline">
          {texts.profile.backHome}
        </Link>
      </div>
    </AppContainer>
  ),
  errorComponent: () => <ProfileLoadError />,
  component: Profile,
});

function ProfileLoadError() {
  const router = useRouter();
  return (
    <AppContainer>
      <div className="rounded-2xl border border-border-soft bg-surface-card p-10 text-center">
        <p className="text-sm font-normal text-text-subtle">{texts.profile.loadError}</p>

        <Button size="sm" variant="outline" onClick={() => void router.invalidate()}>
          <>{texts.profile.retry}</>
        </Button>
      </div>
    </AppContainer>
  );
}

/** A lista do perfil: o selo vai no card cujo id é o do fixado, e só o dono vê o botão. */
export function ListaDePublicacoesDoPerfil({
  posts,
  pinnedId,
  isOwnProfile,
  togglePin,
}: ProfilePostsListProps) {
  return posts.map((p) => (
    <PostCard
      key={p.id}
      post={p}
      pinned={p.id === pinnedId}
      onTogglePin={isOwnProfile ? () => togglePin.mutate(p) : undefined}
      pinPending={togglePin.isPending}
    />
  ));
}

/**
 * A lista do perfil com o fixado no topo, fora da ordem cronológica (#1139). Na aba "Toda a
 * atividade" ele sai do lugar em que a ordem o pôs e volta em primeiro, sem cópia; se não estiver
 * nas páginas carregadas, a leitura de `GET /pin` entra na frente. Nas abas filtradas a ordem não
 * muda — elas são o recorte escolhido —, mas o fixado que está nelas continua reconhecido.
 */
export function perfilComFixado<T extends { id: string }>(
  lista: T[],
  fixado: T | null | undefined,
  aba: ProfileContentTab,
): { posts: T[]; pinnedId: string | null } {
  const pinnedId = fixado?.id ?? lista.find((item) => "pinned" in item && item.pinned)?.id ?? null;
  if (aba !== "ALL" || !pinnedId) return { posts: lista, pinnedId };
  const naLista = lista.find((item) => item.id === pinnedId);
  if (naLista)
    return { posts: [naLista, ...lista.filter((item) => item.id !== pinnedId)], pinnedId };
  return { posts: fixado ? [fixado as T, ...lista] : lista, pinnedId };
}

/** "chegou hoje" / "há 3 dias" a partir da data de entrada (nulo quando não há data). */
function joinedLabel(joinedAt: string | null): string | null {
  if (!joinedAt) return null;
  const ms = Date.parse(joinedAt);
  if (Number.isNaN(ms)) return null;
  const days = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
  return days === 0 ? texts.profile.joinedToday : texts.profile.joinedDaysAgo(days);
}

function Profile() {
  const { user: loaderUser } = Route.useLoaderData();
  const { user: me, requireAuth } = useAuth();

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const avatarUpload = useMediaUpload();
  const bannerUpload = useMediaUpload();
  const avatarRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropPurpose, setCropPurpose] = useState<ProfileCropPurpose | null>(null);
  const [recommendOpen, setRecommendOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [recommendComment, setRecommendComment] = useState("");
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  // Prévia da aparência do perfil: o rascunho do diálogo veste a página antes de salvar.
  const [lookPreview, setLookPreview] = useState<ProfileAppearance | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  // A capa tem duas formas (foto ou HTML/CSS): o dialogo escolhe, e o clique na capa abre ele.
  const [bannerOpen, setBannerOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  // Opened from the "Editar perfil" menu, which holds every profile edit behind one button.
  const [editOpen, setEditOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [bioOpen, setBioOpen] = useState(false);
  const [networkDialogKind, setNetworkDialogKind] = useState<"connections" | "followers" | null>(
    null,
  );
  const [profileTab, setProfileTab] = useState<ProfileContentTab>("ALL");

  const { data: liveProfile } = useQuery({
    queryKey: ["profile", loaderUser.username],
    queryFn: () => profileApi.get(loaderUser.username),
    initialData: loaderUser,
  });

  const user = liveProfile ?? loaderUser;
  const isOwnProfile = me?.id === user.id;
  // O editor do portfólio fica a um clique do próprio perfil, publicado ou não: até a primeira
  // publicação, a entrada do feed e a do Explorar não existem, e a página ficava sem caminho.
  const myPortfolio = useMyPortfolioEntry();
  // The professional side is a separate interface: on the own profile this is the way across.
  const professional = useProfessionalIdentity();

  const { data: contributorSeals } = useQuery({
    queryKey: ["contributor-seals", user.username],
    queryFn: () => contributorSealsApi.byUsername(user.username),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const isContributor = (contributorSeals?.length ?? 0) > 0;

  // A preferência local do nome (deste dispositivo) vale primeiro no próprio perfil.
  const localNameFont = usePreferencesStore((state) => state.displayNameFont);
  const localNameColor = usePreferencesStore((state) => state.displayNameColor);
  const localNameTheme = usePreferencesStore((state) => state.displayNameTheme);
  const renderedNameStyle = isOwnProfile
    ? {
        theme: localNameTheme ?? user.nameTheme,
        font: localNameFont ?? user.nameFont,
        color: localNameColor ?? user.nameColor,
        // The plate is not a device preference: it is always the equipped one.
        nameplate: user.nameplate,
      }
    : authorNameStyle(user);

  // Selo "Dev de jogos" (G2 do plano dos games): só aparece quando a pessoa TEM presença de dev
  // de verdade — jogo publicado ou página de criador preenchida. O DONO da conta recebe 200 do
  // backend mesmo sem nada (é a mesma rota que alimenta o painel para montar a página), então a
  // resposta sozinha não basta: sem conteúdo, o chip não existe nem no próprio perfil.
  const { data: gamesDev } = useQuery({
    queryKey: ["games", "developer", user.username],
    queryFn: () => gamesApi.developer(user.username),
    retry: false,
    staleTime: 300_000,
  });
  const temPaginaDeDev = Boolean(
    gamesDev &&
    (gamesDev.games.length > 0 ||
      gamesDev.displayName ||
      gamesDev.headline ||
      gamesDev.bio ||
      gamesDev.links.length > 0),
  );

  // O currículo só existe na projeção do DONO (/me): o perfil público não traz, de propósito.
  const { data: myProfile } = useQuery({
    queryKey: ["me"],
    queryFn: () => profileApi.me(),
    enabled: isOwnProfile,
    staleTime: 60_000,
  });

  // Estado de verificação da conta (e-mail/2FA): vem de /auth/me, não do perfil público.
  const { data: authMe } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => authApi.me(),
    enabled: isOwnProfile,
    staleTime: 60_000,
  });

  const { data: connectionData } = useQuery({
    queryKey: ["connection-status", user.id],
    queryFn: () => networkApi.status(user.id),
    enabled: !isOwnProfile && !!me,
  });

  const connectionOffer = connectionAction(connectionData);
  const blocked = connectionData?.blocked ?? false;
  const muted = connectionData?.muted ?? false;
  const muteExpiresAt = connectionData?.muteExpiresAt ?? null;

  const updateProfile = useMutation({
    mutationFn: (data: Pick<UpdateProfileRequest, "avatar" | "banner">) => profileApi.update(data),
    onSuccess: (_, data) => {
      // A new cover photo takes the shop banner off on the server: refresh the shop too.
      if (data.banner !== undefined) queryClient.invalidateQueries({ queryKey: ["loja"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["profile", user.username] });
      queryClient.invalidateQueries({ queryKey: profileQueries.byId(user.id).queryKey });
    },
  });

  // Paginado por cursor: a listagem simples devolvia só a primeira pagina, e o post antigo
  // ficava inalcancavel no proprio perfil — quem procurava algo de meses atras nao encontrava.
  const isRepliesTab = profileTab === "REPLIES";
  const isDiarioTab = profileTab === "DIARIO";
  const {
    data: feedData,
    hasNextPage: hasMoreUserPosts,
    isFetchingNextPage: isLoadingMoreUserPosts,
    fetchNextPage: fetchMoreUserPosts,
    isLoading: userPostsLoading,
  } = useInfiniteQuery({
    queryKey: ["feed", "user", user.id, profileTab],
    queryFn: ({ pageParam }) =>
      feedApi.listByUserId(user.id, pageParam, USER_POSTS_PAGE_SIZE, profileTab),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    select: (data) => ({ ...data, pages: withoutRepeatedPosts(data.pages) }),
    enabled: !isRepliesTab && !isDiarioTab,
  });

  const {
    data: repliesData,
    hasNextPage: hasMoreReplies,
    isFetchingNextPage: isLoadingMoreReplies,
    fetchNextPage: fetchMoreReplies,
    isLoading: repliesLoading,
  } = useInfiniteQuery({
    queryKey: ["feed", "user-replies", user.username],
    queryFn: ({ pageParam }) => feedApi.listReplies(user.username, pageParam, USER_POSTS_PAGE_SIZE),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: isRepliesTab,
  });

  const userPosts = feedData?.pages.flatMap((page) => page.items) ?? [];
  const userReplies = repliesData?.pages.flatMap((page) => page.items) ?? [];

  // O fixado abre o perfil fora da ordem cronológica (#1139). O backend já o manda em primeiro na
  // primeira página da aba "Toda a atividade"; o GET /pin é a reserva para quando ele ficou fora
  // das páginas carregadas — e o 404 lê como "ainda não há fixado" (null).
  const { data: pinnedPost } = useQuery({
    queryKey: ["profile", user.username, "pinned"],
    queryFn: () => feedApi.pinnedOnProfile(user.username),
    enabled: !isRepliesTab && !isDiarioTab,
    retry: false,
    staleTime: 60_000,
  });
  const { posts: orderedUserPosts, pinnedId } = perfilComFixado(userPosts, pinnedPost, profileTab);
  const toggleProfilePin = useMutation({
    mutationFn: (post: PostView) =>
      post.id === pinnedId
        ? feedApi.unpinOnProfile(user.username)
        : feedApi.pinOnProfile(user.username, post.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile", user.username, "pinned"] });
      void queryClient.invalidateQueries({ queryKey: ["feed", "user", user.id] });
    },
    // O selo só muda quando o servidor confirma: a recusa (sem sessão, conexão, perfil errado) só
    // avisa — o toast de erro é o suficiente para saber que nada mudou.
    onError: () => toast(texts.errors.unexpected, "error"),
  });

  // O card mostrava o tamanho da pagina carregada, entao congelava em 10 para quem tem mais posts
  // que isso. postsCount e o inteiro do backend; o fallback so vale numa leitura sem contagem.
  const postsCount = user.postsCount ?? userPosts.length;

  const { data: rankingData } = useQuery({
    queryKey: ["ranking"],
    queryFn: () => rankingApi.list(10),
  });

  const { data: recommendationsData } = useQuery({
    queryKey: ["recommendations", user.id],
    queryFn: () => recommendationsApi.listReceived(user.id),
  });

  const refreshConnection = () => {
    queryClient.invalidateQueries({ queryKey: ["connection-status", user.id] });
    queryClient.invalidateQueries({ queryKey: ["network"] });
    queryClient.invalidateQueries({ queryKey: ["profile", user.username] });
  };

  // A outra pessoa pode ter cancelado o pedido com a tela aberta: além de avisar, relê o estado.
  const connectionFailed = (err: unknown) => {
    toast(err instanceof ApiError ? err.message : texts.errors.unexpected, "error");
    refreshConnection();
  };

  const connect = useMutation({
    mutationFn: () => networkApi.connect(user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["connection-status", user.id] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError && err.code === "CONNECTION_ALREADY_REQUESTED") {
        queryClient.invalidateQueries({ queryKey: ["connection-status", user.id] });
        return;
      }
      connectionFailed(err);
    },
  });

  const accept = useMutation({
    mutationFn: () => networkApi.accept(user.id),
    onSuccess: refreshConnection,
    onError: connectionFailed,
  });

  // Desconectar/cancelar sem precisar BLOQUEAR: bloquear é definitivo e esconde a pessoa de
  // todo o app; para só desfazer a conexão este endpoint deixa o caminho aberto para reconectar.
  const disconnect = useMutation({
    mutationFn: () => networkApi.remove(user.id),
    onSuccess: refreshConnection,
    onError: connectionFailed,
  });

  // Abrir conversa: reaproveita a conversa direta existente (o backend nao duplica) e ja entra
  // nela. Antes o botao so levava para a lista de mensagens, deixando a pessoa procurar o contato.
  const openConversation = useMutation({
    mutationFn: () => messagesApi.openDirect(user.id),
    onSuccess: (conversation) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      navigate({ to: "/mensagens", search: { conversation: conversation.id } });
    },
    onError: (err) => toast(conversationErrorMessage(err), "error"),
  });

  const handleMessage = () => {
    if (!requireAuth()) return;
    openConversation.mutate();
  };

  const recommend = useMutation({
    mutationFn: () => recommendationsApi.create(user.id, { comment: recommendComment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recommendations", user.id] });
      setRecommendOpen(false);
      setRecommendComment("");
    },
  });

  // GIF animado nao passa pelo recorte: o canvas converteria o primeiro frame em JPEG
  // e mataria a animacao, entao o arquivo original vai direto pro upload.
  const handleGifUpload = async (file: File, purpose: "AVATAR" | "BANNER") => {
    try {
      const upload = purpose === "AVATAR" ? avatarUpload : bannerUpload;
      const result = await upload.upload(file, purpose, randomUUID());
      const field = purpose === "AVATAR" ? "avatar" : "banner";
      await updateProfile.mutateAsync({ [field]: result.cdnUrl });
    } catch {
      toast(texts.profile.imageUploadError, "error");
    }
  };

  // Limpar o input e essencial: o navegador nao dispara `change` quando o usuario escolhe o MESMO
  // arquivo duas vezes, e a impressao que fica e "a imagem nao carrega".
  const openCrop = (input: HTMLInputElement, purpose: "AVATAR" | "BANNER") => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const isGif = file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif");
    if (isGif) {
      void handleGifUpload(file, purpose);
      return;
    }
    setCropImageSrc(URL.createObjectURL(file));
    setCropPurpose(purpose);
  };

  const handleAvatarUpload = (event: ChangeEvent<HTMLInputElement>) => {
    openCrop(event.target, "AVATAR");
  };

  const handleBannerUpload = (event: ChangeEvent<HTMLInputElement>) => {
    openCrop(event.target, "BANNER");
  };

  const handleCropComplete = useCallback(
    async (blob: Blob) => {
      const upload = cropPurpose === "AVATAR" ? avatarUpload : bannerUpload;
      const result = await upload.upload(croppedFile(blob), cropPurpose!, randomUUID());
      const field = cropPurpose === "AVATAR" ? "avatar" : "banner";
      await updateProfile.mutateAsync({ [field]: result.cdnUrl });
      if (cropImageSrc) URL.revokeObjectURL(cropImageSrc);
      setCropImageSrc(null);
      setCropPurpose(null);
    },
    [cropPurpose, cropImageSrc, avatarUpload, bannerUpload, updateProfile],
  );

  const handleCropCancel = useCallback(() => {
    if (cropImageSrc) URL.revokeObjectURL(cropImageSrc);
    setCropImageSrc(null);
    setCropPurpose(null);
  }, [cropImageSrc]);

  // Quem visita vê o visual que o DONO escolheu; a prévia do diálogo vence enquanto está aberta.
  const socialLook = resolveProfileLook({
    isOwnProfile,
    preview: lookPreview,
    ownAppearance: myProfile?.profileAppearance,
    publicLook: user.profileLook,
  });
  const themeMode = usePreferencesStore((state) => state.theme);
  // Admin da plataforma no perfil de OUTRA pessoa: advertir, sancionar e ler o histórico da conta.
  // No próprio perfil o bloco nem aparece — o backend recusa punir a si mesmo.
  const isPlatformAdmin = useIsPlatformAdmin();
  const showAdminPanel = isPlatformAdmin && !isOwnProfile;

  return (
    <AppContainer>
      <ProfileThemeScope look={socialLook} mode={themeMode}>
        {/* Perfil de quem faz aniversário hoje: a festa é para quem visita, então o próprio
            aniversariante não precisa vê-la no espelho. */}
        {user.birthdayToday && !isOwnProfile && (
          <BirthdayCelebration name={user.name} stickers={BIRTHDAY_CELEBRATION_STICKERS} />
        )}
        <div className="space-y-5 sm:space-y-6">
          <input
            ref={bannerRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleBannerUpload}
          />
          <input
            ref={avatarRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarUpload}
          />

          <h1 className="sr-only">{user.name}</h1>

          {showAdminPanel && <AdminProfilePanel username={user.username} />}

          <ProfileCard
            profile={{ ...profileCardData(user, renderedNameStyle), bio: null }}
            // Próprio perfil: a foto vira botão e abre o mesmo recorte/upload do menu. Em perfil
            // alheio a prop não entra — o avatar continua sendo só a imagem.
            onAvatarClick={isOwnProfile ? () => avatarRef.current?.click() : undefined}
            bannerSlot={
              user.bannerHtml ? (
                // Só o embed oficial recebe scripts; HTML arbitrário continua no sandbox sem scripts.
                <BannerHtmlFrame
                  html={user.bannerHtml}
                  title={texts.profile.bannerHtml.frameTitle}
                  className="h-full w-full rounded-none border-0 shadow-none"
                  allowSoundCloudPlayer={isApprovedSoundCloudEmbed(user.bannerHtml)}
                />
              ) : undefined
            }
            nameAddon={
              <>
                <PresenceIndicator username={user.username} isOwn={isOwnProfile} />

                {/* Vulgo: etiqueta ao lado do nome, escolhida pela própria pessoa. */}
                {user.aka && (
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-normal text-text-subtle">
                    {texts.profile.aka(user.aka)}
                  </span>
                )}
                {user.openToWork && (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-normal text-growth">
                    {texts.profile.openToWork}
                  </span>
                )}
                {user.isMentor && (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-normal text-primary">
                    {texts.profile.mentorAvailable}
                  </span>
                )}
                {temPaginaDeDev && (
                  <Link
                    to="/games/$username"
                    params={{ username: user.username }}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-normal text-primary hover:underline"
                  >
                    <Gamepad2 className="h-3 w-3" />

                    <>{texts.games.developer.devChip}</>
                  </Link>
                )}
              </>
            }
            bio={
              <div className="space-y-3">
                {/* Selo "Humanidade Comprovada": so quando o backend confirma a verificacao. */}
                {user.humanityVerified && <HumanitySeal variant="full" />}

                {/* Tag "Aniversariante": só no dia (o backend confere a data de nascimento). */}
                {user.birthdayToday && <BirthdaySeal />}

                {isContributor && <ContributorTag color={user.contributorTagColor} />}

                {user.headline && (
                  <p className="break-words text-sm font-normal text-primary">{user.headline}</p>
                )}

                <p className="flex flex-wrap items-center gap-4 text-sm font-normal text-text-subtle">
                  {user.company && (
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase className="h-4 w-4" />

                      <>{user.company}</>
                    </span>
                  )}
                  {user.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" />

                      <>{user.location}</>
                    </span>
                  )}
                  {/* Cidade estruturada: o dono vê a sua (vinda de /me, mesmo privada) e edita;
                    quem visita só recebe a cidade quando o dono escolheu mostrar. */}
                  {isOwnProfile ? (
                    <button
                      type="button"
                      onClick={() => setCityOpen(true)}
                      aria-label={
                        myProfile?.city
                          ? texts.profile.city.edit(formatLocation(myProfile.city, myProfile.state))
                          : texts.profile.city.add
                      }
                      className="inline-flex min-w-0 items-center gap-1.5 rounded-full underline-offset-4 transition hover:text-text-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden />

                      <span className="truncate">
                        {formatLocation(myProfile?.city, myProfile?.state) ||
                          texts.profile.city.add}
                      </span>
                    </button>
                  ) : (
                    <LocationLine city={user.city} state={user.state} />
                  )}
                  <span>{texts.profile.connectionsMeta(user.connectionsCount ?? 0)}</span>
                  {(user.reputation ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-opportunity/15 px-2 py-0.5 text-xs font-normal text-opportunity-foreground">
                      {texts.profile.reputationMeta(user.reputation ?? 0)}
                    </span>
                  )}
                </p>

                <ProfileSeals username={user.username} />

                {isOwnProfile && <VerifiedContributorPrompt />}
              </div>
            }
            actions={
              <div className="flex flex-wrap gap-2">
                {isOwnProfile ? (
                  <>
                    <ProfileEditMenu
                      onEditInfo={() => setEditOpen(true)}
                      onEditPhoto={() => avatarRef.current?.click()}
                      onEditCover={() => setBannerOpen(true)}
                      onEditStatus={() => setStatusOpen(true)}
                      onEditResume={() => setResumeOpen(true)}
                      onEditBioHtml={() => setBioOpen(true)}
                      onEditAppearance={() => setAppearanceOpen(true)}
                      onEditLook={() => setLookOpen(true)}
                      portfolio={myPortfolio.isSuccess ? { href: "/portfolio/editar" } : null}
                      photoBusy={avatarUpload.status === "uploading"}
                      coverBusy={bannerUpload.status === "uploading"}
                      professional={
                        professional.applicant
                          ? {
                              href: `/profissional/${encodeURIComponent(professional.applicant.username)}`,
                              setup: false,
                            }
                          : professional.professionalSetupHref
                            ? { href: professional.professionalSetupHref, setup: true }
                            : null
                      }
                    />
                    <EditProfileDialog profile={user} open={editOpen} onOpenChange={setEditOpen} />
                    {/* Modo recrutador ligado: o painel do banco de talentos fica a um clique. */}
                    {me?.isRecruiter && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void navigate({ to: "/recrutador/bancos" })}
                      >
                        {texts.talentBanks.openPanel}
                      </Button>
                    )}
                    {/* Declaração visível no próprio perfil: ligada, a central e o banco abrem. */}
                    <RecruiterModeSwitch />
                    <ProfileResumeDialog
                      open={resumeOpen}
                      onOpenChange={setResumeOpen}
                      resumeUrl={myProfile?.resumeUrl}
                      resumeName={myProfile?.resumeName}
                      onSaved={() => {
                        queryClient.invalidateQueries({ queryKey: ["me"] });
                      }}
                    />
                    <ProfileBioDialog
                      open={bioOpen}
                      onOpenChange={setBioOpen}
                      initialHtml={user.bioHtml ?? null}
                      onSaved={() => {
                        queryClient.invalidateQueries({ queryKey: ["me"] });
                        queryClient.invalidateQueries({ queryKey: ["profile", user.username] });
                        queryClient.invalidateQueries({
                          queryKey: profileQueries.byId(user.id).queryKey,
                        });
                        queryClient.invalidateQueries({ queryKey: ["auth-me"] });
                      }}
                    />

                    {/* Sem identidade verificada a reputação é multiplicada por zero: o caminho para
                      resolver (confirmar e-mail ou ligar o 2FA) fica aqui, no próprio perfil. */}
                    {authMe && !authMe.identityVerified && (
                      <Link to="/seguranca">
                        <Button size="sm" className="rounded-full gap-1.5">
                          <ShieldCheck className="h-4 w-4" />

                          <>{texts.auth.twoFactor.verifyIdentity}</>
                        </Button>
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full gap-1.5"
                      onClick={handleMessage}
                      disabled={openConversation.isPending}
                    >
                      <MessageCircle className="h-4 w-4" />

                      <>{texts.profile.message}</>
                    </Button>

                    {connectionOffer === "respond" && (
                      <>
                        <Button
                          size="sm"
                          className="rounded-full gap-1.5"
                          disabled={accept.isPending || disconnect.isPending}
                          onClick={() => {
                            if (!requireAuth()) return;
                            accept.mutate();
                          }}
                        >
                          {texts.network.accept}
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full gap-1.5"
                          disabled={accept.isPending || disconnect.isPending}
                          onClick={() => {
                            if (!requireAuth()) return;
                            disconnect.mutate();
                          }}
                        >
                          {texts.network.reject}
                        </Button>
                      </>
                    )}

                    {(connectionOffer === "cancel" || connectionOffer === "disconnect") && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full gap-1.5"
                        disabled={disconnect.isPending}
                        onClick={() => {
                          if (!requireAuth()) return;
                          disconnect.mutate();
                        }}
                      >
                        {connectionOffer === "cancel"
                          ? texts.profile.cancelRequest
                          : texts.profile.removeConnection}
                      </Button>
                    )}

                    {connectionOffer === "connect" && (
                      <Button
                        size="sm"
                        className="rounded-full gap-1.5"
                        onClick={() => {
                          if (!requireAuth()) return;
                          connect.mutate();
                        }}
                        disabled={connect.isPending}
                      >
                        {texts.profile.connect}
                      </Button>
                    )}

                    <BlockUserDialog
                      userId={user.id}
                      name={user.name}
                      blocked={blocked}
                      onDone={() =>
                        queryClient.invalidateQueries({ queryKey: ["connection-status", user.id] })
                      }
                    />
                    <MuteUserDialog
                      userId={user.id}
                      name={user.name}
                      muted={muted}
                      expiresAt={muteExpiresAt}
                      onDone={() =>
                        queryClient.invalidateQueries({ queryKey: ["connection-status", user.id] })
                      }
                    />

                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full gap-1.5"
                      onClick={() => setReportOpen(true)}
                    >
                      <Flag className="h-4 w-4" />

                      <>{texts.posts.report.action}</>
                    </Button>

                    <ReportDialog
                      targetId={user.id}
                      targetType="USER"
                      open={reportOpen}
                      onOpenChange={setReportOpen}
                    />
                  </>
                )}

                {blocked && (
                  <p className="flex w-full items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs font-normal text-text-subtle">
                    <ShieldOff className="h-4 w-4 shrink-0" />

                    <>{texts.profile.blockedBadge}</>
                  </p>
                )}

                {muted && !blocked && (
                  <p className="flex w-full items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs font-normal text-text-subtle">
                    <BellOff className="h-4 w-4 shrink-0" />

                    <>{texts.profile.mutedBadge}</>
                  </p>
                )}
              </div>
            }
          >
            <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-2xl border border-border-soft bg-surface-1/70 sm:grid-cols-4">
              <a
                href="#atividade"
                className="group border-b border-r border-border-soft px-4 py-3 transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:border-b-0"
              >
                <dt className="text-xs font-medium uppercase tracking-[0.14em] text-text-subtle group-hover:text-primary">
                  {texts.profile.dashboard.postsLabel}
                </dt>

                <dd className="mt-1 text-xl font-medium tracking-tight text-text-strong">
                  {postsCount}
                </dd>
              </a>

              <button
                type="button"
                onClick={() => setNetworkDialogKind("connections")}
                className="group border-b border-border-soft px-4 py-3 text-left transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:border-b-0 sm:border-r"
              >
                <dt className="text-xs font-medium uppercase tracking-[0.14em] text-text-subtle group-hover:text-primary">
                  {texts.profile.dashboard.connectionsLabel}
                </dt>

                <dd className="mt-1 text-xl font-medium tracking-tight text-text-strong">
                  {user.connectionsCount ?? 0}
                </dd>
              </button>

              <button
                type="button"
                onClick={() => setNetworkDialogKind("followers")}
                className="group border-b border-r border-border-soft px-4 py-3 text-left transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:border-b-0"
              >
                <dt className="text-xs font-medium uppercase tracking-[0.14em] text-text-subtle group-hover:text-primary">
                  {texts.profile.dashboard.followersLabel}
                </dt>

                <dd className="mt-1 text-xl font-medium tracking-tight text-text-strong">
                  {user.followersCount ?? 0}
                </dd>
              </button>

              <div className="px-4 py-3">
                <dt className="text-xs font-medium uppercase tracking-[0.14em] text-text-subtle">
                  {texts.profile.dashboard.reputationLabel}
                </dt>

                <dd className="mt-1 text-xl font-medium tracking-tight text-primary">
                  {user.reputation ?? 0}
                </dd>
              </div>
            </dl>

            <nav
              aria-label={texts.profile.dashboard.progressTitle}
              className="mt-4 flex snap-x gap-2 overflow-x-auto border-t border-border-soft pt-4 scrollbar-hide"
            >
              {[
                texts.profile.sections.about,
                texts.profile.projects.title,
                texts.profile.sections.recentPosts,
              ].map((label, index) => (
                <a
                  key={label}
                  href={index === 0 ? "#sobre" : index === 1 ? "#projetos" : "#atividade"}
                  className="shrink-0 snap-start rounded-full border border-border-soft bg-surface-1 px-4 py-2 text-xs font-medium text-text-subtle transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                >
                  {label}
                </a>
              ))}

              <SaciSpot spot="perfil" className="ml-auto shrink-0" />
            </nav>
          </ProfileCard>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6">
            {/* No celular a lista desce: quem rola com o `InfiniteScroll` da "Publicações
              recentes" não chegava a faíscas, comunidade, disponibilidade e recomendações
              (#1449). O DOM fica igual; a ordem é do grid. */}
            <div className="order-2 space-y-6 md:order-1">
              {isOwnProfile && <ProfileQuickComposer profile={user} />}

              {user.bioHtml ? (
                /* Bio em HTML: card próprio, com o título "Sobre" só na linha de cima e o quadro
                 abaixo encostando nas três bordas. Antes usava o `Section` (que tem padding em
                 volta) com o quadro de celular centralizado — a sobra em volta e a moldura clara
                 do iframe eram o que parecia "borda branca". */
                <section
                  id="sobre"
                  className="scroll-mt-20 overflow-hidden rounded-2xl border border-border-soft bg-surface-card shadow-[0_18px_50px_-42px_color-mix(in_oklab,var(--primary)_80%,transparent)]"
                >
                  {/* Sem canto no card: a bio em HTML vai até as bordas (o raio do card recortava os
                    cantos dela — era o que sobrava de arredondamento). */}

                  <h2 className="px-4 pb-3 pt-4 text-base font-normal text-text-strong sm:px-6 sm:pt-6">
                    <>{texts.profile.sections.about}</>
                  </h2>

                  {/* Sem borda, sem cantos e sem folga interna do quadro: o card dá o acabamento e o
                    HTML do autor usa todo o resto do espaço. O quadro cresce com o conteúdo, mas
                    com TETO: uma bio gigante — ou um `100vh` colado por engano — para de crescer
                    aqui em vez de empurrar a página inteira para baixo. */}
                  <SandboxedHtmlFrame
                    html={user.bioHtml}
                    title={texts.profile.bioHtml.frameTitle}
                    className="h-[520px] w-full rounded-none border-0 bg-transparent shadow-none"
                    innerPadding={false}
                    maxHeight={1200}
                  />
                </section>
              ) : (
                user.bio && (
                  <Section id="sobre" title={texts.profile.sections.about}>
                    <RichText
                      content={user.bio}
                      className="break-words text-sm font-normal leading-relaxed text-text-subtle"
                    />
                  </Section>
                )
              )}

              {/* Projetos: cards abaixo da bio — estruturados (stack, repo, status, diário)
                ou o HTML próprio do autor. O dono gerencia por aqui mesmo. */}
              <div id="projetos" className="scroll-mt-20">
                <ProfileProjectsSection username={user.username} isOwner={isOwnProfile} />
              </div>

              {/* Trajetória profissional logo abaixo dos projetos: cargo, empresa, período
                (com "atual") e descrição, como no LinkedIn. */}
              <ProfileExperiencesSection username={user.username} />

              {user.skills.length > 0 && (
                <Section title={texts.profile.sections.skills}>
                  <div className="flex flex-wrap gap-1.5">
                    {user.skills.map((s: string) => (
                      <span
                        key={s}
                        className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-normal text-primary"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </Section>
              )}

              {user.goals.length > 0 && (
                <Section title={texts.profile.sections.goals} icon={Target}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {user.goals.map((goal: string) => (
                      <div key={goal} className="rounded-xl border border-border-soft p-4">
                        <p className="break-words text-sm font-normal text-text-strong">{goal}</p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              <PerfilFotos userId={user.id} />

              <Section id="atividade" title={texts.profile.sections.recentPosts}>
                <ProfileContentTabs
                  activeTab={profileTab}
                  onTabChange={setProfileTab}
                  isOwner={isOwnProfile}
                />

                {(() => {
                  if (isDiarioTab) return <PerfilDiario username={user.username} />;
                  const loading = isRepliesTab ? repliesLoading : userPostsLoading;
                  const items = isRepliesTab ? userReplies : userPosts;
                  const emptyText = isRepliesTab ? texts.profile.noReplies : texts.profile.noPosts;

                  if (loading) return <PostCardSkeletons count={2} />;
                  if (items.length === 0)
                    return <p className="text-sm font-normal text-text-subtle">{emptyText}</p>;

                  // O `space-y-4` só abre espaço ENTRE os cards: sem o `pt-4`, o primeiro encosta
                  // na faixa das abas (#1330).
                  return (
                    <div className="space-y-4 pt-4">
                      {isRepliesTab ? (
                        userReplies.map((reply) => (
                          <ProfileReplyItem key={reply.comment.id} reply={reply} />
                        ))
                      ) : (
                        <ListaDePublicacoesDoPerfil
                          posts={orderedUserPosts}
                          pinnedId={pinnedId}
                          isOwnProfile={isOwnProfile}
                          togglePin={toggleProfilePin}
                        />
                      )}

                      <InfiniteScroll
                        hasMore={Boolean(isRepliesTab ? hasMoreReplies : hasMoreUserPosts)}
                        loading={isRepliesTab ? isLoadingMoreReplies : isLoadingMoreUserPosts}
                        onLoadMore={() =>
                          void (isRepliesTab ? fetchMoreReplies() : fetchMoreUserPosts())
                        }
                        loadingLabel={texts.feed.loadingMore}
                      />
                    </div>
                  );
                })()}
              </Section>
            </div>

            <aside className="order-1 self-start space-y-5 md:order-2">
              <ProfileGamificationPanel
                profile={user}
                isOwner={isOwnProfile}
                postsCount={postsCount}
              />
              <ProfileCommunityShelf isOwner={isOwnProfile} />

              <Section title={texts.profile.sections.availability} icon={Clock}>
                <p className="break-words text-sm font-normal leading-relaxed text-text-subtle">
                  {user.availability ?? texts.profile.availabilityUnknown}
                </p>
              </Section>

              {!isOwnProfile && (
                <Section title={texts.profile.sections.recommend} icon={ThumbsUp}>
                  <p className="mb-3 text-sm font-normal text-text-subtle">
                    {texts.profile.recommendDescription}
                  </p>

                  <Dialog open={recommendOpen} onOpenChange={setRecommendOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="w-full rounded-full gap-1.5">
                        <ThumbsUp className="h-4 w-4" />

                        <>{texts.profile.recommendAction}</>
                      </Button>
                    </DialogTrigger>

                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle className="font-normal">
                          {texts.profile.recommendTitle(user.name)}
                        </DialogTitle>
                      </DialogHeader>

                      <div className="space-y-4 pt-2">
                        <Textarea
                          aria-label={texts.profile.recommendPlaceholder}
                          value={recommendComment}
                          onChange={(e) => setRecommendComment(e.target.value)}
                          placeholder={texts.profile.recommendPlaceholder}
                          rows={3}
                          className="border-border-soft bg-surface-1 text-sm font-normal"
                        />

                        <Button
                          size="sm"
                          className="w-full rounded-full"
                          disabled={!recommendComment.trim() || recommend.isPending}
                          onClick={() => recommend.mutate()}
                        >
                          {recommend.isPending
                            ? texts.common.sending
                            : texts.profile.sendRecommendation}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </Section>
              )}

              {recommendationsData && recommendationsData.length > 0 && (
                <Section title={texts.profile.sections.recommendations} icon={Star}>
                  <div className="space-y-3">
                    {recommendationsData.map((rec) => (
                      <RecommendationItem key={rec.id} recommendation={rec} />
                    ))}
                  </div>
                </Section>
              )}

              {/* A seção é OPCIONAL (pedido via suporte): quem desligou nas configurações não vê —
                a preferência é de quem LÊ, não do perfil visitado. Desde 2026-10-20 a lista é de
                CHEGADA (mais recentes primeiro), e o texto acima da lista diz isso. */}
              {me?.showRanking !== false && rankingData && rankingData.length > 0 && (
                <Section title={texts.profile.sections.ranking} icon={Trophy}>
                  <p className="-mt-1 mb-2 text-xs font-normal text-text-subtle">
                    {texts.profile.newMembersHint}
                  </p>

                  <div className="space-y-2">
                    {rankingData.slice(0, 5).map((u) => (
                      <div key={u.id} className="flex items-center gap-3">
                        <ProfilePeek username={u.username} name={u.name} className="shrink-0">
                          <UserAvatar src={u.avatar} alt={u.name} className="h-8 w-8 shrink-0" />
                        </ProfilePeek>

                        <div className="min-w-0 flex-1">
                          <ProfilePeek
                            username={u.username}
                            name={u.name}
                            className="block max-w-full truncate text-sm font-normal text-text-strong hover:underline"
                          >
                            <StyledName name={u.name} style={authorNameStyle(u)} />
                          </ProfilePeek>
                        </div>

                        {/* A coluna da direita é QUANDO chegou (o número de reputação não descreve
                          mais esta lista). */}
                        {joinedLabel(u.joinedAt) && (
                          <span className="shrink-0 text-xs font-normal text-text-subtle">
                            {joinedLabel(u.joinedAt)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {user.externalLinks.length > 0 && (
                <Section title={texts.profile.sections.links}>
                  <ul className="space-y-2 text-sm font-normal">
                    {user.externalLinks.map((link: string) => (
                      <li key={link} className="flex items-center gap-2 text-text-subtle">
                        <LinkIcon className="h-4 w-4" />

                        <span className="truncate text-text-strong">{link}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <ProfileExplorePanel />
            </aside>
          </div>
        </div>
      </ProfileThemeScope>

      <div className="h-4 lg:hidden" />

      {cropImageSrc && cropPurpose && (
        <ImageCropDialog
          open={!!cropImageSrc}
          onOpenChange={(v) => {
            if (!v) handleCropCancel();
          }}
          imageSrc={cropImageSrc}
          aspect={cropPurpose === "AVATAR" ? 1 : 3}
          title={cropPurpose === "AVATAR" ? texts.profile.cropAvatar : texts.profile.cropCover}
          onCropComplete={handleCropComplete}
        />
      )}

      {/* Dialogo da capa: sem ele, clicar na capa (ou em "Mudar capa") so mudava um estado que
          ninguem lia — o clique parecia nao fazer nada. */}
      <ProfileBannerDialog
        open={bannerOpen}
        onOpenChange={setBannerOpen}
        initialHtml={user.bannerHtml ?? null}
        bannerItem={user.bannerItem ?? null}
        onPickPhoto={() => bannerRef.current?.click()}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ["me"] });
          queryClient.invalidateQueries({ queryKey: ["profile", user.username] });
          queryClient.invalidateQueries({ queryKey: profileQueries.byId(user.id).queryKey });
          queryClient.invalidateQueries({ queryKey: ["auth-me"] });
        }}
      />
      <AppearanceDialog open={appearanceOpen} onOpenChange={setAppearanceOpen} />
      {isOwnProfile && (
        <ProfileLookDialog
          open={lookOpen}
          onOpenChange={setLookOpen}
          value={
            myProfile?.profileAppearance ?? {
              social: socialLook ?? EMPTY_PROFILE_LOOK,
              professional: EMPTY_PROFILE_LOOK,
            }
          }
          onPreview={setLookPreview}
          profile={{
            name: user.name,
            nameFont: user.nameFont ?? undefined,
            nameColor: user.nameColor,
            nameTheme: user.nameTheme ?? undefined,
            contributor: isContributor,
            contributorTagColor: user.contributorTagColor ?? null,
            messages: {
              tabIdentity: texts.appearance.profileLookTabIdentity,
              tabItems: texts.appearance.profileLookTabItems,
            },
          }}
        />
      )}
      {isOwnProfile && (
        <ProfileStatusDialog
          open={statusOpen}
          onOpenChange={setStatusOpen}
          username={user.username}
          userId={user.id}
          statusText={user.statusText}
          statusIcon={user.statusIcon}
        />
      )}
      {isOwnProfile && <ProfileCityDialog open={cityOpen} onOpenChange={setCityOpen} />}
      <ProfileNetworkDialog
        username={user.username}
        name={user.name}
        kind={networkDialogKind ?? "connections"}
        open={networkDialogKind !== null}
        onOpenChange={(open) => {
          if (!open) setNetworkDialogKind(null);
        }}
      />
    </AppContainer>
  );
}

/** Quantas fotos o carrossel busca por página (a aba MÍDIA do feed do perfil). */
const FOTOS_PAGE_SIZE = 24;

/** Eventos do diário são leves (excerto, sem enriquecimento), então a página é maior que a do feed. */
const DIARIO_PAGE_SIZE = 20;

/**
 * O diário de atividade do perfil (aba DIARIO): linha do tempo unificada do que a pessoa
 * publicou, comentou e repostou — comentários só existem na linha de quem é o dono, regra
 * aplicada no backend. O clique abre o post do evento, que é o próprio em publicações e o
 * original em comentários e reposts.
 */
export function PerfilDiario({ username }: { username: string }) {
  const navigate = useNavigate();
  const {
    data: diarioData,
    hasNextPage: hasMoreDiario,
    isFetchingNextPage: isLoadingMoreDiario,
    fetchNextPage: fetchMoreDiario,
    isLoading: diarioLoading,
  } = useInfiniteQuery({
    queryKey: ["feed", "user-diario", username],
    queryFn: ({ pageParam }) => feedApi.listDiario(username, pageParam, DIARIO_PAGE_SIZE),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  if (diarioLoading) return <PostCardSkeletons count={2} />;

  const eventos = diarioData?.pages.flatMap((page) => page.itens) ?? [];

  return (
    <DiarioLinhaTempo
      eventos={eventos}
      temMais={Boolean(hasMoreDiario)}
      carregandoMais={isLoadingMoreDiario}
      onCarregarMais={() => void fetchMoreDiario()}
      onAbrirEvento={(evento) =>
        void navigate({ to: "/post/$postId", params: { postId: evento.postId } })
      }
    />
  );
}

/**
 * A galeria de fotos do perfil: a aba MÍDIA do feed da pessoa vira uma tira de miniaturas com
 * visualizador e zoom. Reusa a mesma listagem de posts da aba — as regras de visibilidade do
 * feed valem aqui dentro sem nenhum filtro novo. Sem fotos (e sem erro), a seção não existe.
 */
export function PerfilFotos({ userId }: { userId: string }) {
  const galeria = useInfiniteQuery({
    queryKey: ["feed", "user-fotos", userId],
    queryFn: ({ pageParam }) => feedApi.listByUserId(userId, pageParam, FOTOS_PAGE_SIZE, "MEDIA"),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const posts = galeria.data?.pages.flatMap((page) => page.items) ?? [];
  const fotos = paraFotos(posts);

  if (fotos.length === 0 && !galeria.isError) return null;

  return (
    <Section title={texts.profile.sections.photos}>
      <ProfilePhotoCarousel
        photos={fotos}
        state={
          galeria.isError && fotos.length === 0
            ? ({ kind: "error" } as const)
            : ({ kind: "ready" } as const)
        }
        hasMore={galeria.hasNextPage ?? false}
        loadingMore={galeria.isFetchingNextPage}
        onLoadMore={() => void galeria.fetchNextPage()}
      />
    </Section>
  );
}

/** Só imagens com endereço viram foto da galeria; vídeos e anexos sem URL ficam de fora. */
function paraFotos(posts: PostView[]): ProfilePhoto[] {
  return posts.flatMap((post) =>
    (post.media ?? [])
      .filter((midia: PostMedia): midia is PostMedia & { cdnUrl: string } =>
        Boolean(midia.cdnUrl && midia.mimeType.startsWith("image/")),
      )
      .map((midia) => ({
        id: midia.id,
        mediaUrl: midia.cdnUrl,
        description: post.content,
        mediaSpoiler: post.mediaSpoiler ?? false,
      })),
  );
}

function Section({ title, icon: Icon, children, id }: SectionProps & { id?: string }) {
  return (
    <section
      id={id}
      className="scroll-mt-20 rounded-2xl border border-border-soft bg-surface-card p-4 shadow-[0_18px_50px_-44px_color-mix(in_oklab,var(--primary)_85%,transparent)] sm:p-6"
    >
      <h2 className="mb-4 flex items-center gap-2 text-base font-normal text-text-strong">
        {Icon && (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-surface-2">
            <Icon className="h-4 w-4 text-primary" />
          </span>
        )}
        <>{title}</>
      </h2>
      {children}
    </section>
  );
}

function RecommendationItem({ recommendation }: RecommendationItemProps) {
  const { data: recommender } = useQuery({
    ...profileQueries.byId(recommendation.recommenderId),
  });

  return (
    <div className="rounded-xl bg-surface-1 p-3">
      <ProfilePeek
        userId={recommendation.recommenderId}
        name={recommender?.name ?? texts.profile.userFallback}
        className="mb-2 flex items-center gap-2"
      >
        <UserAvatar
          frame={recommender?.avatarFrame}
          src={recommender?.avatar}
          alt={recommender?.name}
          className="h-6 w-6"
        />

        <span className="text-xs font-medium text-text-strong">
          {recommender?.name ?? texts.profile.userFallback}
        </span>
      </ProfilePeek>

      <p className="break-words text-sm font-normal leading-relaxed text-text-subtle">
        {texts.profile.recommendationQuote(recommendation.comment)}
      </p>
    </div>
  );
}

function ProfileReplyItem({ reply }: { reply: ProfileReplyView }) {
  const { comment, context } = reply;
  const navigate = useNavigate();

  return (
    <ProfileReplyCard
      authorName={comment.authorName}
      authorAvatar={comment.authorAvatar}
      content={comment.content}
      renderContent={(text) => <RichText content={text} writtenAt={comment.createdAt} />}
      replyToAuthor={context.postAuthorName ?? context.postAuthorUsername}
      replyToSnippet={context.postContentSnippet}
      onClick={() => void navigate({ to: "/post/$postId", params: { postId: context.postId } })}
    />
  );
}
