import { useState } from "react";

import { texts } from "@/texts";
import type { MentorRoomMode } from "@/types/application/mentor/mentor-room-mode";
import { Button, MetaLine } from "@rede-enois/design-system/ui";
import { ExternalLink, Video } from "lucide-react";

import { useCalls } from "@/components/calls/calls-provider";

/**
 * A sala da sessão é congelada no agendamento: uma chamada P2P nativa do Énóis (por sessão ou
 * fixa do mentor) ou a sala própria do mentor (Meet, Zoom), um link externo.
 *
 * A sala nativa não usa iframe: quem pede a entrada é o provider central, que recebe do servidor
 * o join P2P e abre o painel de chamada do próprio app. Sala própria é um link externo: o mentor
 * é dono dela e o app não tem como autorizar a entrada.
 */
export function SessionRoom({
  mentorId,
  sessionId,
  roomUrl,
  roomMode,
}: {
  mentorId: string;
  sessionId: string;
  roomUrl: string | null;
  roomMode: MentorRoomMode | null;
}) {
  const calls = useCalls();
  const [opening, setOpening] = useState(false);

  if (roomMode === "CUSTOM") {
    if (!roomUrl) return <RoomNote mode={roomMode} />;
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => window.open(roomUrl, "_blank", "noopener,noreferrer")}
        >
          <ExternalLink className="mr-1 h-3.5 w-3.5" />
          {texts.mentoring.enterRoom}
        </Button>

        <MetaLine>{roomUrl}</MetaLine>
      </>
    );
  }

  if (roomMode === null) return <RoomNote mode={roomMode} />;

  const openNativeRoom = () => {
    setOpening(true);
    void calls.openMentoringSession(mentorId, sessionId).finally(() => setOpening(false));
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={opening} onClick={openNativeRoom}>
      <Video className="mr-1 h-3.5 w-3.5" />
      {opening ? texts.mentoring.roomOpening : texts.mentoring.enterRoom}
    </Button>
  );
}

/** O texto que explica de onde vem a sala quando ainda não há chamada aberta. */
export function RoomNote({ mode }: { mode: MentorRoomMode | null }) {
  const note =
    mode === "ENOIS_PERMANENT"
      ? texts.mentoring.roomPermanentNote
      : mode === "CUSTOM"
        ? texts.mentoring.roomCustomNote
        : texts.mentoring.roomPerSessionNote;
  return <MetaLine>{note}</MetaLine>;
}
