import { useEffect, useState } from "react";

import { texts } from "@/texts";
import type { CallJoin } from "@/types/application/call/call-join";
import type { CallView } from "@/types/application/call/call-view";
import {
  CallIncomingDialog,
  CallMinimizedBar,
  type CallParticipantData,
  CallRoom,
} from "@rede-enois/design-system/domain";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@rede-enois/design-system/ui";

import { getActiveCallEngine, useCallEngineState } from "@/lib/calls/call-engine-store";
import { callSessionStore, useCallSession } from "@/lib/calls/call-session";
import { useHangUp } from "@/lib/calls/use-hang-up";
import { getCurrentUserId } from "@/lib/current-user";

import { CallReportDialog } from "./call-report-dialog";
import { stateLabel, useCalls } from "./calls-provider";

function formatElapsed(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${minutes}:${ss}`;
}

/** Roster do join cobre o instante em que o motor ainda está abrindo as conexões. */
function fallbackParticipants(join: CallJoin | null, call: CallView): CallParticipantData[] {
  const localUserId = getCurrentUserId();
  const hostUserId = join?.hostUserId ?? call.hostUserId;
  return (join?.roster ?? []).map((entry) => ({
    userId: entry.userId,
    displayName: entry.displayName,
    isLocal: entry.userId === localUserId,
    isHost: entry.userId === hostUserId,
    isInitiator: entry.initiator,
    audioMuted: false,
    videoOff: call.kind !== "VIDEO",
    connection: "connecting",
  }));
}

/**
 * Painel da chamada: overlay interno (nunca outra aba) com a interface nativa do design system.
 *
 * A mídia e a sinalização P2P vivem no motor desta aba; o painel só desenha o estado observado.
 * Recebida ocupa a tela inteira, a sala aberta pode minimizar para a barra sem parar a chamada, e
 * os avisos (chamando/entrando, erro, encerrada) usam o diálogo do DS em vez de uma moldura própria.
 */
export function CallPanel() {
  const session = useCallSession();
  const calls = useCalls();
  const hangUp = useHangUp();
  const engineState = useCallEngineState();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [elapsedLabel, setElapsedLabel] = useState<string | null>(null);
  const call = session.call;
  const live = session.phase === "live";

  useEffect(() => {
    if (!live || !call) {
      setElapsedLabel(null);
      return;
    }
    const startIso = call.answeredAt ?? call.createdAt;
    const started = Date.parse(startIso);
    if (Number.isNaN(started)) {
      setElapsedLabel(null);
      return;
    }
    const update = () => {
      setElapsedLabel(formatElapsed(Math.max(0, Math.floor((Date.now() - started) / 1000))));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [live, call]);

  if (session.phase === "error") {
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) calls.close();
        }}
      >
        <DialogContent hideClose>
          <DialogHeader>
            <DialogTitle>{texts.calls.loadError}</DialogTitle>

            <DialogDescription>{session.error ?? texts.calls.loadError}</DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => calls.close()}>
              {texts.calls.dismissNotice}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (session.phase === "ended") {
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) calls.close();
        }}
      >
        <DialogContent hideClose>
          <DialogHeader>
            <DialogTitle>{call ? stateLabel(call.state) : texts.calls.ended}</DialogTitle>

            <DialogDescription>{call?.displayName ?? texts.calls.ended}</DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => calls.close()}>
              {texts.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (!call) return null;

  if (session.phase === "incoming") {
    const accept = async () => {
      if (answering) return;
      setAnswering(true);
      try {
        await calls.answer();
      } finally {
        setAnswering(false);
      }
    };
    return (
      <CallIncomingDialog
        open
        callerName={call.displayName}
        kind={call.kind === "VIDEO" ? "video" : "audio"}
        pending={answering}
        error={session.error}
        heldName={session.waiting[0]?.displayName ?? null}
        onAccept={() => void accept()}
        onDecline={() => void calls.decline()}
      />
    );
  }

  if (session.phase === "calling" || session.phase === "joining") {
    const held = session.waiting[0] ?? null;
    return (
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent hideClose>
          <DialogHeader>
            <DialogTitle>
              {call.kind === "VIDEO" ? texts.calls.videoTitle : texts.calls.audioTitle}
            </DialogTitle>

            <DialogDescription>
              {call.modality === "GROUP"
                ? `${texts.calls.tamoJunto} · ${call.displayName}`
                : call.displayName}
            </DialogDescription>
          </DialogHeader>

          <DialogDescription>
            {session.phase === "joining" ? texts.calls.connecting : stateLabel(call.state)}
          </DialogDescription>
          {held ? (
            <DialogDescription>{texts.calls.nextInQueue(held.displayName)}</DialogDescription>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => void hangUp()}>
              {call.isInitiator ? texts.calls.cancel : texts.calls.end}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  const isGroup = call.modality === "GROUP";
  const title = isGroup ? `${texts.calls.tamoJunto} · ${call.displayName}` : call.displayName;
  const participants = engineState?.participants ?? fallbackParticipants(session.join, call);
  const participantCount = participants.length || call.participantCount;

  if (live && session.minimized) {
    return (
      <CallMinimizedBar
        title={title}
        statusLabel={stateLabel(call.state)}
        elapsedLabel={elapsedLabel ?? undefined}
        participantCount={participantCount}
        audioMuted={engineState?.audioMuted ?? false}
        videoOff={engineState?.videoOff ?? call.kind !== "VIDEO"}
        onExpand={() => callSessionStore.expand()}
        onHangUp={() => void hangUp()}
      />
    );
  }

  if (!live) return null;

  const openReport = (userId?: string) => {
    setReportTarget(userId ?? null);
    setReportOpen(true);
  };

  return (
    <>
      <CallRoom
        open
        title={title}
        statusLabel={stateLabel(call.state)}
        participants={participants}
        hostUserId={engineState?.hostUserId ?? call.hostUserId}
        topology={engineState?.topology}
        elapsedLabel={elapsedLabel ?? undefined}
        controls={{
          audioMuted: engineState?.audioMuted ?? false,
          videoOff: engineState?.videoOff ?? call.kind !== "VIDEO",
          screenSharing: engineState?.screenSharing ?? false,
          canShareScreen: engineState?.canShareScreen ?? false,
          showReport: true,
          onToggleAudio: () => void getActiveCallEngine()?.toggleAudio(),
          onToggleVideo: () => void getActiveCallEngine()?.toggleVideo(),
          onToggleScreenShare: () => void getActiveCallEngine()?.toggleScreenShare(),
          onOpenSettings: () => setSettingsOpen(true),
          onReport: () => openReport(),
          onHangUp: () => void hangUp(),
          hangUpLabel: isGroup ? texts.calls.end : texts.calls.hangUp,
          hangUpDestructive: true,
        }}
        onToggleMinimize={() => callSessionStore.minimize()}
        error={engineState?.mediaNotice ?? null}
        onDismissError={() => getActiveCallEngine()?.clearMediaNotice()}
        onReportParticipant={(userId) => openReport(userId)}
        deviceSettings={{
          open: settingsOpen,
          onOpenChange: setSettingsOpen,
          microphones: engineState?.microphones ?? [],
          cameras: engineState?.cameras ?? [],
          speakers: engineState?.speakers ?? [],
          selectedMicrophoneId: engineState?.selectedMicrophoneId ?? undefined,
          selectedCameraId: engineState?.selectedCameraId ?? undefined,
          selectedSpeakerId: engineState?.selectedSpeakerId ?? undefined,
          onSelectMicrophone: (deviceId) => void getActiveCallEngine()?.selectMicrophone(deviceId),
          onSelectCamera: (deviceId) => void getActiveCallEngine()?.selectCamera(deviceId),
          onSelectSpeaker: (deviceId) => void getActiveCallEngine()?.selectSpeaker(deviceId),
          speakerSelectionSupported: engineState?.speakersSupported ?? false,
        }}
      />
      <CallReportDialog
        callId={call.id}
        participants={participants}
        open={reportOpen}
        onOpenChange={(open) => {
          setReportOpen(open);
          if (!open) setReportTarget(null);
        }}
        defaultReportedUserId={reportTarget}
      />
    </>
  );
}
