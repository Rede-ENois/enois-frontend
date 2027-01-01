import type { CallJoin } from "@/types/application/call/call-join";
import type { CallKind } from "@/types/application/call/call-kind";
import type { CallPostedSignal } from "@/types/application/call/call-posted-signal";
import type { CallReportInput } from "@/types/application/call/call-report-input";
import type { CallReportParticipant } from "@/types/application/call/call-report-participant";
import type { CallRoster } from "@/types/application/call/call-roster";
import type { CallSignalInput } from "@/types/application/call/call-signal-input";
import type { CallSignalView } from "@/types/application/call/call-signal-view";
import type { CallView } from "@/types/application/call/call-view";

import { api } from "../api-client";

/**
 * Chamadas nativas P2P: o backend é só o plano de controle (estado, presença, host lógico,
 * sinalização efêmera e credenciais ICE). Áudio e vídeo vão direto entre os navegadores.
 */
export const callsApi = {
  /** Começa (ou devolve) a chamada 1:1 da conversa. */
  startDirect: (conversationId: string, kind: CallKind) =>
    api.post<CallView>(`/conversations/${conversationId}/calls`, { kind }),

  /** Começa (ou devolve) o "Tamo junto" da sala geral do grupo. */
  startGroup: (groupId: string, kind: CallKind) =>
    api.post<CallView>(`/groups/${groupId}/calls`, { kind }),

  /** Começa (ou devolve) o "Tamo junto" do tópico: sala própria, independente da geral. */
  startTopicCall: (groupId: string, topicId: string, kind: CallKind) =>
    api.post<CallView>(`/groups/${groupId}/topics/${topicId}/calls`, { kind }),

  /** Começa (ou devolve) o "Tamo junto" do encontro: sala aberta, quem quiser entra. */
  startEvent: (eventId: string, kind: CallKind) =>
    api.post<CallView>(`/events/${eventId}/calls`, { kind }),

  /** Sala "Tamo junto" aberta do encontro, se houver (`null` quando não há). */
  openOfEvent: (eventId: string) => api.get<CallView | null>(`/events/${eventId}/calls/open`),

  /** Chamada aberta do vínculo, se houver (`null` quando não há). */
  openOfConversation: (conversationId: string) =>
    api.get<CallView | null>(`/conversations/${conversationId}/calls/open`),

  openOfGroup: (groupId: string) => api.get<CallView | null>(`/groups/${groupId}/calls/open`),

  openOfTopic: (groupId: string, topicId: string) =>
    api.get<CallView | null>(`/groups/${groupId}/topics/${topicId}/calls/open`),

  /** Tudo que está aberto para a pessoa: é o que permite voltar de outra tela para a chamada. */
  open: () => api.get<CallView[]>("/calls/open"),

  get: (callId: string) => api.get<CallView>(`/calls/${callId}`),

  answer: (callId: string) => api.post<CallView>(`/calls/${callId}/answer`),
  decline: (callId: string) => api.post<CallView>(`/calls/${callId}/decline`),
  cancel: (callId: string) => api.post<CallView>(`/calls/${callId}/cancel`),
  /** Registra presença e devolve os parâmetros P2P (ICE, roster, host, intervalo de sinais). */
  join: (callId: string) => api.post<CallJoin>(`/calls/${callId}/join`),
  /** Sinal de vida de quem está na sala: mantém a presença contada e a sala ao vivo. */
  presence: (callId: string) => api.post<CallView>(`/calls/${callId}/presence`),
  leave: (callId: string) => api.post<CallView>(`/calls/${callId}/leave`),
  end: (callId: string) => api.post<CallView>(`/calls/${callId}/end`),
  /** A tela perdeu a mídia: fecha explicitamente em vez de ficar pendurada. */
  fail: (callId: string) => api.post<CallView>(`/calls/${callId}/fail`),

  /** Roster e host lógico atuais (recalculados pelo servidor a cada leitura). */
  roster: (callId: string) => api.get<CallRoster>(`/calls/${callId}/roster`),

  /** Caixa de entrada de sinais P2P destinados a quem pede; `after` é o cursor numérico. */
  signals: (callId: string, after: number) =>
    api.get<CallSignalView[]>(`/calls/${callId}/signals?after=${after}`),

  /** Envia oferta/resposta/candidato ICE a outra pessoa presente na sala. */
  sendSignal: (callId: string, input: CallSignalInput) =>
    api.post<CallPostedSignal>(`/calls/${callId}/signals`, input),

  /**
   * Quem esteve na sala e pode ser apontado. A lista vem do servidor: quem não entrou não aparece,
   * e quem denuncia não aparece para si mesmo.
   */
  reportable: (callId: string) => api.get<CallReportParticipant[]>(`/calls/${callId}/reportable`),

  /** Denúncia da chamada com o relato e a captura do momento (quando houve). */
  report: (callId: string, data: CallReportInput) =>
    api.post<{ id: string; status: string }>(`/calls/${callId}/reports`, data),
};
