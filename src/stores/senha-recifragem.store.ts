/**
 * A senha nova que abre a recifragem pendente, guardada só na sessão da aba.
 *
 * A troca de senha revoga a sessão, o diálogo guarda a senha nova aqui e navega para o login — uma
 * navegação de documento inteiro, que apaga `let` de módulo. Por isso o lugar é o `sessionStorage`:
 * sobrevive ao reload que o próprio diálogo faz (e ao login no mesmo documento) e morre com a aba,
 * sem nunca ir para o disco. Quem consome é `PendingRewrapRetry`, com a sessão nova.
 */
const CHAVE_SENHA_RECIFRAGEM = "enois:senha-recifragem";

function escrever(valor: string | null): void {
  if (typeof window === "undefined") return;
  if (valor === null) sessionStorage.removeItem(CHAVE_SENHA_RECIFRAGEM);
  else sessionStorage.setItem(CHAVE_SENHA_RECIFRAGEM, valor);
}

function ler(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(CHAVE_SENHA_RECIFRAGEM);
}

export function guardarSenhaNovaDaRecifragem(password: string): void {
  escrever(password);
}

/** Lê a senha guardada e a descarta — quem chamou é o único que a usa, uma vez. */
export function consumirSenhaNovaDaRecifragem(): string | null {
  const senha = ler();
  if (senha !== null) escrever(null);
  return senha;
}

/** Só esvazia: a tentativa concluiu e a senha não tem mais por que ficar na aba. */
export function descartarSenhaNovaDaRecifragem(): void {
  escrever(null);
}
