import { ApiError } from "@/lib/api-client";

/**
 * O que dizer quando a decisão (ou a investigação) da contestação falha. O backend manda um
 * código estável; a tela mostra a razão concreta em vez de "não foi possível". Sem código
 * conhecido, a mensagem do servidor quando existe e um genérico por último.
 */
export function disputeErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "REVERSAL_NOT_POSSIBLE":
        return "Quem recebeu não tem mais saldo para devolver: a reversão fica com o suporte.";
      case "DISPUTE_ALREADY_DECIDED":
        return "Esta contestação já foi decidida por outra pessoa. Atualizamos a fila.";
      case "DECISION_NOTE_REQUIRED":
        return "A nota da decisão precisa explicar o motivo (pelo menos 10 caracteres).";
      case "DISPUTE_NOT_FOUND":
        return "Contestação não encontrada: alguém pode ter mudado a fila. Recarregue a página.";
      case "CONTEST_WINDOW_CLOSED":
        return "O prazo de contestação (7 dias) já fechou.";
      default:
        break;
    }
    if (error.status === 403) {
      return "Só administração pode decidir contestações.";
    }
  }
  return "Não foi possível decidir a contestação.";
}
