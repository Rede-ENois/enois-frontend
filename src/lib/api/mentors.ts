import type { PageResponse } from "@/types/application/api/page-response";
import type { StatusResponse } from "@/types/application/api/status-response";
import type { AvailabilityRule } from "@/types/application/mentor/availability-rule";
import type { BookSessionResponse } from "@/types/application/mentor/book-session-response";
import type { CreateMentorInput } from "@/types/application/mentor/create-mentor-input";
import type { CreateSlotInput } from "@/types/application/mentor/create-slot-input";
import type { MenteeSession } from "@/types/application/mentor/mentee-session";
import type { Mentor } from "@/types/application/mentor/mentor";
import type { MentorRoom } from "@/types/application/mentor/mentor-room";
import type { MySession } from "@/types/application/mentor/my-session";
import type { SessionAccess } from "@/types/application/mentor/session-access";
import type { SessionRating } from "@/types/application/mentor/session-rating";
import type { TimeSlot } from "@/types/application/mentor/time-slot";
import type { UpdateMentorInput } from "@/types/application/mentor/update-mentor-input";

import { api, buildQuery } from "../api-client";

export const mentorsApi = {
  list: (
    expertise?: string,
    cursor?: string | null,
    limit = 20,
    query?: string,
    signal?: AbortSignal,
  ) =>
    api.get<PageResponse<Mentor>>(`/mentors${buildQuery({ expertise, cursor, limit, query })}`, {
      signal,
    }),

  get: (mentorId: string) => api.get<Mentor>(`/mentors/${mentorId}`),

  create: (data: CreateMentorInput) => api.post<Mentor>("/mentors", data),

  update: (mentorId: string, data: UpdateMentorInput) =>
    api.patch<Mentor>(`/mentors/${mentorId}`, data),

  remove: (mentorId: string) => api.delete<StatusResponse>(`/mentors/${mentorId}`),

  /** O backend pagina a agenda (PageResponse), não devolve um array solto. */
  getSlots: (mentorId: string) => api.get<PageResponse<TimeSlot>>(`/mentors/${mentorId}/slots`),

  deleteSlot: (mentorId: string, slotId: string) =>
    api.delete<StatusResponse>(`/mentors/${mentorId}/slots/${slotId}`),

  createSlot: (mentorId: string, data: CreateSlotInput) =>
    api.post<TimeSlot>(`/mentors/${mentorId}/slots`, data),

  bookSession: (mentorId: string, slotId: string, message?: string) =>
    api.post<BookSessionResponse>(`/mentors/${mentorId}/sessions`, {
      slotId,
      message,
    }),

  /** Sala configurada pelo mentor (só o dono): link permanente ou sala própria. */
  getRoom: (mentorId: string) => api.get<MentorRoom>(`/mentors/${mentorId}/room`),

  /**
   * Entrada na sala da sessão: só quem participa. Sala do Epapo vem com token curto emitido pelo
   * servidor de reunião; sala própria do mentor vem só com o link (`jwt` nulo).
   */
  joinSession: (mentorId: string, sessionId: string) =>
    api.post<SessionAccess>(`/mentors/${mentorId}/sessions/${sessionId}/join`, {}),

  /** Inscrições recebidas (só o dono da agenda). */
  getSessions: (mentorId: string) => api.get<MenteeSession[]>(`/mentors/${mentorId}/sessions`),

  /** Minhas sessões como mentorado: o que eu agendei e em que pé está. */
  getMySessions: () => api.get<MySession[]>("/mentors/sessions/mine"),

  /** O mentor confirma a sessão: libera o valor retido (menos a taxa) para ele. */
  completeSession: (mentorId: string, sessionId: string) =>
    api.post<StatusResponse>(`/mentors/${mentorId}/sessions/${sessionId}/complete`, {}),

  /** Cancela a sessão: o valor retido volta integral para quem pagou. */
  cancelSession: (mentorId: string, sessionId: string) =>
    api.post<StatusResponse>(`/mentors/${mentorId}/sessions/${sessionId}/cancel`, {}),

  /**
   * Avalia a sessão concluída (nota 1 a 5 + comentário opcional). Uma vez só: a segunda tentativa
   * volta 409, porque a primeira nota é a que vale.
   */
  rateSession: (sessionId: string, score: number, comment?: string) =>
    api.post<SessionRating>(`/mentors/sessions/${sessionId}/rating`, {
      score,
      comment: comment?.trim() || undefined,
    }),

  getAvailability: (mentorId: string) =>
    api.get<AvailabilityRule[]>(`/mentors/${mentorId}/availability`),

  saveAvailability: (mentorId: string, items: AvailabilityRule[]) =>
    api.put<AvailabilityRule[]>(`/mentors/${mentorId}/availability`, { items }),
};
