import {
  consumirSenhaNovaDaRecifragem,
  descartarSenhaNovaDaRecifragem,
  guardarSenhaNovaDaRecifragem,
} from "@/stores/senha-recifragem.store";

/**
 * A senha que abre a recifragem pendente, e o aviso de que uma conta entrou.
 *
 * A troca de senha revoga a sessão, então o login entra de novo logo depois. Se a recifragem das
 * chaves ficou pela metade, o servidor só aceita o reenvio com a sessão NOVA (a recifragem durante
 * o login saía com 401), e o envelope precisa da senha nova — a única cópia dela depois da troca é
 * a que a pessoa digitar. O diálogo guarda a senha nova na sessão da aba (ver
 * `stores/senha-recifragem.store`): o relogin é uma navegação de documento inteiro, e a sessão da
 * aba é o único lugar que a atravessa sem ir para o disco. Só a senha NOVA fica lá, e só por
 * enquanto a recifragem está pendente.
 */

export const guardarSenhaDoLoginNova = guardarSenhaNovaDaRecifragem;

/** Lê a senha guardada e a descarta — quem chamou é o único que a usa, uma vez. */
export const consumirSenhaDoLoginNova = consumirSenhaNovaDaRecifragem;

/** A tentativa concluiu: a senha guardada na aba não serve mais para nada. */
export const descartarSenhaDoLoginNova = descartarSenhaNovaDaRecifragem;

export const EVENTO_ENTRADA = "enois:sessao-iniciada";

/** Avisa que uma conta entrou: a fila pendente pode ser retomada com a sessão que acabou de abrir. */
export function fireSessionStarted(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENTO_ENTRADA));
}
