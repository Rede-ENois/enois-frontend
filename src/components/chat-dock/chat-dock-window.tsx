import { useQuery } from "@tanstack/react-query";

import { useChatDockStore } from "@/stores/chat-dock.store";
import { texts } from "@/texts";

import { messagesApi } from "@/lib/api";
import { conversationPeer } from "@/lib/conversation-peer";
import { useCurrentUser } from "@/lib/current-user";
import { profileQueries } from "@/lib/query-options/profiles";

import { ChatDockWindowFrame } from "@/components/design-system/chat-dock-window-frame";
import { ConversationThread } from "@/components/messages/conversation-thread";

/**
 * Mini-janela de conversa flutuante. Reaproveita o ConversationThread inteiro —
 * ele ja foi projetado pra viver fora da rota. Minimizar recolhe a janela numa barra compacta
 * sem fechar a conversa: pelo dock ou pela lista ela volta com o histórico no lugar.
 */
export function ChatDockWindow({ conversationId }: { conversationId: string }) {
  const closeChat = useChatDockStore((s) => s.closeChat);
  const minimizeChat = useChatDockStore((s) => s.minimizeChat);
  const restoreChat = useChatDockStore((s) => s.restoreChat);
  const minimized = useChatDockStore((s) => s.minimizedChats.includes(conversationId));
  const { data: currentUser } = useCurrentUser();

  const {
    data: conversation,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () => messagesApi.getConversation(conversationId),
    staleTime: 60_000,
    retry: 1,
  });

  const currentUserId = currentUser?.id ?? null;
  const otherId = conversation?.participantIds.find((id) => id !== currentUserId);
  const { data: otherUser } = useQuery({
    ...profileQueries.byId(otherId ?? ""),
    enabled: !!otherId && !!conversation,
  });

  // Conversa apagada, id antigo no localStorage, ou falha de rede: fecha a janela
  // em vez de ficar no skeleton eterno.
  if (isError || (!isLoading && !conversation)) {
    closeChat(conversationId);
    return null;
  }

  const peer =
    conversation && otherId ? conversationPeer(conversation, otherId, otherUser).peer : undefined;
  const title =
    conversation?.kind === "GROUP" && conversation.title
      ? conversation.title
      : (peer?.name ?? conversation?.title ?? texts.messages.chatWindowFallback);

  return (
    <ChatDockWindowFrame
      loading={isLoading || !conversation}
      minimized={minimized}
      title={title}
      onMinimize={() => minimizeChat(conversationId)}
      onRestore={() => restoreChat(conversationId)}
      onClose={() => closeChat(conversationId)}
    >
      {conversation && (
        <ConversationThread conversation={conversation} currentUserId={currentUser?.id ?? null} />
      )}
    </ChatDockWindowFrame>
  );
}
