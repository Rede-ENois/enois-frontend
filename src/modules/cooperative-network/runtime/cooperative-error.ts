/** Erro de regra local do runtime (não veio do HTTP): código estável para UI e testes. */
export class CooperativeNetworkError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "CooperativeNetworkError";
  }
}
