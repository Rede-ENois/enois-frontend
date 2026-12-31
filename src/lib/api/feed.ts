import type { PageResponse } from "@/types/application/api/page-response";
import type { StatusResponse } from "@/types/application/api/status-response";
import type { AcceptedAnswerView } from "@/types/application/feed/accepted-answer-view";
import type { BulkDeleteInput } from "@/types/application/feed/bulk-delete-input";
import type { BulkDeleteResult } from "@/types/application/feed/bulk-delete-result";
import type { CreatePostInput } from "@/types/application/feed/create-post-input";
import type { DeleteResult } from "@/types/application/feed/delete-result";
import type { DiarioPagina } from "@/types/application/feed/diario-pagina";
import type { DraftPostInput } from "@/types/application/feed/draft-post-input";
import type { DraftPostView } from "@/types/application/feed/draft-post-view";
import type { FeedPage } from "@/types/application/feed/feed-page";
import type { FeedTab } from "@/types/application/feed/feed-tab";
import type { PollView } from "@/types/application/feed/poll-view";
import type { PostTranslation } from "@/types/application/feed/post-translation";
import type { PostView } from "@/types/application/feed/post-view";
import type { ProfileReplyView } from "@/types/application/feed/profile-reply-view";
import type { PublicPostsPage } from "@/types/application/feed/public-posts-page";
import type { ScheduledPostView } from "@/types/application/feed/scheduled-post-view";

import { ApiError, api, buildQuery } from "../api-client";

export const feedApi = {
  /** Feed corporativo: só o que as identidades profissionais assinam. */
  corporate: (cursor?: string | null, limit = 20) =>
    api.get<PageResponse<PostView>>(
      `/feed/corporate${buildQuery({ cursor: cursor ?? undefined, limit })}`,
    ),

  /** Página pública de um perfil profissional: só as publicações BUSINESS daquele @. */
  corporateByUsername: (username: string, cursor?: string | null, limit = 20) =>
    api.get<PageResponse<PostView>>(
      `/corporate/${encodeURIComponent(username)}/posts${buildQuery({ cursor: cursor ?? undefined, limit })}`,
    ),

  /** `type` and `resolved` are only honored by the backend with tab=ALL. */
  list: (cursor?: string | null, limit = 20, tab?: FeedTab, type?: string, resolved?: boolean) =>
    api.get<FeedPage>(`/feed${buildQuery({ cursor, limit, tab, type, resolved })}`),

  /** Avança o marcador "Você está em dia" (só anda para frente; 204). */
  markSeen: (seenUntil: string) => api.post<void>("/feed/seen", { seenUntil }),

  create: (data: CreatePostInput) => api.post<PostView>("/feed/posts", data),

  get: (postId: string) => api.get<PostView>(`/feed/posts/${postId}`),

  /** Tradução sob demanda do conteúdo do post (motor interno/backend; o navegador não chama terceiros). */
  translatePost: (postId: string, targetLanguage: string) =>
    api.post<PostTranslation>(`/feed/posts/${postId}/translations`, { targetLanguage }),

  /**
   * Índice público dos posts que abrem sem sessão (o sitemap do site). O recorte de
   * elegibilidade está no backend; aqui só se pagina pelo cursor até o fim.
   */
  publicIndex: (cursor?: string | null, limit = 500) =>
    api.get<PublicPostsPage>(`/feed/public${buildQuery({ cursor: cursor ?? undefined, limit })}`),

  /**
   * Voto da enquete: registra (ou troca) a seleção enquanto ela está aberta. Escolha única
   * manda `option`; múltipla escolha manda `options`. Depois do prazo o backend responde 409
   * `POLL_CLOSED` e o resultado fica congelado.
   */
  votePoll: (postId: string, corpo: { option?: number; options?: number[] }) =>
    api.post<PollView>(`/feed/posts/${postId}/poll/vote`, corpo),

  listByUser: (username: string, cursor?: string | null, limit = 20) =>
    api.get<PageResponse<PostView>>(`/users/${username}/posts${buildQuery({ cursor, limit })}`),

  listByUserId: (userId: string, cursor?: string | null, limit = 20, tab?: string) =>
    api.get<PageResponse<PostView>>(`/users/${userId}/posts${buildQuery({ cursor, limit, tab })}`),

  /** O post fixado no topo do perfil; `404 NO_PINNED_POST` vira `null` — não há fixado. */
  pinnedOnProfile: (username: string) =>
    api.get<PostView>(`/users/${username}/pin`).catch((err: unknown) => {
      if (err instanceof ApiError && err.code === "NO_PINNED_POST") return null;
      throw err;
    }),

  pinOnProfile: (username: string, postId: string) =>
    api.post<PostView>(`/users/${username}/pin`, { postId }),

  unpinOnProfile: (username: string) => api.delete<StatusResponse>(`/users/${username}/pin`),

  listReplies: (username: string, cursor?: string | null, limit = 20) =>
    api.get<PageResponse<ProfileReplyView>>(
      `/users/${username}/replies${buildQuery({ cursor, limit })}`,
    ),

  /** Diário de atividade do perfil: linha do tempo unificada (comentários só para o dono). */
  listDiario: (username: string, cursor?: string | null, limit = 20) =>
    api.get<DiarioPagina>(`/users/${username}/diario${buildQuery({ cursor, limit })}`),

  // `pageHtml` so vai em post do tipo PAGE e `articleBody` so em ARTICLE; o backend descarta nos
  // demais tipos. Num artigo o corpo e obrigatorio tambem na edicao.
  update: (
    postId: string,
    data: {
      content: string;
      tags?: string[];
      pageHtml?: string;
      articleBody?: string;
      type?: string;
    },
  ) => api.patch<PostView>(`/feed/posts/${postId}`, data),

  /** Desfaz a exclusão do próprio post (soft delete reversível). */
  restore: (postId: string) => api.post<PostView>(`/feed/posts/${postId}/restore`),

  /** The asker marks another person's comment as the answer to a QUESTION. */
  acceptAnswer: (postId: string, commentId: string) =>
    api.post<AcceptedAnswerView>(`/feed/posts/${postId}/accepted-answer`, { commentId }),

  /** Reopens the question. */
  unacceptAnswer: (postId: string) =>
    api.delete<AcceptedAnswerView>(`/feed/posts/${postId}/accepted-answer`),

  delete: (postId: string) => api.delete<DeleteResult>(`/feed/posts/${postId}`),

  listSaved: (cursor?: string | null, limit = 20) =>
    api.get<PageResponse<PostView>>(`/feed/saved${buildQuery({ cursor, limit })}`),

  bulkDelete: (data: BulkDeleteInput) =>
    api.post<BulkDeleteResult>("/feed/posts/bulk-delete", data),

  // --- agendamento: o post só existe no feed quando o horário chega ---

  /** Marca um post para ir ao ar sozinho na data/hora escolhida (ISO 8601, UTC). */
  schedule: (data: {
    type: string;
    content?: string;
    pageHtml?: string;
    articleBody?: string;
    tags?: string[];
    mediaIds?: string[];
    mediaSpoiler?: boolean;
    mentionedUserIds?: string[];
    communityId?: string;
    /** Assunto do post avulso (viaja com o agendado; em comunidade o post herda o dela). */
    topic?: string;
    /** Alternativas da enquete, quando `type` é POLL: são o conteúdo e viajam até a publicação. */
    pollOptions?: string[];
    scheduledAt: string;
  }) => api.post<ScheduledPostView>("/feed/scheduled", data),

  /** Os agendados de quem está logado, do mais próximo ao mais distante. */
  scheduled: () => api.get<ScheduledPostView[]>("/feed/scheduled"),

  cancelScheduled: (id: string) =>
    api.delete<{ id: string; status: string }>(`/feed/scheduled/${encodeURIComponent(id)}`),

  // --- rascunho: onde a pessoa parou de escrever, um por conta, em qualquer dispositivo ---

  /** O meu rascunho atual; `draft` nulo quando não há rascunho. */
  draft: () => api.get<{ draft: DraftPostView | null }>("/feed/draft"),

  /** Salva (substitui) o meu rascunho; a resposta traz o rascunho com o `updatedAt` novo. */
  saveDraft: (data: DraftPostInput) => api.put<{ draft: DraftPostView }>("/feed/draft", data),

  /** Descarta o meu rascunho; sem rascunho continua ok (idempotente). */
  discardDraft: () => api.delete<{ status: string }>("/feed/draft"),

  /** A lista de rascunhos da pessoa (blog: mais de um texto sem perder nenhum). */
  drafts: () => api.get<{ drafts: DraftPostView[] }>("/feed/drafts"),

  /** Cria um rascunho novo na lista. */
  createDraft: (data: DraftPostInput) => api.put<{ draft: DraftPostView }>("/feed/drafts", data),

  /** Salva por cima de um rascunho específico da lista. */
  saveDraftById: (draftId: string, data: DraftPostInput) =>
    api.put<{ draft: DraftPostView }>(`/feed/drafts/${encodeURIComponent(draftId)}`, data),

  /** Descarta um rascunho específico da lista. */
  discardDraftById: (draftId: string) =>
    api.delete<{ status: string }>(`/feed/drafts/${encodeURIComponent(draftId)}`),
};
