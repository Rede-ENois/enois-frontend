/** Um post que abre sem sessão, como a API o devolve para o sitemap. */
export type PublicPostLink = {
  id: string;
  createdAt: string;
  /** `editedAt` quando o post foi editado depois de publicado; senão o `createdAt`. */
  updatedAt: string;
};
