import type { MentorRoomMode } from "./mentor-room-mode";
import type { SessionStatus } from "./session-status";

/** Sessão vista por quem agendou (mentorado): quem atende, quando e por quanto. */
export type MySession = {
  id: string;
  mentorId: string;
  mentorUsername: string | null;
  mentorName: string | null;
  mentorAvatar: string | null;
  startsAt: string | null;
  endsAt: string | null;
  message: string | null;
  status: SessionStatus;
  /** Preço pago em milésimos de faísca (`null` quando a sessão é gratuita). */
  priceSparks: number | null;
  /** Link externo congelado no agendamento (`null` nas salas nativas, que entram pelo P2P). */
  roomUrl: string | null;
  /** Como a sala foi escolhida quando a sessão foi marcada. */
  roomMode: MentorRoomMode | null;
  createdAt: string;
  /** Nota da sessão (1 a 5) dada por quem agendou; `null` enquanto não avaliada. */
  rating: number | null;
  /** Quando a avaliação foi gravada (ISO-8601); `null` enquanto não avaliada. */
  ratedAt: string | null;
  /** Comentário opcional da avaliação; `null` quando não houve ou ficou em branco. */
  ratingComment: string | null;
};
