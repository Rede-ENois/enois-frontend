/** Resposta de `POST /mentors/sessions/{id}/rating`: a avaliação gravada. */
export type SessionRating = {
  sessionId: string;
  score: number;
  comment: string | null;
  createdAt: string;
};
