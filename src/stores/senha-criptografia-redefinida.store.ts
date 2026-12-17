/**
 * A senha da criptografia foi redefinida nesta aba.
 *
 * A tela que abre a redefinição (o diálogo do banner) e a que mostra "deu certo" são a mesma rota,
 * relida depois da recarga: um `let` de módulo não atravessa isso. A marca fica na sessão da aba —
 * junto com a senha nova, que também não vai para o disco — e some quando a pessoa fecha a aba.
 */
const CHAVE = "enois:e2e-senha-redefinida";

/** Só a marca: nada da senha passa por aqui. */
export function marcarSenhaRedefinidaNaAba(): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(CHAVE, "1");
}

export function senhaRedefinidaNaAba(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(CHAVE) !== null;
}

export function limparSenhaRedefinidaNaAba(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(CHAVE);
}
