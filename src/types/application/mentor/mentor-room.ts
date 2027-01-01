import type { MentorRoomMode } from "./mentor-room-mode";

/** Sala configurada pelo mentor (visão do dono) — o endereço da sala fixa não é público. */
export type MentorRoom = {
  roomMode: MentorRoomMode;
  /** Link externo da sala própria; `null` nas salas nativas (a entrada passa pelo join P2P da sessão). */
  roomUrl: string | null;
  meetingUrl: string | null;
  /** Nome da sala fixa nativa (derivado do id quando o mentor não escolheu um). */
  roomSlug: string | null;
};
