import type { GradeDoHistorico } from "@/types/lib/reactions/grade-do-historico";

/**
 * O histórico das casas do compacto, por casa (`LIKE`, `HEART_PURPLE`, … do design system).
 *
 * O compacto é o mesmo na tela toda — o do post, o da mensagem, o do comentário —, mas cada um vive
 * numa casa própria: a reação postada no feed não é a que foi na conversa. Nada é escolhido à mão;
 * a reação tocada vai para a frente do histórico daquela casa.
 */
export interface ReacoesFavoritasState {
  grades: Record<string, GradeDoHistorico>;

  /** A reação usada no compacto da casa vai para a frente do histórico dela. */
  usar: (grade: string, tipo: string) => unknown;

  /** A casa tocada no compacto dessa casa não cai bem para se tocar de novo: fica na frente. */
  tocar: (grade: string, tipo: string) => unknown;
}
