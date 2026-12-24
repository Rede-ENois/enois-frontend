import type { Message } from "@/types/application/message/message";

/**
 * Aplica localmente o alternar de reação do backend (POST no mesmo emoji remove). Mantém o
 * `reactions` coerente com `myReaction`: contagem zerada some do mapa, trocar de emoji desconta
 * o anterior. É a mesma regra do `addReaction` do serviço, repetida aqui de propósito — o cache
 * otimista precisa adiantar o resultado sem esperar a resposta.
 */
export function applyReactionToggle(m: Message, type: string): Message {
  const reactions = { ...(m.reactions ?? {}) };
  const remove = (emoji: string) => {
    const count = Math.max(0, (reactions[emoji] ?? 1) - 1);
    if (count === 0) delete reactions[emoji];
    else reactions[emoji] = count;
  };

  if (m.myReaction === type) {
    remove(type);
    return { ...m, reactions, myReaction: null };
  }

  if (m.myReaction) remove(m.myReaction);
  reactions[type] = (reactions[type] ?? 0) + 1;
  return { ...m, reactions, myReaction: type };
}
