/** Um jogo com o progresso vinculado à conta (resposta de `GET /games/vinculados`). */
export type GameLinkedItem = {
  id: string;
  slug: string;
  title: string;
  cover: string | null;
  url: string;
};
