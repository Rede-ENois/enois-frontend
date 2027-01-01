import type {
  CallDeviceOption,
  CallParticipantData,
  CallTopology,
} from "@rede-enois/design-system/domain";

import type { CallRosterEntry } from "./call-roster-entry";

/** Foto do motor P2P que o painel desenha; muda a cada evento de roster, mídia ou conexão. */
export type CallEngineState = {
  callId: string;
  topology: CallTopology;
  hostUserId: string | null;
  roster: CallRosterEntry[];
  participants: CallParticipantData[];
  audioMuted: boolean;
  videoOff: boolean;
  screenSharing: boolean;
  canShareScreen: boolean;
  speakersSupported: boolean;
  microphones: CallDeviceOption[];
  cameras: CallDeviceOption[];
  speakers: CallDeviceOption[];
  selectedMicrophoneId: string | null;
  selectedCameraId: string | null;
  selectedSpeakerId: string | null;
  mediaNotice: string | null;
};
