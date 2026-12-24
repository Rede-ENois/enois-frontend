import { useEffect, useState } from "react";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";
import { usePostCardStore } from "@/stores/post-card.store";
import { texts } from "@/texts";
import type { PostActionsProps } from "@/types/components/post/post-actions-props";
import {
  PostActions as PostActionsView,
  PostDestinosDialog,
} from "@rede-enois/design-system/domain";
import { Button, useToast } from "@rede-enois/design-system/ui";
import { Copy, ExternalLink, MessageCircle } from "lucide-react";

import { useIsPlatformAdmin } from "@/lib/admin/use-is-platform-admin";
import { reactionsApi } from "@/lib/api";
import { updatePostInQueryCache } from "@/lib/feed/post-query-cache";
import {
  savedPostsQueryOptions,
  savedStateFromAction,
  syncSavedPostsCache,
} from "@/lib/feed/saved-posts";
import { prefersReducedMotion, readEconomicMode, readForceMotion } from "@/lib/lite-mode";
import { usePostDestinos } from "@/lib/post-destinos/use-post-destinos";
import { usePostReaction } from "@/lib/reactions/use-post-reaction";
import { useAuth } from "@/lib/use-auth";
import { useMountedOnce } from "@/lib/use-mounted-once";

import { AdminPostRemoveButton } from "@/components/admin/admin-post-remove-button";

import { ReactionsDialog } from "./reactions-dialog";
import { ReportDialog } from "./report-dialog";
import { RepostDialog } from "./repost-dialog";
import { SealsDialog } from "./seals-dialog";

/** O pulso da reação respeita o modo econômico (lite ou BATATA) e o "reduzir movimento". */
const motionAllowed = () => !readEconomicMode() && (readForceMotion() || !prefersReducedMotion());

/**
 * A fileira de ações de um post: reagir, ver quem reagiu, comentar, compartilhar, salvar e
 * denunciar.
 *
 * Era o rodapé do card do feed e virou peça própria porque o post do blog é o MESMO post (o
 * ponteiro do feed tem o id do post do blog) e ficava sem ação nenhuma lá — reagir, comentar e
 * compartilhar só existiam no feed. Aqui as duas telas usam o mesmo estado, guardado no store do
 * card pela chave do post.
 */
export function PostActions({ post, onComments, shareUrl, children }: PostActionsProps) {
  const { requireAuth, user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const initializePostCard = usePostCardStore((state) => state.initializePostCard);
  const disposePostCard = usePostCardStore((state) => state.disposePostCard);
  const card = usePostCardStore((state) => state.cards[post.id]);
  const setShowReactions = usePostCardStore((state) => state.setShowReactions);
  const setShowReport = usePostCardStore((state) => state.setShowReport);

  const postCounters = post.counters;
  // O reactionSummary (contagem real por tipo) é a verdade; postCounters.reactions pode estar
  // dessincronizado (bug no decrement ou credibilidade que desconta). Soma do summary quando existe.
  const summaryTotal = post.reactionSummary
    ? Object.values(post.reactionSummary).reduce((a, b) => a + b, 0)
    : null;
  const reactionCount = summaryTotal ?? postCounters.reactions;
  const showReport = card?.showReport ?? false;
  // Os diálogos do card só montam quando abertos pela primeira vez: com 20 a 60 cards na tela,
  // montar todos de saída eram quatro diálogos, quatro queries e uma mutation a mais por card.
  const reactionsMounted = useMountedOnce(card?.showReactions ?? false);
  const isPlatformAdmin = useIsPlatformAdmin();
  const sealsMounted = useMountedOnce(card?.showSeals ?? false);
  const reportMounted = useMountedOnce(showReport);
  const { toggle: toggleReaction } = usePostReaction(post.id, post);

  useEffect(() => {
    initializePostCard(post.id);
    return () => disposePostCard(post.id);
  }, [disposePostCard, initializePostCard, post.id]);

  const [saved, setSaved] = useState(false);

  // Sem sessão não há "salvos" para perguntar — a resposta seria 401 numa página que abre para
  // quem recebeu o link (o post do blog, o post compartilhado). A consulta é paginada: o botão
  // marca "salvo" se o post está em QUALQUER página carregada (a página 1 cobre o caso comum).
  const { data: savedData } = useInfiniteQuery({
    ...savedPostsQueryOptions(),
    enabled: !!user,
    select: (data) => data.pages.some((page) => page.items.some((p) => p.id === post.id)),
  });

  useEffect(() => {
    if (savedData !== undefined) {
      setSaved(savedData);
    }
  }, [savedData, post.id]);

  const handleSave = async () => {
    if (!requireAuth()) return;
    try {
      const result = saved
        ? await reactionsApi.removeSave(post.id)
        : await reactionsApi.save(post.id);
      const nextSaved = savedStateFromAction(result.status);
      if (nextSaved !== null) setSaved(nextSaved);
      updatePostInQueryCache(queryClient, post.id, (current) => ({
        ...current,
        counters: result.counters,
      }));
      syncSavedPostsCache(queryClient, post, result);
    } catch {
      // silently fail
    }
  };

  // "Para onde vai este post": murais e coleções do próprio usuário, com a marca de onde o
  // post já está. O salvar acima é compartilhado — guardar numa coleção salva antes, se preciso.
  const destinos = usePostDestinos(post);
  const destinosMounted = useMountedOnce(destinos.open);

  // Republicar copia o post para o feed da pessoa, creditando o autor original. Conteúdo de
  // comunidade/canal e os tipos que não viajam (página, artigo, blog, business, moment) ficam de fora.
  const canRepost =
    !post.community &&
    !["PAGE", "ARTICLE", "BLOG", "BUSINESS", "MOMENT", "INSTANTE"].includes(post.type);
  // O clique abre o diálogo, que oferece republicar direto ou com uma opinião (até 600).
  const [repostOpen, setRepostOpen] = useState(false);
  const repostMounted = useMountedOnce(repostOpen);

  const navigate = useNavigate();

  const trackShare = async () => {
    try {
      const result = await reactionsApi.share(post.id);
      updatePostInQueryCache(queryClient, post.id, (current) => ({
        ...current,
        counters: result.counters,
      }));
    } catch {
      // contagem falhou mas a acao continua
    }
  };

  const resolvePostUrl = () => shareUrl ?? `${window.location.origin}/post/${post.id}`;

  const handleCopyLink = async () => {
    void trackShare();
    try {
      await navigator.clipboard.writeText(resolvePostUrl());
      toast(texts.posts.shareCopied, "success");
    } catch {
      toast(texts.posts.shareCopied, "error");
    }
  };

  const handleNativeShare = async () => {
    void trackShare();
    try {
      await navigator.share({ url: resolvePostUrl() });
    } catch {
      // usuario cancelou
    }
  };

  const handleSendViaChat = async () => {
    void trackShare();
    try {
      await navigator.clipboard.writeText(resolvePostUrl());
      toast("Link copiado. Cole na conversa.", "success");
      void navigate({ to: "/mensagens" });
    } catch {
      toast("Não foi possível copiar o link.", "error");
    }
  };

  const canNativeShare = () => typeof navigator !== "undefined" && "share" in navigator;

  return (
    <PostActionsView
      emojis={REACTION_PICKER_EMOJIS}
      reactionStatus={post.currentUserReaction ?? null}
      onReact={toggleReaction}
      // Enquanto há reação em andamento, o estado otimista manda — a prop do feed não sobrescreve.
      reactionPending={card?.reactionPending ?? false}
      motionAllowed={motionAllowed}
      reactionCount={reactionCount}
      reactionSummary={post.reactionSummary ?? undefined}
      commentsCount={postCounters.comments}
      repostsCount={postCounters.reposts ?? 0}
      savesCount={postCounters.saves}
      saved={saved}
      canRepost={canRepost}
      reposted={post.currentUserReposted ?? false}
      onShowReactions={() => setShowReactions(post.id, true)}
      onComments={onComments}
      onRepost={() => {
        if (!requireAuth()) return;
        setRepostOpen(true);
      }}
      onShare={() => void handleCopyLink()}
      shareMenu={
        <>
          <Button variant="ghost" size="sm" onClick={() => void handleSendViaChat()}>
            <MessageCircle /> Enviar via chat
          </Button>

          <Button variant="ghost" size="sm" onClick={() => void handleCopyLink()}>
            <Copy /> Copiar link
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => void (canNativeShare() ? handleNativeShare() : handleCopyLink())}
          >
            <ExternalLink /> Compartilhar via...
          </Button>
        </>
      }
      onReport={() => setShowReport(post.id, true)}
      onSave={handleSave}
      onDestinos={destinos.disponivel ? destinos.abrir : undefined}
      dialogs={
        <>
          {/* Admin da plataforma: remoção direta do post, com motivo, sem denúncia nem votação.
              Para o resto, nada é montado. */}
          {isPlatformAdmin && <AdminPostRemoveButton postId={post.id} />}
          {destinosMounted && (
            <PostDestinosDialog
              open={destinos.open}
              onOpenChange={destinos.onOpenChange}
              postId={post.id}
              murais={destinos.murais}
              colecoes={destinos.colecoes}
              carregando={destinos.carregando}
              pendentes={destinos.pendentes}
              erro={destinos.erro}
              onColarNoMural={destinos.colarNoMural}
              onGuardarNaColecao={(colecaoId) =>
                destinos.guardarNaColecao(colecaoId, saved, setSaved)
              }
            />
          )}
          {repostMounted && (
            <RepostDialog
              postId={post.id}
              reposted={post.currentUserReposted ?? false}
              open={repostOpen}
              onOpenChange={setRepostOpen}
            />
          )}
          {reactionsMounted && <ReactionsDialog postId={post.id} />}
          {sealsMounted && <SealsDialog postId={post.id} />}
          {reportMounted && (
            <ReportDialog
              targetId={post.id}
              targetType="POST"
              open={showReport}
              onOpenChange={(next) => setShowReport(post.id, next)}
            />
          )}
        </>
      }
    >
      {children}
    </PostActionsView>
  );
}
