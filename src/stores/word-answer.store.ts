import type { WordAnswerState } from "@/types/stores/word-answer-state";
import { create } from "zustand";

/**
 * A resposta da Palavra do dia quando o desafio terminou em derrota. O provedor do design system
 * lê daqui para trocar a mensagem de fim de jogo pela que revela a palavra certa — o pacote
 * publicado ainda não traz `answer` no tipo nem na view, então o aviso entra pelo override de
 * mensagens sem depender de uma versão nova do design system.
 */
export const useWordAnswerStore = create<WordAnswerState>()((set) => ({
  answer: null,
  setAnswer: (answer) => set({ answer }),
}));
