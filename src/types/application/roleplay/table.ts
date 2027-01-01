/** Mesa da campanha: chamada de voz P2P opcional, ordem de turno e cena vivas no servidor. */
export type GameTable = {
  id: string;
  campaignId: string;
  name: string;
  ownerId: string;
  voiceRoomId: string | null;
  open: boolean;
  createdAt: string;
};
