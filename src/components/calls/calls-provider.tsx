import {
  Suspense,
  createContext,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { CallEngineApi } from "@/types/application/call/call-engine-api";
import type { CallJoin } from "@/types/application/call/call-join";
import type { CallKind } from "@/types/application/call/call-kind";
import type { CallMediaOutcome } from "@/types/application/call/call-media-outcome";
import type { CallMediaResult } from "@/types/application/call/call-media-result";
import type { CallPhase } from "@/types/application/call/call-phase";
import type { CallState } from "@/types/application/call/call-state";
import type { CallView } from "@/types/application/call/call-view";
import type { CallsContextValue } from "@/types/application/call/calls-context-value";
import { isTerminalState } from "@/types/application/call/is-terminal-state";

import { ApiError, apiUrl } from "@/lib/api-client";
import { callsApi } from "@/lib/api/calls";
import { mentorsApi } from "@/lib/api/mentors";
import { CallEngine } from "@/lib/calls/call-engine";
import {
  clearActiveCallEngine,
  getActiveCallEngine,
  setActiveCallEngine,
} from "@/lib/calls/call-engine-store";
import { shouldAutoEnter } from "@/lib/calls/call-entry";
import { acquireCallMedia } from "@/lib/calls/call-media-permission";
import { startPresencePing } from "@/lib/calls/call-presence";
import {
  callInRoom,
  callSessionStore,
  forgetLeftCall,
  getCallSession,
  useCallSession,
  wasCallLeft,
} from "@/lib/calls/call-session";
import { hangUpOnServer, leaveAnsweredRoom } from "@/lib/calls/use-hang-up";
import { getCurrentUserId } from "@/lib/current-user";
import { subscribeToCallEvents, subscribeToCallSignalEvents } from "@/lib/message-stream";
import { hasSession } from "@/lib/require-auth";
import { useIsAuthenticated } from "@/lib/use-auth";

import { startRingtone, unlockRingtoneAudio } from "./call-ringtone";

const CallPanel = lazy(() =>
  import("./call-panel").then((module) => ({ default: module.CallPanel })),
);

/**
 * A chamada vive no topo do app, não numa tela: começar, receber, atender e encerrar funcionam em
 * qualquer página, e o painel é um overlay interno (nunca uma aba nova).
 *
 * O servidor é só o plano de controle: estado, presença, roster, host lógico e sinais efêmeros.
 * A mídia vai direto de um navegador para o outro pelo motor P2P desta aba.
 */

/** Intervalo de conferência da chamada aberta (o stream avisa antes; isto só cobre queda). */
const POLL_MS = 10_000;

/** Quanto tempo a tela de "chamada encerrada" fica antes de sumir sozinha. */
const ENDED_DISMISS_MS = 2_500;

const engineApi: CallEngineApi = {
  sendSignal: (callId, input) => callsApi.sendSignal(callId, input),
  signals: (callId, after) => callsApi.signals(callId, after),
  roster: (callId) => callsApi.roster(callId),
};

const noSession: CallsContextValue = {
  startDirect: async () => {},
  startGroup: async () => {},
  startEvent: async () => {},
  answer: async () => {},
  decline: async () => {},
  open: async () => {},
  openMentoringSession: async () => {},
  leaveFromRoom: async () => {},
  close: () => {},
  call: null,
};

const CallsContext = createContext<CallsContextValue | null>(null);

/**
 * Ações da chamada para as telas. Sem sessão (ou antes da hidratação) as ações avisam e não fazem
 * nada: nenhuma tela precisa checar login para desenhar o botão.
 */
export function useCalls(): CallsContextValue {
  return useContext(CallsContext) ?? noSession;
}

/** A chamada aberta do vínculo: é o banner "Chamando…" / "🔴 ao vivo" da conversa e do grupo. */
export function useOpenCall(input: {
  conversationId?: string;
  groupId?: string;
  topicId?: string;
  eventId?: string;
}) {
  const session = useCallSession();
  const query = useQuery({
    queryKey: [
      "calls",
      "open",
      input.conversationId ?? null,
      input.groupId ?? null,
      input.topicId ?? null,
      input.eventId ?? null,
    ],
    queryFn: () =>
      input.conversationId
        ? callsApi.openOfConversation(input.conversationId)
        : input.eventId
          ? callsApi.openOfEvent(input.eventId)
          : input.topicId
            ? callsApi.openOfTopic(input.groupId ?? "", input.topicId)
            : callsApi.openOfGroup(input.groupId ?? ""),
    enabled: Boolean(input.conversationId || input.groupId || input.eventId),
    refetchInterval: POLL_MS,
  });
  const mine = session.call;
  // A sala do tópico e a sala geral do grupo são chamadas diferentes: comparar só o grupo
  // mostraria a sala errada no banner do tópico. O encontro também tem a sua.
  const sameLink =
    mine !== null &&
    ((input.conversationId !== undefined && mine.conversationId === input.conversationId) ||
      (input.groupId !== undefined &&
        mine.groupId === input.groupId &&
        (mine.topicId ?? null) === (input.topicId ?? null)) ||
      (input.eventId !== undefined && mine.eventId === input.eventId));
  if (sameLink && !isTerminalState(mine.state)) {
    return { call: mine, isLoading: false };
  }
  return { call: query.data ?? null, isLoading: query.isLoading };
}

function messageFor(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return texts.calls.loadError;
}

/** Fecha a tela com o motivo certo, sem inventar estado de sala. */
function failWith(error: unknown) {
  callSessionStore.error(messageFor(error));
}

function stopStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // faixa já encerrada
      }
    });
  } catch {
    // stream já descartado
  }
}

function mediaNoticeFor(outcome: CallMediaOutcome): string | null {
  if (outcome === "denied") return texts.calls.mediaDenied;
  if (outcome === "unavailable") return texts.calls.mediaUnavailable;
  if (outcome === "unsupported") return texts.calls.mediaUnsupported;
  return null;
}

/**
 * A tela está livre para a próxima da fila. Erro ainda ocupa a tela: a pessoa viu um aviso e é ela
 * que fecha. "Joining" também: a entrada na chamada está a caminho.
 */
function isSlotFree(phase: CallPhase): boolean {
  return phase === "idle" || phase === "ended";
}

/**
 * O "Tamo junto" é opt-in: ninguém é chamado nem levado para a sala do grupo. Só um clique em
 * "Entrar" (ou em abrir a chamada) põe a pessoa dentro dela.
 */
function isGroupCall(call: CallView): boolean {
  return call.modality === "GROUP";
}

/**
 * Estado do servidor de uma chamada que não está na tela: atualiza ou tira da fila, e uma chamada
 * nova tocando entra nela. Nunca toma a tela da chamada de cima.
 */
function applyToOtherCall(next: CallView) {
  const queued = getCallSession().waiting.some((held) => held.id === next.id);
  if (isTerminalState(next.state)) {
    callSessionStore.removeWaiting(next.id);
    return;
  }
  if (queued) {
    callSessionStore.updateWaiting(next);
    return;
  }
  if (next.state === "RINGING") {
    callSessionStore.ring(next, next.isInitiator ? "calling" : "incoming");
  }
}

/**
 * Só a casca (chamadas, dock, autenticação). Os filhos são renderizados uma vez: um provider
 * condicional mudaria o tipo da árvore entre "sem sessão" e "com sessão" e remontaria tudo depois
 * da hidratação.
 */
export function CallsProvider({ children }: { children: React.ReactNode }) {
  const authenticated = useIsAuthenticated();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  return <CallsRuntime active={hydrated && authenticated && hasSession()}>{children}</CallsRuntime>;
}

function CallsRuntime({ active, children }: { active: boolean; children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const session = useCallSession();
  const call = session.call;
  const phaseRef = useRef(session.phase);
  // O navegador só libera áudio depois de um gesto. O contexto fica compartilhado: quando o
  // primeiro clique/toque/tecla chega, o mesmo contexto que o toque usa é retomado.
  useEffect(() => unlockRingtoneAudio(), []);
  phaseRef.current = session.phase;
  // Mídia pedida no clique de ligar/atender, guardada até o outro lado atender (1:1).
  const pendingMediaRef = useRef<{ callId: string; result: CallMediaResult } | null>(null);

  const refreshRelated = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["calls"] });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
  }, [queryClient]);

  const stopActiveEngine = useCallback((callId?: string) => {
    const engine = getActiveCallEngine();
    if (!engine) return;
    if (callId !== undefined && engine.getState().callId !== callId) return;
    engine.stop();
    clearActiveCallEngine(engine);
  }, []);

  const dropPendingMedia = useCallback((callId?: string) => {
    const pending = pendingMediaRef.current;
    if (!pending) return;
    if (callId !== undefined && pending.callId !== callId) return;
    pendingMediaRef.current = null;
    stopStream(pending.result.stream);
  }, []);

  /**
   * Pede os parâmetros P2P ao servidor e abre o motor da chamada.
   *
   * Devolve `"left"` quando o join chegou mas a sala não abriu: a pessoa saiu ou outra entrada
   * mais nova assumiu. `"failed"` quando o join nem veio.
   */
  const enterRoom = useCallback(
    async (
      target: CallView,
      options?: { join?: CallJoin; media?: CallMediaResult },
    ): Promise<"live" | "left" | "failed"> => {
      const currentEngine = getActiveCallEngine();
      const currentSession = getCallSession();
      if (
        currentSession.phase === "live" &&
        currentSession.call?.id === target.id &&
        currentEngine?.getState().callId === target.id
      ) {
        return "live";
      }

      const attempt = callSessionStore.joining(target);
      const pending = pendingMediaRef.current;
      if (pending && pending.callId !== target.id) dropPendingMedia(pending.callId);
      let media = options?.media;
      if (!media) {
        if (pending && pending.callId === target.id) {
          pendingMediaRef.current = null;
          media = pending.result;
        } else {
          media = await acquireCallMedia(target.kind);
        }
      }
      const notice = mediaNoticeFor(media.outcome);

      try {
        const join = options?.join ?? (await callsApi.join(target.id));
        if (!callSessionStore.live(join, attempt)) {
          stopStream(media.stream);
          if (getCallSession().call?.id !== target.id) await leaveAnsweredRoom(target);
          return "left";
        }

        stopActiveEngine();
        const localUserId = getCurrentUserId() ?? join.hostUserId ?? target.initiatorId;
        const engine = new CallEngine({
          callId: join.callId,
          localUserId,
          kind: join.kind,
          join,
          initialMedia: media.stream,
          mediaNotice: notice,
          api: engineApi,
        });
        try {
          engine.start();
          setActiveCallEngine(engine);
        } catch (error) {
          engine.stop();
          throw error;
        }
        return "live";
      } catch (error) {
        stopStream(media.stream);
        if (error instanceof ApiError && error.code?.startsWith("CALL_")) {
          // A chamada terminou entre o clique e a entrada: mostra o motivo, não um erro seco.
          try {
            const latest = await callsApi.get(target.id);
            callSessionStore.ended(latest);
            return "failed";
          } catch {
            // segue para o erro explícito abaixo
          }
        }
        failWith(error);
        return "failed";
      }
    },
    [dropPendingMedia, stopActiveEngine],
  );

  /** Aplica o que o servidor respondeu: termina com motivo, segue tocando ou entra na sala. */
  const applyServerState = useCallback(
    (next: CallView) => {
      const phase = phaseRef.current;
      // Resposta de outra chamada que não a da tela (a da fila, a que acabou de sair dela numa
      // troca): mexe só na fila. Aplicada na de cima, ela trocava a chamada da tela pela antiga
      // por um instante, ou abria a sala dela por cima da que a pessoa acabou de escolher.
      // Lê o store, não o render: a troca muda a chamada da tela antes do próximo render.
      const screen = getCallSession();
      const busy = !isSlotFree(screen.phase) && screen.phase !== "error";
      if (screen.call !== null && screen.call.id !== next.id && busy) {
        applyToOtherCall(next);
        refreshRelated();
        return;
      }
      if (isTerminalState(next.state)) {
        if (phase !== "ended") callSessionStore.ended(next);
        refreshRelated();
        return;
      }
      if (next.state === "RINGING" || next.state === "CONNECTING") {
        if (isGroupCall(next)) {
          // A sala do grupo não toca nem abre a tela: ela fica ao vivo na barra do grupo.
          if (getCallSession().call?.id === next.id) callSessionStore.update(next);
        } else if (phase === "idle" || phase === "ended" || phase === "error") {
          callSessionStore.ring(next, next.isInitiator ? "calling" : "incoming");
        } else {
          callSessionStore.update(next);
        }
        refreshRelated();
        return;
      }
      // ACTIVE: se ainda não estamos dentro, entra (voltar de outra tela, aceite em outra aba).
      // A decisão lê o store, não o `phase` deste render: uma resposta que chegue enquanto a
      // entrada está a caminho abria uma segunda entrada.
      //
      // `error` fica de fora: uma entrada que falhou espera a pessoa clicar de novo. Reentrar
      // sozinho a cada conferência transformava uma recusa em tentativa atrás de tentativa.
      //
      // O grupo não puxa ninguém e a chamada que a pessoa largou também não: a decisão está em
      // `shouldAutoEnter`, com o porquê de cada condição.
      if (shouldAutoEnter(next, getCallSession().phase, wasCallLeft(next.id))) {
        void enterRoom(next);
      }
      callSessionStore.update(next);
      refreshRelated();
    },
    [enterRoom, refreshRelated],
  );

  // O stream avisa na hora; a consulta busca o estado real (o evento só traz ids). O sinal P2P
  // só acorda a caixa de entrada da chamada: o conteúdo continua sendo buscado pelo motor.
  useEffect(() => {
    if (!active) return;
    const unsubscribeCalls = subscribeToCallEvents((event) => {
      void callsApi
        .get(event.callId)
        .then(applyServerState)
        .catch(() => {
          // Chamada que não é nossa (ou já sumiu): ignora, a tela não muda.
        });
      const engine = getActiveCallEngine();
      if (engine && engine.getState().callId === event.callId) engine.refreshRoster();
    });
    const unsubscribeSignals = subscribeToCallSignalEvents((event) => {
      const engine = getActiveCallEngine();
      if (engine && engine.getState().callId === event.callId) engine.wakeSignals();
    });
    return () => {
      unsubscribeCalls();
      unsubscribeSignals();
    };
  }, [active, applyServerState]);

  // Chamada em aberto: confere o estado no servidor de tempos em tempos (o stream avisa antes).
  // A conferência depende só do id: uma resposta que atualiza a chamada mudava a identidade de
  // `session.call`, o efeito remontava e a conferência saía de novo — durante a espera de uma
  // reconexão, isso virava uma consulta atrás da outra.
  const openCallId =
    active && session.call && !isTerminalState(session.call.state) ? session.call.id : null;
  useEffect(() => {
    if (!openCallId) return;
    const tick = () => {
      void callsApi
        .get(openCallId)
        .then(applyServerState)
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.status === 404) callSessionStore.idle();
          // Outra falha (rede) não derruba a tela: o próximo ciclo tenta de novo.
        });
    };
    tick();
    const interval = setInterval(tick, POLL_MS);
    return () => clearInterval(interval);
  }, [openCallId, applyServerState]);

  // Ao (re)abrir o app, volta para a chamada que ficou aberta.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    void callsApi
      .open()
      .then((open) => {
        if (cancelled || open.length === 0 || phaseRef.current !== "idle") return;
        const activeCall =
          open.find(
            (candidate) => candidate.state === "RINGING" || candidate.state === "CONNECTING",
          ) ?? open[0];
        if (activeCall.state === "ACTIVE") {
          // Voltar de outra tela para o 1:1 em que a pessoa estava. O "Tamo junto" fica de fora:
          // abrir o app não é escolher entrar no grupo, e a barra do grupo tem o "Entrar".
          if (shouldAutoEnter(activeCall, phaseRef.current, wasCallLeft(activeCall.id))) {
            void enterRoom(activeCall);
          }
        } else if (activeCall.state === "RINGING" && !isGroupCall(activeCall)) {
          callSessionStore.ring(activeCall, activeCall.isInitiator ? "calling" : "incoming");
        }
      })
      .catch(() => {
        // Sem chamadas abertas: nada a retomar.
      });
    return () => {
      cancelled = true;
    };
    // Só na montagem: depois quem manda é o stream e a conferência periódica. `enterRoom` é
    // estável, então pô-lo na lista não refaz o pedido a cada render.
  }, [active, enterRoom]);

  // O motor segue enquanto a chamada está ao vivo; qualquer saída (encerrou, erro, troca de
  // chamada, desligar) para as conexões, a mídia e os timers dele na hora.
  useEffect(() => {
    if (!active) {
      stopActiveEngine();
      dropPendingMedia();
      return;
    }
    const engine = getActiveCallEngine();
    if (
      engine &&
      (session.phase !== "live" || !session.call || session.call.id !== engine.getState().callId)
    ) {
      stopActiveEngine(engine.getState().callId);
    }
    const pending = pendingMediaRef.current;
    if (
      pending &&
      (session.phase === "idle" ||
        session.phase === "ended" ||
        session.phase === "error" ||
        (session.call !== null && session.call.id !== pending.callId))
    ) {
      dropPendingMedia(pending.callId);
    }
  }, [active, session.phase, session.call, stopActiveEngine, dropPendingMedia]);

  useEffect(
    () => () => {
      stopActiveEngine();
      dropPendingMedia();
    },
    [stopActiveEngine, dropPendingMedia],
  );

  // Toque da chamada recebida: só 1:1 (grupo nunca toca). A fila conta: uma 1:1 esperando atrás
  // de uma chamada em grupo também precisa tocar, senão ela chega em silêncio e a pessoa só
  // descobre quando a de cima termina. A dependência é o ID: atualizar o mesmo objeto da chamada
  // (SSE, conferência) não pode parar e recomeçar o toque no meio.
  // Dentro da sala (ou entrando nela) não toca: o toque cobriria a conversa. A da fila segue
  // visível na tela.
  const inRoom = session.phase === "live" || session.phase === "joining";
  const ringingCall =
    !inRoom && session.phase === "incoming" && call?.modality === "DIRECT"
      ? call
      : !inRoom
        ? session.waiting.find((held) => held.modality === "DIRECT")
        : undefined;
  const ringing = active && ringingCall !== undefined;
  const ringingCallId = ringingCall?.id ?? null;
  useEffect(() => {
    if (!ringing || ringingCallId === null) return;
    return startRingtone({ enabled: true, callId: ringingCallId });
  }, [ringing, ringingCallId]);

  // Chamada encerrada some sozinha depois de mostrar o motivo. A próxima da fila assume antes
  // disso: a tela do "encerrada" é da chamada anterior e não pode atrasar quem está tocando.
  useEffect(() => {
    if (!active || session.phase !== "ended") return;
    const timer = setTimeout(() => callSessionStore.idle(), ENDED_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [active, session.phase]);

  // Fila: chamada que chegou com outra na tela entra quando a de cima termina. O estado real vem
  // do servidor — a fila guarda só quem tocou.
  const heldId = session.waiting[0]?.id ?? null;
  useEffect(() => {
    if (!active || heldId === null) return;
    if (!isSlotFree(session.phase)) return;
    const next = callSessionStore.promoteWaiting();
    if (!next) return;
    void callsApi
      .get(next.id)
      .then(applyServerState)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) {
          callSessionStore.removeWaiting(next.id);
          return;
        }
        // Rede fora: a próxima conferência da chamada promovida tenta de novo.
      });
  }, [active, heldId, session.phase, applyServerState]);

  // Aba fechada/atualizada dentro da chamada: para o motor e avisa o servidor para não ficar
  // pendurada.
  useEffect(() => {
    if (!openCallId) return;
    const onPageHide = () => {
      stopActiveEngine(openCallId);
      dropPendingMedia(openCallId);
      // sendBeacon leva a cookie de sessão da mesma origem (não dá para pôr header).
      navigator.sendBeacon?.(apiUrl(`/calls/${openCallId}/leave`));
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [openCallId, stopActiveEngine, dropPendingMedia]);

  // Sinal de vida da sala: presença sem ping recente deixa de contar como gente no servidor,
  // e a sala sem ninguém vivo fecha sozinha. Falha de ping é silenciosa — o próximo intervalo
  // tenta de novo, e a tela não ensaia erro de rede para quem está na chamada.
  useEffect(() => {
    if (!openCallId) return;
    return startPresencePing(openCallId, (id) => callsApi.presence(id));
  }, [openCallId]);

  /**
   * Saída explícita da sala: para o motor P2P na hora, fecha a tela e avisa o servidor.
   */
  const leaveFromRoom = useCallback(
    async (callId: string) => {
      // Só a chamada em que a pessoa está: um aviso atrasado da sala anterior não pode fechar a
      // chamada que ela abriu depois.
      if (callInRoom()?.id !== callId) return;
      stopActiveEngine(callId);
      dropPendingMedia(callId);
      callSessionStore.markLeft(callId);
      try {
        // `leave` e não `end`: no grupo a sala segue com os outros; no 1:1 o servidor encerra.
        await callsApi.leave(callId);
      } catch {
        // Chamada já encerrada do outro lado (ou rede fora): a tela fecha do mesmo jeito.
      } finally {
        refreshRelated();
      }
    },
    [dropPendingMedia, refreshRelated, stopActiveEngine],
  );

  const start = useCallback(
    async (kind: CallKind, run: () => Promise<CallView>) => {
      let media: CallMediaResult | null = null;
      try {
        // O pedido de mídia nasce no clique da pessoa; no 1:1 ele fica guardado até o outro lado
        // atender, para a permissão não ser pedida depois, fora do gesto.
        media = await acquireCallMedia(kind);
        const started = await run();
        // Começar a chamada é escolher estar nela: a marca de saída anterior não pode barrar a
        // entrada.
        forgetLeftCall(started.id);
        if (started.state === "ACTIVE" || started.state === "CONNECTING") {
          // "Tamo junto" nasce ao vivo: quem abre já entra.
          await enterRoom(started, { media });
        } else {
          if (pendingMediaRef.current) dropPendingMedia();
          pendingMediaRef.current = { callId: started.id, result: media };
          callSessionStore.ring(started, started.isInitiator ? "calling" : "incoming");
        }
        refreshRelated();
      } catch (error) {
        if (media?.stream) stopStream(media.stream);
        failWith(error);
      }
    },
    [dropPendingMedia, enterRoom, refreshRelated],
  );

  /**
   * Atende. Sem id, é a chamada da tela; com id, é a que está na fila: ela assume a tela. Se a
   * pessoa estava numa sala, o servidor e o motor são avisados de que ela saiu antes de a outra
   * ser atendida.
   */
  const answer = useCallback(
    async (callId?: string) => {
      let current: CallView | null;
      if (callId) {
        const swap = callSessionStore.swapWaiting(callId);
        current = swap?.next ?? null;
        if (swap?.left) {
          stopActiveEngine(swap.left.id);
          dropPendingMedia(swap.left.id);
          await hangUpOnServer(swap.left);
        }
      } else {
        current = getCallSession().call;
      }
      if (!current) return;
      let mediaPromise: Promise<CallMediaResult> | null = null;
      let media: CallMediaResult | null = null;
      try {
        mediaPromise = acquireCallMedia(current.kind);
        const answered = await callsApi.answer(current.id);
        media = await mediaPromise;
        // `answer` já registrou a presença no servidor: se a sala não abrir, a saída é avisada
        // aqui. Sem isso a pessoa fica contada na chamada até a tolerância de abandono vencer.
        const outcome = await enterRoom(answered, { media });
        if (outcome === "failed") await leaveAnsweredRoom(answered);
        refreshRelated();
      } catch (error) {
        if (mediaPromise) media = await mediaPromise.catch(() => null);
        if (media?.stream) stopStream(media.stream);
        // O atendimento em si falhou: a presença não foi registrada, então não há o que largar.
        failWith(error);
      }
    },
    [dropPendingMedia, enterRoom, refreshRelated, stopActiveEngine],
  );

  const decline = useCallback(
    async (callId?: string) => {
      const current = callId
        ? getCallSession().waiting.find((held) => held.id === callId)
        : getCallSession().call;
      if (callId) {
        callSessionStore.removeWaiting(callId);
      } else if (current) {
        stopActiveEngine(current.id);
        dropPendingMedia(current.id);
        callSessionStore.markLeft(current.id);
      } else {
        callSessionStore.idle();
      }
      if (!current) return;
      try {
        await callsApi.decline(current.id);
      } catch {
        // Já terminou do outro lado: a tela fecha do mesmo jeito.
      } finally {
        refreshRelated();
      }
    },
    [dropPendingMedia, refreshRelated, stopActiveEngine],
  );

  const open = useCallback(
    async (callId: string) => {
      // "Entrar" é a escolha explícita de voltar para a sala: é o único caminho que apaga a marca
      // de saída do grupo.
      forgetLeftCall(callId);
      try {
        const target = await callsApi.get(callId);
        if (isTerminalState(target.state)) {
          callSessionStore.ended(target);
          return;
        }
        if (target.state === "RINGING") {
          callSessionStore.ring(target, target.isInitiator ? "calling" : "incoming");
          return;
        }
        await enterRoom(target);
      } catch (error) {
        failWith(error);
      }
    },
    [enterRoom],
  );

  const openMentoringSession = useCallback(
    async (mentorId: string, sessionId: string) => {
      let media: CallMediaResult | null = null;
      try {
        // A sessão de mentoria é uma chamada de vídeo nativa; o servidor autoriza e devolve o join
        // P2P já com a sala criada/reaproveitada.
        media = await acquireCallMedia("VIDEO");
        const access = await mentorsApi.joinSession(mentorId, sessionId);
        if (!access.call) {
          stopStream(media.stream);
          if (access.roomMode === "CUSTOM" && access.roomUrl) {
            window.open(access.roomUrl, "_blank", "noopener,noreferrer");
            return;
          }
          failWith(new Error(texts.calls.loadError));
          return;
        }
        const target = access.call.call;
        forgetLeftCall(target.id);
        const outcome = await enterRoom(target, { join: access.call, media });
        if (outcome === "failed") await leaveAnsweredRoom(target);
        refreshRelated();
      } catch (error) {
        if (media?.stream) stopStream(media.stream);
        failWith(error);
      }
    },
    [enterRoom, refreshRelated],
  );

  const close = useCallback(() => {
    stopActiveEngine();
    dropPendingMedia();
    callSessionStore.idle();
  }, [dropPendingMedia, stopActiveEngine]);

  const value = useMemo<CallsContextValue>(
    () => ({
      startDirect: (conversationId, kind) =>
        start(kind, () => callsApi.startDirect(conversationId, kind)),
      startGroup: (groupId, kind, topicId) =>
        start(kind, () =>
          topicId
            ? callsApi.startTopicCall(groupId, topicId, kind)
            : callsApi.startGroup(groupId, kind),
        ),
      startEvent: (eventId, kind) => start(kind, () => callsApi.startEvent(eventId, kind)),
      answer,
      decline,
      open,
      openMentoringSession,
      leaveFromRoom,
      close,
      call,
    }),
    [start, answer, decline, open, openMentoringSession, leaveFromRoom, close, call],
  );

  return (
    <CallsContext.Provider value={active ? value : noSession}>
      {children}
      {active && session.phase !== "idle" ? (
        <Suspense fallback={null}>
          <CallPanel />
        </Suspense>
      ) : null}
    </CallsContext.Provider>
  );
}

/** Nome do estado para a tela ("Chamando…", "Em andamento"). */
export function stateLabel(state: CallState): string {
  switch (state) {
    case "INITIATING":
    case "RINGING":
      return texts.calls.ringing;
    case "CONNECTING":
      return texts.calls.connecting;
    case "ACTIVE":
      return texts.calls.active;
    case "DECLINED":
      return texts.calls.declined;
    case "MISSED":
      return texts.calls.missed;
    case "CANCELLED":
      return texts.calls.cancelled;
    case "ENDED":
      return texts.calls.ended;
    case "FAILED":
      return texts.calls.failed;
  }
}
