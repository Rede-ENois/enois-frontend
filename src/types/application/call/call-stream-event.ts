/**
 * Evento `call` do stream: mudança de estado de uma chamada. O `hostUserId` pode ajudar a tela a
 * trocar o dono da sala antes do próximo roster, mas o roster continua sendo a fonte da verdade.
 */
export type CallStreamEvent = {
  callId: string;
  state: string;
  hostUserId: string | null;
  mentoringSessionId: string | null;
  mentoringMentorId: string | null;
};
