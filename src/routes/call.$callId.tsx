import { useEffect } from "react";

import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import { PhoneOff, TriangleAlert } from "lucide-react";

import { useCallSession } from "@/lib/calls/call-session";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { useCalls } from "@/components/calls/calls-provider";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";

/**
 * Link de chamada (`/call/{id}` — o endereço das notificações de chamada).
 *
 * Abrir esta rota não é uma chamada à parte: ela pede ao provider central que entre na sala e
 * volta de onde a pessoa veio (a conversa ou o grupo). O painel é o mesmo de dentro do app, sem
 * aba nova; por isso esta rota vive um instante só.
 */
export const Route = createFileRoute("/call/$callId")({
  beforeLoad: requireAuth,
  // Chamada é link pessoal: não é conteúdo para indexar nem para o preview de mensageiro.
  head: () => ({ meta: [{ title: texts.calls.audioTitle }] }),
  component: CallLanding,
});

function CallLanding() {
  const { callId } = Route.useParams();
  const navigate = useNavigate();
  const calls = useCalls();
  const session = useCallSession();

  useEffect(() => {
    void calls.open(callId);
    // Só quando o id muda: as ações do provider não precisam reabrir a chamada.
  }, [callId]);

  // Chamada já na tela (ou terminada com aviso): volta para o ponto de origem.
  useEffect(() => {
    if (session.phase === "idle") return;
    const origin = session.call;
    if (!origin || origin.id !== callId) return;
    if (origin.conversationId) {
      void navigate({ to: "/mensagens", search: { conversation: origin.conversationId } });
    } else if (origin.groupId) {
      void navigate({ to: "/mensagens" });
    }
  }, [session.phase, session.call, callId, navigate]);

  if (session.phase === "error") {
    const notConfigured = session.notConfigured;
    const description = notConfigured
      ? texts.calls.notConfigured
      : session.error && session.error !== texts.calls.loadError
        ? session.error
        : undefined;
    return (
      <AppContainer>
        <RouteFallbackView
          icon={notConfigured ? PhoneOff : TriangleAlert}
          title={notConfigured ? texts.calls.notConfiguredTitle : texts.calls.loadError}
          description={description}
          backHref="/mensagens"
          backLabel={texts.calls.backToMessages}
          retryLabel={notConfigured ? undefined : texts.root.error.retry}
          onRetry={notConfigured ? undefined : () => void calls.open(callId)}
        />
      </AppContainer>
    );
  }

  return (
    <AppContainer>
      <p className="py-16 text-center text-sm text-text-muted">{texts.calls.ringing}</p>
    </AppContainer>
  );
}
