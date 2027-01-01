/**
 * De onde vem a sala da sessão de mentoria (espelha o backend).
 *
 * - `ENOIS_SESSION`: chamada P2P nativa por sessão (padrão, nada para configurar);
 * - `ENOIS_PERMANENT`: uma sala P2P nativa fixa do mentor, a mesma em toda sessão;
 * - `CUSTOM`: sala própria do mentor (Meet, Zoom...), um link externo.
 */
export type MentorRoomMode = "ENOIS_SESSION" | "ENOIS_PERMANENT" | "CUSTOM";
