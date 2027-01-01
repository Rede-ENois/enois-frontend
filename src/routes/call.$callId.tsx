import { useEffect } from "react";

import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { texts } from "@/texts";
import { TriangleAlert } from "lucide-react";

import { useCallSession } from "@/lib/calls/call-session";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { useCalls } from "@/components/calls/calls-provider";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";

/**
 * Link de chamada (`/call/{id}` — o endereço das notificações de chamada).
 *
 * Abrir esta rota não é uma chamada à parte: ela pede ao provider central que entre na sala e
 * volta de onde a pessoa veio (a conversa, o grupo, o evento, a mesa ou a mentoria). O painel é o
 * mesmo de dentro do app, sem aba nova; por isso esta rota vive um instante só.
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
  const { open } = useCalls();
  const session = useCallSession();

  useEffect(() => {
    void open(callId);
    // `open` muda quando o provider sai do estado sem sessão (primeiro render/hidratação);
    // sem ele nas dependências, o link direto numa aba nova ficava em "Chamando…" para sempre.
  }, [callId, open]);

  // Chamada já na tela (ou terminada com aviso): volta para o ponto de origem.
  useEffect(() => {
    if (session.phase === "idle") return;
    const origin = session.call;
    if (!origin || origin.id !== callId) return;
    if (origin.conversationId) {
      void navigate({ to: "/mensagens", search: { conversation: origin.conversationId } });
    } else if (origin.groupId) {
      void navigate({ to: "/mensagens" });
    } else if (origin.eventId) {
      void navigate({ to: "/eventos", search: { evento: origin.eventId } });
    } else if (origin.tableId) {
      // O CallView não traz o slug da campanha; /roleplay mostra as campanhas da pessoa.
      void navigate({ to: "/roleplay" });
    } else {
      // Mentoria (sessão/permanente) e chamadas sem origem conhecida voltam para a mentoria.
      void navigate({ to: "/mentoria" });
    }
  }, [session.phase, session.call, callId, navigate]);

  if (session.phase === "error") {
    const description =
      session.error && session.error !== texts.calls.loadError ? session.error : undefined;
    return (
      <AppContainer>
        <RouteFallbackView
          icon={TriangleAlert}
          title={texts.calls.loadError}
          description={description}
          backHref="/mensagens"
          backLabel={texts.calls.backToMessages}
          retryLabel={texts.root.error.retry}
          onRetry={() => void open(callId)}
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
