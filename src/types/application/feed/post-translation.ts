/** Resposta de POST /feed/posts/{id}/translations (tradução sob demanda pelo backend). */
export type PostTranslation = {
  postId: string;
  sourceLanguage: string;
  targetLanguage: string;
  content: string;
  articleBody: string | null;
  cached: boolean;
};
