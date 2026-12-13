/**
 * A senha que abre a recifragem pendente, guardada só em memória da aba.
 *
 * A troca de senha revoga a sessão, então o login entra de novo logo depois. Se a recifragem das
 * chaves ficou pela metade, o servidor só aceita o reenvio com a sessão NOVA (a recifragem durante
 * o login saía com 401), e o envelope precisa da senha nova — a única cópia dela depois da troca é
 * a que a pessoa digitou no login. O diálogo guarda aqui, no envio bem-sucedido, e a primeira tela
 * autenticada entrega para `retomarRecifragemPendente`. Não vai para disco: fechar a aba apaga.
 */
let senhaDoLogin: string | null = null;

export function guardarSenhaDoLoginNova(password: string): void {
  senhaDoLogin = password;
}

/** Lê a senha guardada e a descarta — quem chamou é o único que a usa, uma vez. */
export function consumirSenhaDoLoginNova(): string | null {
  const senha = senhaDoLogin;
  senhaDoLogin = null;
  return senha;
}

export const EVENTO_ENTRADA = "enois:sessao-iniciada";

/** Avisa que uma conta entrou: a fila pendente pode ser retomada com a sessão que acabou de abrir. */
export function fireSessionStarted(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENTO_ENTRADA));
}
