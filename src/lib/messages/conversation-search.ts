import type { Conversation } from "@/types/application/message/conversation";

/**
 * Busca da caixa de entrada filtra a lista já carregada pelo que a linha mostra na tela:
 * o título do grupo e o nome/@ de cada outro participante (identidade profissional quando
 * houver, senão o perfil social vindo do cache). O corpo da conversa não entra na busca —
 * a última mensagem é E2E, e não se decifra a caixa inteira pra digitar duas letras.
 */
export function conversationMatchesQuery(
  conversation: Pick<Conversation, "title" | "participantIds" | "identities">,
  query: string,
  nameOf: (participantId: string) => string | null | undefined,
  viewerId?: string | null,
): boolean {
  const needle = query.trim().toLocaleLowerCase("pt-BR");
  if (!needle) return true;

  const peers = conversation.participantIds.filter((id) => id !== viewerId);
  const haystack = [
    conversation.title,
    ...peers.flatMap((id) => {
      const identity = conversation.identities?.[id];

      return [identity?.name, identity?.username, nameOf(id)];
    }),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .toLocaleLowerCase("pt-BR");

  return haystack.includes(needle);
}
