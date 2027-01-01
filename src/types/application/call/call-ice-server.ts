/** Servidor ICE devolvido pelo backend no join (STUN fixo ou TURN com credencial efêmera). */
export type CallIceServer = {
  urls: string[];
  username?: string | null;
  credential?: string | null;
};
