/** O contexto que o router passa para o `head` de uma rota (só o que os testes usam). */
export type SeoHeadContext = {
  loaderData?: unknown;
  params?: Record<string, string>;
  match?: { pathname: string };
};
