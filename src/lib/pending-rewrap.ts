/**
 * O aviso de que uma conta entrou.
 *
 * A troca de senha revoga a sessão e o login entra de novo logo depois; se a recifragem das chaves
 * ficou pela metade, o servidor só aceita o reenvio com a sessão NOVA (`storeSession` dispara este
 * evento). Quem escuta é `PendingRewrapRetry`, que abre o envelope da recifragem pendente com a
 * privada da sessão (ver `stores/senha-recifragem.store`) e reenvia.
 */
export const EVENTO_ENTRADA = "enois:sessao-iniciada";

/** Avisa que uma conta entrou: a fila pendente pode ser retomada com a sessão que acabou de abrir. */
export function fireSessionStarted(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVENTO_ENTRADA));
}
