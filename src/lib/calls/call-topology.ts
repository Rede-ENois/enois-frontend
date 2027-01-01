import type { CallTopologyPlan } from "@/types/application/call/call-topology-plan";

/**
 * Escolhe quantas conexões diretas esta ponta mantém conforme o tamanho da sala.
 *
 * - Até 4 pessoas: todo mundo fala direto com todo mundo (`mesh`). Carga mínima e latência de um
 *   salto só.
 * - Mais de 4: cada pessoa vira vizinha de duas pessoas num anel determinístico ordenado pelo id.
 *   Ninguém é hub — a carga de encaminhar mídia fica distribuída por todas as pontas, e a saída
 *   de alguém só refaz o anel dos que ficaram.
 *
 * O plano é uma função pura do roster: todas as pontas chegam ao mesmo desenho sem combinar nada
 * pelo servidor.
 */
export function planCallTopology(
  rosterUserIds: readonly string[],
  localUserId: string,
): CallTopologyPlan {
  const sorted = [...new Set([...rosterUserIds, localUserId])].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  if (sorted.length <= 4) {
    return {
      topology: "mesh",
      peers: sorted.filter((userId) => userId !== localUserId),
    };
  }
  const index = sorted.indexOf(localUserId);
  const prev = sorted[(index - 1 + sorted.length) % sorted.length];
  const next = sorted[(index + 1) % sorted.length];
  const peers = [...new Set([prev, next])].filter((userId) => userId !== localUserId);
  return { topology: "relay", peers };
}

/**
 * Os dois vizinhos do anel na ordem do roster: `prev` entrega mídia no sentido horário e `next`
 * recebe o encaminhamento. Usado para escolher por onde cada faixa entra e sai sem criar laço.
 */
export function ringNeighbors(
  rosterUserIds: readonly string[],
  localUserId: string,
): { prev: string | null; next: string | null } {
  const sorted = [...new Set([...rosterUserIds, localUserId])].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  if (sorted.length <= 4) return { prev: null, next: null };
  const index = sorted.indexOf(localUserId);
  return {
    prev: sorted[(index - 1 + sorted.length) % sorted.length] ?? null,
    next: sorted[(index + 1) % sorted.length] ?? null,
  };
}
