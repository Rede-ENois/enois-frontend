import type { CallJoin } from "../call/call-join";
import type { MentorRoomMode } from "./mentor-room-mode";

/**
 * Entrada autorizada numa sessão de mentoria (`POST /mentors/{id}/sessions/{sessionId}/join`).
 *
 * Salas nativas (`ENOIS_SESSION`/`ENOIS_PERMANENT`) voltam com o join P2P pronto — a mídia vai
 * direto entre os navegadores e o servidor só faz o plano de controle. Sala própria do mentor
 * (`CUSTOM`) volta só com o link externo (`call` nulo).
 */
export type SessionAccess = {
  sessionId: string;
  roomMode: MentorRoomMode;
  roomUrl: string | null;
  call: CallJoin | null;
};
