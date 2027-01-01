import { useEffect, useRef, useSyncExternalStore } from "react";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";

import type { CallSignalEvent } from "@/types/application/call/call-signal-event";
import type { CallStreamEvent } from "@/types/application/call/call-stream-event";

import { apiUrl } from "./api-client";
import { refreshConversation, refreshNotifications, resyncInbox } from "./inbox-sync";
import { liteInterval } from "./lite-mode";

/**
 * Inbox in real time: one server-sent events stream per tab says "conversation X changed" and the
 * matching queries refetch. The stream never carries message content (E2E stays end to end): the
 * refetch goes through the usual endpoints.
 *
 * While the stream is down (offline, proxy hiccup, expired session) the inbox falls back to the
 * old polling, so nothing goes stale; once it is back, polling stops.
 */

/** A stream closed for good (401, server restart) is tried again after this long. */
const RETRY_CLOSED_MS = 30_000;

let live = false;
const listeners = new Set<() => void>();
/** Quem quer saber dos eventos de chamada (o provider de chamadas), além do refetch do stream. */
const callListeners = new Set<(event: CallStreamEvent) => void>();
/** Quem escuta sinais P2P: acorda o polling da caixa de entrada daquela chamada. */
const callSignalListeners = new Set<(event: CallSignalEvent) => void>();

/** Assina o evento `call` do stream. Devolve a função de cancelar. */
export function subscribeToCallEvents(listener: (event: CallStreamEvent) => void) {
  callListeners.add(listener);
  return () => {
    callListeners.delete(listener);
  };
}

/** Assina o evento `call-signal` do stream. Devolve a função de cancelar. */
export function subscribeToCallSignalEvents(listener: (event: CallSignalEvent) => void) {
  callSignalListeners.add(listener);
  return () => {
    callSignalListeners.delete(listener);
  };
}

function setLive(next: boolean) {
  if (live === next) return;
  live = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the stream is connected; the server render never has one. */
export function useMessageStreamLive(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => live,
    () => false,
  );
}

/** Polling interval for inbox queries: off while the stream delivers changes. */
export function useInboxPollInterval(baseMs: number, lite: boolean): number | false {
  return useMessageStreamLive() ? false : liteInterval(baseMs, lite);
}

export function handleConversationChanged(queryClient: QueryClient, data: string) {
  let conversationId: unknown;
  try {
    conversationId = (JSON.parse(data) as { conversationId?: unknown }).conversationId;
  } catch {
    return;
  }
  if (typeof conversationId !== "string") return;
  // Só a primeira página de cada lista na tela, e só a thread se ela estiver aberta: invalidar o
  // prefixo refazia todas as páginas carregadas de todas as consultas de uma vez.
  void refreshConversation(queryClient, conversationId);
}

/**
 * "Chegou aviso para você" (`event: notification`): o sino e a lista recarregam na hora. Antes o
 * stream só falava de conversa e chamada, então um aviso criado com a aba aberta só aparecia no
 * próximo carregamento da página. O corpo traz só id e tipo; o texto vem do endpoint de avisos.
 */
export function handleNotificationCreated(queryClient: QueryClient, data: string) {
  let payload: { notificationId?: unknown; kind?: unknown };
  try {
    payload = JSON.parse(data) as { notificationId?: unknown; kind?: unknown };
  } catch {
    return;
  }
  if (typeof payload.notificationId !== "string") return;
  void refreshNotifications(queryClient);
}

/**
 * "A chamada X mudou" (`event: call`): só ids e estado. Quem consome busca o estado real pelas
 * rotas de chamadas (que autorizam de novo) e atualiza a tela.
 */
export function handleCallChanged(
  queryClient: QueryClient,
  data: string,
  onCall?: (event: CallStreamEvent) => void,
) {
  let payload: {
    callId?: unknown;
    state?: unknown;
    hostUserId?: unknown;
    mentoringSessionId?: unknown;
    mentoringMentorId?: unknown;
  };
  try {
    payload = JSON.parse(data) as typeof payload;
  } catch {
    return;
  }
  if (typeof payload.callId !== "string" || typeof payload.state !== "string") return;
  void queryClient.invalidateQueries({ queryKey: ["calls"] });
  onCall?.({
    callId: payload.callId,
    state: payload.state,
    hostUserId: typeof payload.hostUserId === "string" ? payload.hostUserId : null,
    mentoringSessionId:
      typeof payload.mentoringSessionId === "string" ? payload.mentoringSessionId : null,
    mentoringMentorId:
      typeof payload.mentoringMentorId === "string" ? payload.mentoringMentorId : null,
  });
}

/**
 * "Chegou um sinal P2P para você" (`event: call-signal`): o corpo só diz qual chamada e de quem;
 * o sinal em si é buscado na caixa de entrada da chamada. Não invalida consultas: sinal é
 * transitório e não muda o estado da sala.
 */
export function handleCallSignal(data: string, onSignal?: (event: CallSignalEvent) => void) {
  let payload: { callId?: unknown; signalId?: unknown; fromUserId?: unknown; kind?: unknown };
  try {
    payload = JSON.parse(data) as typeof payload;
  } catch {
    return;
  }
  if (
    typeof payload.callId !== "string" ||
    typeof payload.signalId !== "string" ||
    typeof payload.fromUserId !== "string" ||
    typeof payload.kind !== "string"
  ) {
    return;
  }
  onSignal?.({
    callId: payload.callId,
    signalId: payload.signalId,
    fromUserId: payload.fromUserId,
    kind: payload.kind,
  });
}

/** Opens the stream for the signed-in user; mount once, only with a session. */
export function useMessageStream(onCall?: (event: CallStreamEvent) => void) {
  const queryClient = useQueryClient();
  // Callback em ref: reconectar o stream a cada render não é aceitável.
  const callListener = useRef(onCall);
  callListener.current = onCall;

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      source = new EventSource(apiUrl("/conversations/stream"), { withCredentials: true });
      source.onopen = () => {
        setLive(true);
        // Whatever changed while disconnected was missed: catch up once, first page only.
        void resyncInbox(queryClient);
      };
      source.addEventListener("conversation", (event) =>
        handleConversationChanged(queryClient, (event as MessageEvent<string>).data),
      );
      source.addEventListener("notification", (event) =>
        handleNotificationCreated(queryClient, (event as MessageEvent<string>).data),
      );
      source.addEventListener("call", (event) =>
        handleCallChanged(queryClient, (event as MessageEvent<string>).data, (callEvent) => {
          callListener.current?.(callEvent);
          callListeners.forEach((listener) => listener(callEvent));
        }),
      );
      source.addEventListener("call-signal", (event) =>
        handleCallSignal((event as MessageEvent<string>).data, (signalEvent) => {
          callSignalListeners.forEach((listener) => listener(signalEvent));
        }),
      );
      source.onerror = () => {
        setLive(false);
        // CONNECTING means the browser is already reconnecting on its own; CLOSED means it gave up.
        if (source?.readyState === EventSource.CLOSED) {
          source.close();
          retry = setTimeout(connect, RETRY_CLOSED_MS);
        }
      };
    };

    connect();
    return () => {
      clearTimeout(retry);
      source?.close();
      setLive(false);
    };
  }, [queryClient]);
}
