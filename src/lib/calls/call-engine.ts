import { texts } from "@/texts";
import type { CallEngineState } from "@/types/application/call/call-engine-state";
import type { CallIcePayload } from "@/types/application/call/call-ice-payload";
import type { CallIceServer } from "@/types/application/call/call-ice-server";
import type { CallRoster } from "@/types/application/call/call-roster";
import type { CallRosterEntry } from "@/types/application/call/call-roster-entry";
import type { CallSignalKind } from "@/types/application/call/call-signal-kind";
import type { CallSignalPayload } from "@/types/application/call/call-signal-payload";
import type { CallSignalView } from "@/types/application/call/call-signal-view";
import type { CallStatePayload } from "@/types/application/call/call-state-payload";
import type { CallDesiredTrack } from "@/types/lib/calls/call-desired-track";
import type { CallEngineOptions } from "@/types/lib/calls/call-engine-options";
import type { CallEnginePeer } from "@/types/lib/calls/call-engine-peer";
import type { CallRemoteMedia } from "@/types/lib/calls/call-remote-media";
import type { CallRemoteState } from "@/types/lib/calls/call-remote-state";
import type { CallParticipantData } from "@rede-enois/design-system/domain";
import type { CallParticipantConnection } from "@rede-enois/design-system/domain";
import type { CallTopology } from "@rede-enois/design-system/domain";

import { planCallTopology, ringNeighbors } from "./call-topology";

const ROSTER_POLL_MS = 5_000;
const MAX_ICE_RESTARTS = 3;
const MAX_PENDING_SIGNALS = 128;

function iceServersFor(servers: CallIceServer[]): RTCIceServer[] {
  return servers.map((server) => ({
    urls: Array.isArray(server.urls) ? server.urls : [server.urls],
    ...(server.username ? { username: server.username } : {}),
    ...(server.credential ? { credential: server.credential } : {}),
  }));
}

function normalizedKind(value: unknown): "audio" | "video" {
  return value === "video" ? "video" : "audio";
}

function parseSignalPayload(raw: string): CallSignalPayload | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<CallSignalPayload>;
  if (candidate.type !== "offer" && candidate.type !== "answer") return null;
  if (typeof candidate.sdp !== "string" || candidate.sdp.length === 0) return null;
  const owners: Record<string, string> = {};
  if (candidate.ownersByMid && typeof candidate.ownersByMid === "object") {
    for (const [mid, owner] of Object.entries(candidate.ownersByMid)) {
      if (typeof owner === "string" && owner.length > 0) owners[mid] = owner;
    }
  }
  return {
    type: candidate.type,
    sdp: candidate.sdp,
    ...(Object.keys(owners).length > 0 ? { ownersByMid: owners } : {}),
  };
}

function parseIcePayload(raw: string): CallIcePayload | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<CallIcePayload>;
  if (typeof candidate.candidate !== "string") return null;
  return {
    candidate: candidate.candidate,
    sdpMid: typeof candidate.sdpMid === "string" ? candidate.sdpMid : null,
    sdpMLineIndex: typeof candidate.sdpMLineIndex === "number" ? candidate.sdpMLineIndex : null,
    usernameFragment:
      typeof candidate.usernameFragment === "string" ? candidate.usernameFragment : null,
  };
}

function parseStatePayload(raw: unknown): CallStatePayload | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<CallStatePayload>;
  if (candidate.type !== "state") return null;
  if (typeof candidate.userId !== "string" || candidate.userId.length === 0) return null;
  if (typeof candidate.audioMuted !== "boolean" || typeof candidate.videoOff !== "boolean") {
    return null;
  }
  if (typeof candidate.seq !== "number" || !Number.isFinite(candidate.seq)) return null;
  return {
    type: "state",
    userId: candidate.userId,
    audioMuted: candidate.audioMuted,
    videoOff: candidate.videoOff,
    seq: candidate.seq,
  };
}

function deviceIdFrom(track: MediaStreamTrack | null): string | null {
  if (!track) return null;
  try {
    const settings = track.getSettings?.();
    return typeof settings?.deviceId === "string" && settings.deviceId ? settings.deviceId : null;
  } catch {
    return null;
  }
}

/**
 * Motor P2P de uma chamada: o navegador fala direto com os outros navegadores.
 *
 * O servidor só entrega o roster (quem está, quem é o host lógico), a caixa de sinais efêmera
 * (oferta, resposta e candidatos ICE) e os servidores ICE. Nenhuma faixa de áudio ou vídeo sai
 * daqui para o backend.
 *
 * Topologia: até 4 pessoas, malha completa; acima disso, um anel determinístico ordenado por id
 * em que cada ponta fala com duas vizinhas e encaminha as faixas no sentido horário. O host é só
 * um rótulo do roster — se a pessoa que era host cair, o roster muda, outra assume e as conexões
 * que continuam válidas ficam de pé, sem derrubar a chamada nem mostrar erro.
 */
export class CallEngine {
  private readonly options: CallEngineOptions;
  private state: CallEngineState;
  private listeners = new Set<() => void>();
  private stopped = false;
  private started = false;

  private peers = new Map<string, CallEnginePeer>();
  private pendingSignals: CallSignalView[] = [];

  private localUserId: string;
  private kind: CallEngineOptions["kind"];
  private localStream: MediaStream | null;
  private localAudioTrack: MediaStreamTrack | null = null;
  private cameraTrack: MediaStreamTrack | null = null;
  private cameraOff = true;
  private screenSharing = false;
  private screenTrack: MediaStreamTrack | null = null;
  private screenStream: MediaStream | null = null;
  private screenEndedListener: (() => void) | null = null;
  private displayStream: MediaStream | null = null;
  private displayTracks: MediaStreamTrack[] = [];

  private trackOwners = new WeakMap<MediaStreamTrack, string>();
  private candidates: CallRemoteMedia[] = [];
  private activeRemote = new Map<string, CallRemoteMedia>();
  private remoteStreams = new Map<string, MediaStream | null>();
  private remoteStreamTracks = new Map<string, MediaStreamTrack[]>();

  private roster: CallRosterEntry[] = [];
  private rosterIds: string[] = [];
  private prevNeighbor: string | null = null;
  private nextNeighbor: string | null = null;
  private lastRosterSignature = "";

  private remoteStates = new Map<string, CallRemoteState>();
  private remoteStateSeen = new Map<string, number>();
  private localStateSeq = 1;

  private signalCursor = 0;
  private signalTimer: ReturnType<typeof setTimeout> | null = null;
  private rosterTimer: ReturnType<typeof setTimeout> | null = null;
  private pollingSignals = false;
  private signalPollAgain = false;
  private refreshingRoster = false;
  private deviceChangeListener: (() => void) | null = null;

  constructor(options: CallEngineOptions) {
    this.options = options;
    this.localUserId = options.localUserId;
    this.kind = options.kind;
    this.localStream = options.initialMedia;
    try {
      this.localAudioTrack = options.initialMedia?.getAudioTracks()[0] ?? null;
      this.cameraTrack = options.initialMedia?.getVideoTracks()[0] ?? null;
    } catch {
      this.localAudioTrack = null;
      this.cameraTrack = null;
    }
    this.cameraOff = !this.cameraTrack;
    if (this.localAudioTrack) this.trackOwners.set(this.localAudioTrack, this.localUserId);
    if (this.cameraTrack) this.trackOwners.set(this.cameraTrack, this.localUserId);
    this.roster = [...options.join.roster];
    this.rosterIds = this.roster.map((entry) => entry.userId);
    const neighbors = ringNeighbors(this.rosterIds, this.localUserId);
    this.prevNeighbor = neighbors.prev;
    this.nextNeighbor = neighbors.next;
    const plan = planCallTopology(this.rosterIds, this.localUserId);
    this.rebuildDisplayStream();

    const canShareScreen =
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getDisplayMedia === "function";
    const speakersSupported =
      typeof HTMLMediaElement !== "undefined" &&
      typeof (HTMLMediaElement.prototype as unknown as { setSinkId?: unknown }).setSinkId ===
        "function";

    this.state = {
      callId: options.callId,
      topology: plan.topology,
      hostUserId:
        options.join.hostUserId ?? this.roster.find((entry) => entry.host)?.userId ?? null,
      roster: this.roster,
      participants: [],
      audioMuted: !this.localAudioTrack,
      videoOff: this.cameraOff,
      screenSharing: false,
      canShareScreen,
      speakersSupported,
      microphones: [],
      cameras: [],
      speakers: [],
      selectedMicrophoneId: deviceIdFrom(this.localAudioTrack),
      selectedCameraId: deviceIdFrom(this.cameraTrack),
      selectedSpeakerId: null,
      mediaNotice: options.mediaNotice,
    };
    this.state = { ...this.state, participants: this.buildParticipants() };
  }

  getState(): CallEngineState {
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start(): void {
    if (this.started || this.stopped) return;
    this.started = true;
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.addEventListener) {
      this.deviceChangeListener = () => {
        void this.refreshDevices();
      };
      navigator.mediaDevices.addEventListener("devicechange", this.deviceChangeListener);
    }
    void this.refreshDevices();
    this.applyRoster({
      callId: this.options.callId,
      hostUserId: this.options.join.hostUserId,
      participants: this.options.join.roster,
    });
    this.scheduleSignalPoll(0);
    this.scheduleRosterPoll();
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.started = false;
    this.clearTimers();
    if (this.deviceChangeListener) {
      try {
        navigator.mediaDevices?.removeEventListener?.("devicechange", this.deviceChangeListener);
      } catch {
        // navegador sem mediaDevices: nada a remover
      }
      this.deviceChangeListener = null;
    }
    for (const peerId of [...this.peers.keys()]) this.closePeer(peerId);
    for (const candidate of this.candidates) {
      try {
        candidate.track.removeEventListener?.("ended", candidate.endedListener);
      } catch {
        // faixa já encerrada
      }
    }
    this.candidates = [];
    this.activeRemote.clear();
    this.remoteStreams.clear();
    this.remoteStreamTracks.clear();
    if (this.screenEndedListener && this.screenTrack) {
      try {
        this.screenTrack.removeEventListener?.("ended", this.screenEndedListener);
      } catch {
        // faixa já encerrada
      }
    }
    this.screenEndedListener = null;
    const tracks = new Set<MediaStreamTrack>();
    for (const track of [this.localAudioTrack, this.cameraTrack, this.screenTrack]) {
      if (track) tracks.add(track);
    }
    this.screenStream?.getTracks().forEach((track) => tracks.add(track));
    this.localStream?.getTracks().forEach((track) => tracks.add(track));
    for (const track of tracks) {
      try {
        track.stop();
      } catch {
        // faixa já parada
      }
    }
    this.localAudioTrack = null;
    this.cameraTrack = null;
    this.screenTrack = null;
    this.screenStream = null;
    this.localStream = null;
    this.displayStream = null;
    this.displayTracks = [];
  }

  wakeSignals(): void {
    if (this.stopped || !this.started) return;
    if (this.pollingSignals) {
      this.signalPollAgain = true;
      return;
    }
    this.clearSignalTimer();
    void this.pollSignals();
  }

  refreshRoster(): void {
    if (this.stopped || !this.started || this.refreshingRoster) return;
    this.refreshingRoster = true;
    void this.options.api
      .roster(this.options.callId)
      .then((roster) => {
        if (this.stopped) return;
        this.applyRoster(roster);
      })
      .catch(() => {
        // Rede fora: o próximo ciclo de roster tenta de novo.
      })
      .finally(() => {
        this.refreshingRoster = false;
      });
  }

  async toggleAudio(): Promise<void> {
    if (this.stopped) return;
    const nextMuted = !this.state.audioMuted;
    if (!nextMuted && !this.localAudioTrack) {
      const track = await this.acquireAudioTrack();
      if (!track) {
        this.emit({ audioMuted: true, mediaNotice: texts.calls.mediaUnavailable });
        return;
      }
      if (this.stopped) {
        try {
          track.stop();
        } catch {
          // faixa já parada
        }
        return;
      }
      this.localAudioTrack = track;
      track.enabled = true;
      this.trackOwners.set(track, this.localUserId);
      this.rebuildDisplayStream();
      this.syncAllPeerTracks();
    }
    if (this.localAudioTrack) this.localAudioTrack.enabled = !nextMuted;
    this.emit({
      audioMuted: nextMuted,
      selectedMicrophoneId: deviceIdFrom(this.localAudioTrack) ?? this.state.selectedMicrophoneId,
      mediaNotice: null,
    });
    this.broadcastLocalState();
  }

  async toggleVideo(): Promise<void> {
    if (this.stopped) return;
    if (this.screenSharing) {
      this.stopScreenShare();
      return;
    }
    const nextOff = !this.cameraOff;
    if (!nextOff) {
      if (!this.cameraTrack) {
        const track = await this.acquireVideoTrack();
        if (!track) {
          this.emit({ mediaNotice: texts.calls.cameraUnavailable });
          return;
        }
        if (this.stopped) {
          try {
            track.stop();
          } catch {
            // faixa já parada
          }
          return;
        }
        this.cameraTrack = track;
        this.trackOwners.set(track, this.localUserId);
        this.rebuildDisplayStream();
        this.syncAllPeerTracks();
      }
      this.cameraTrack.enabled = true;
      this.cameraOff = false;
    } else {
      this.cameraOff = true;
      if (this.cameraTrack) this.cameraTrack.enabled = false;
    }
    this.emit({
      videoOff: this.screenSharing ? false : this.cameraOff,
      selectedCameraId: deviceIdFrom(this.cameraTrack) ?? this.state.selectedCameraId,
      mediaNotice: null,
    });
    this.broadcastLocalState();
  }

  async toggleScreenShare(): Promise<void> {
    if (this.stopped) return;
    if (this.screenSharing) {
      this.stopScreenShare();
      return;
    }
    if (
      typeof navigator === "undefined" ||
      typeof navigator.mediaDevices?.getDisplayMedia !== "function"
    ) {
      this.emit({ mediaNotice: texts.calls.mediaUnsupported });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      if (this.stopped) {
        stream.getTracks().forEach((item) => {
          try {
            item.stop();
          } catch {
            // faixa já parada
          }
        });
        return;
      }
      const track = stream.getVideoTracks()[0];
      if (!track) {
        stream.getTracks().forEach((item) => item.stop());
        this.emit({ mediaNotice: texts.calls.mediaUnavailable });
        return;
      }
      this.screenStream = stream;
      this.screenTrack = track;
      this.trackOwners.set(track, this.localUserId);
      track.enabled = true;
      this.screenEndedListener = () => this.stopScreenShare();
      track.addEventListener?.("ended", this.screenEndedListener);
      this.screenSharing = true;
      this.rebuildDisplayStream();
      this.syncAllPeerTracks();
      this.emit({ screenSharing: true, videoOff: false, mediaNotice: null });
      this.broadcastLocalState();
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "AbortError") return;
      this.emit({ mediaNotice: texts.calls.mediaUnavailable });
    }
  }

  stopScreenShare(): void {
    if (!this.screenSharing && !this.screenTrack && !this.screenStream) return;
    this.screenSharing = false;
    const track = this.screenTrack;
    const stream = this.screenStream;
    this.screenTrack = null;
    this.screenStream = null;
    if (track && this.screenEndedListener) {
      try {
        track.removeEventListener?.("ended", this.screenEndedListener);
      } catch {
        // faixa já encerrada
      }
    }
    this.screenEndedListener = null;
    if (track) {
      try {
        track.stop();
      } catch {
        // faixa já parada
      }
    }
    stream?.getTracks().forEach((item) => {
      if (item !== track) {
        try {
          item.stop();
        } catch {
          // faixa já parada
        }
      }
    });
    this.rebuildDisplayStream();
    this.syncAllPeerTracks();
    if (this.stopped) return;
    this.emit({ screenSharing: false, videoOff: this.cameraOff });
    this.broadcastLocalState();
  }

  async selectMicrophone(deviceId: string): Promise<void> {
    if (this.stopped) return;
    const track = await this.acquireAudioTrack(deviceId);
    if (!track) {
      this.emit({ mediaNotice: texts.calls.mediaUnavailable });
      return;
    }
    if (this.stopped) {
      try {
        track.stop();
      } catch {
        // faixa já parada
      }
      return;
    }
    const old = this.localAudioTrack;
    this.localAudioTrack = track;
    track.enabled = !this.state.audioMuted;
    this.trackOwners.set(track, this.localUserId);
    this.rebuildDisplayStream();
    this.syncAllPeerTracks();
    if (old && old !== track) {
      try {
        old.stop();
      } catch {
        // faixa já parada
      }
    }
    this.emit({
      selectedMicrophoneId: deviceIdFrom(track) ?? deviceId,
      mediaNotice: null,
    });
  }

  async selectCamera(deviceId: string): Promise<void> {
    if (this.stopped) return;
    const track = await this.acquireVideoTrack(deviceId);
    if (!track) {
      this.emit({ mediaNotice: texts.calls.mediaUnavailable });
      return;
    }
    if (this.stopped) {
      try {
        track.stop();
      } catch {
        // faixa já parada
      }
      return;
    }
    const old = this.cameraTrack;
    this.cameraTrack = track;
    track.enabled = !this.cameraOff;
    this.trackOwners.set(track, this.localUserId);
    this.rebuildDisplayStream();
    this.syncAllPeerTracks();
    if (old && old !== track) {
      try {
        old.stop();
      } catch {
        // faixa já parada
      }
    }
    this.emit({
      selectedCameraId: deviceIdFrom(track) ?? deviceId,
      mediaNotice: null,
    });
  }

  selectSpeaker(deviceId: string): void {
    if (this.stopped) return;
    if (typeof document !== "undefined") {
      const elements = document.querySelectorAll("video, audio");
      elements.forEach((element) => {
        const media = element as HTMLMediaElement & {
          setSinkId?: (id: string) => Promise<void>;
        };
        if (typeof media.setSinkId === "function") {
          void media.setSinkId(deviceId).catch(() => undefined);
        }
      });
    }
    this.emit({ selectedSpeakerId: deviceId });
  }

  clearMediaNotice(): void {
    if (this.state.mediaNotice === null) return;
    this.emit({ mediaNotice: null });
  }

  private emit(patch?: Partial<CallEngineState>): void {
    if (this.stopped) return;
    if (patch) this.state = { ...this.state, ...patch };
    this.state = { ...this.state, participants: this.buildParticipants() };
    this.listeners.forEach((listener) => listener());
  }

  private buildParticipants(): CallParticipantData[] {
    const entries = this.roster.some((entry) => entry.userId === this.localUserId)
      ? this.roster
      : [
          {
            userId: this.localUserId,
            displayName: texts.messages.you,
            host: false,
            initiator: false,
            joinedAt: "",
          },
          ...this.roster,
        ];
    return entries.map((entry) => {
      const isLocal = entry.userId === this.localUserId;
      const remoteState = this.remoteStates.get(entry.userId);
      const mediaStream = isLocal ? this.displayStream : this.streamForOwner(entry.userId);
      let connection: CallParticipantConnection | undefined;
      if (!isLocal) {
        const peer = this.peers.get(entry.userId);
        if (peer) connection = peer.connection;
        else
          connection =
            this.activeRemoteForOwner(entry.userId).length > 0 ? "connected" : "connecting";
      }
      return {
        userId: entry.userId,
        displayName: isLocal && entry.displayName === "" ? texts.messages.you : entry.displayName,
        isLocal,
        isHost:
          this.state.hostUserId !== null ? entry.userId === this.state.hostUserId : entry.host,
        isInitiator: entry.initiator,
        audioMuted: isLocal ? this.state.audioMuted : (remoteState?.audioMuted ?? false),
        videoOff: isLocal ? this.state.videoOff : (remoteState?.videoOff ?? false),
        speaking: false,
        ...(connection ? { connection } : {}),
        mediaStream,
      };
    });
  }

  private activeTracksForOwner(ownerUserId: string): MediaStreamTrack[] {
    const tracks: MediaStreamTrack[] = [];
    const audio = this.activeRemote.get(`${ownerUserId}:audio`);
    const video = this.activeRemote.get(`${ownerUserId}:video`);
    if (video) tracks.push(video.track);
    if (audio) tracks.push(audio.track);
    return tracks;
  }

  private activeRemoteForOwner(ownerUserId: string): CallRemoteMedia[] {
    const list: CallRemoteMedia[] = [];
    const audio = this.activeRemote.get(`${ownerUserId}:audio`);
    const video = this.activeRemote.get(`${ownerUserId}:video`);
    if (audio) list.push(audio);
    if (video) list.push(video);
    return list;
  }

  private streamForOwner(ownerUserId: string): MediaStream | null {
    const tracks = this.activeTracksForOwner(ownerUserId);
    const previousTracks = this.remoteStreamTracks.get(ownerUserId);
    const same =
      previousTracks !== undefined &&
      previousTracks.length === tracks.length &&
      previousTracks.every((track, index) => track === tracks[index]);
    if (same) return this.remoteStreams.get(ownerUserId) ?? null;
    this.remoteStreamTracks.set(ownerUserId, tracks);
    let stream: MediaStream | null = null;
    if (tracks.length > 0 && typeof MediaStream !== "undefined") {
      stream = new MediaStream(tracks);
    }
    this.remoteStreams.set(ownerUserId, stream);
    return stream;
  }

  private rebuildDisplayStream(): void {
    const tracks: MediaStreamTrack[] = [];
    if (this.localAudioTrack) tracks.push(this.localAudioTrack);
    const video = this.screenTrack ?? this.cameraTrack;
    if (video) tracks.push(video);
    const same =
      this.displayTracks.length === tracks.length &&
      this.displayTracks.every((track, index) => track === tracks[index]);
    if (same) return;
    this.displayTracks = tracks;
    if (tracks.length > 0 && typeof MediaStream !== "undefined") {
      this.displayStream = new MediaStream(tracks);
    } else {
      this.displayStream = null;
    }
  }

  private localSendTracks(): CallDesiredTrack[] {
    const tracks: CallDesiredTrack[] = [];
    if (this.localAudioTrack) {
      tracks.push({
        track: this.localAudioTrack,
        ownerUserId: this.localUserId,
        kind: "audio",
      });
    }
    const video = this.screenTrack ?? this.cameraTrack;
    if (video) {
      tracks.push({ track: video, ownerUserId: this.localUserId, kind: "video" });
    }
    return tracks;
  }

  private desiredTracksFor(peerUserId: string): CallDesiredTrack[] {
    const desired = this.localSendTracks();
    if (this.topology() === "relay" && peerUserId === this.nextNeighbor) {
      for (const media of this.activeRemote.values()) {
        if (media.sourcePeerId !== this.prevNeighbor) continue;
        if (media.ownerUserId === peerUserId || media.ownerUserId === this.localUserId) continue;
        desired.push({
          track: media.track,
          ownerUserId: media.ownerUserId,
          kind: media.kind,
        });
      }
    }
    return desired;
  }

  private topology(): CallTopology {
    return this.state.topology;
  }

  private syncPeerTracks(peer: CallEnginePeer): void {
    if (peer.closed || this.stopped) return;
    const desired = this.desiredTracksFor(peer.userId);
    const desiredByKey = new Map<string, CallDesiredTrack>();
    for (const item of desired) desiredByKey.set(`${item.ownerUserId}:${item.kind}`, item);
    const usedKeys = new Set<string>();
    const senders = peer.pc.getSenders();

    for (const sender of senders) {
      const track = sender.track;
      if (!track) continue;
      const owner = this.trackOwners.get(track);
      const kind = normalizedKind(track.kind);
      const key = owner ? `${owner}:${kind}` : null;
      if (key && desiredByKey.has(key) && !usedKeys.has(key)) {
        const target = desiredByKey.get(key) as CallDesiredTrack;
        if (target.track !== track) {
          this.trackOwners.set(target.track, target.ownerUserId);
          void sender.replaceTrack(target.track).catch(() => undefined);
        }
        usedKeys.add(key);
      } else {
        void sender.replaceTrack(null).catch(() => undefined);
      }
    }

    for (const [key, target] of desiredByKey) {
      if (usedKeys.has(key)) continue;
      const emptySender = peer.pc.getSenders().find((sender) => sender.track === null);
      if (emptySender) {
        const transceiver = peer.pc
          .getTransceivers()
          .find((candidate) => candidate.sender === emptySender);
        const receiverKind =
          transceiver?.receiver?.track?.kind ?? transceiver?.sender?.track?.kind ?? target.kind;
        if (receiverKind === target.kind || !receiverKind) {
          if (
            transceiver &&
            (transceiver.direction === "recvonly" || transceiver.direction === "inactive")
          ) {
            try {
              transceiver.direction = "sendrecv";
            } catch {
              // navegador recusou mudar a direção; o addTrack abaixo cobre
            }
          }
          this.trackOwners.set(target.track, target.ownerUserId);
          void emptySender.replaceTrack(target.track).catch(() => undefined);
          continue;
        }
      }
      try {
        peer.pc.addTrack(target.track, new MediaStream([target.track]));
        this.trackOwners.set(target.track, target.ownerUserId);
      } catch {
        // conexão fechando: o próximo reconcile recria
      }
    }

    this.ensureTransceivers(peer);
  }

  private ensureTransceivers(peer: CallEnginePeer): void {
    if (peer.closed) return;
    const transceivers = peer.pc.getTransceivers();
    const hasAudio = transceivers.some(
      (transceiver) =>
        transceiver.sender?.track?.kind === "audio" ||
        transceiver.receiver?.track?.kind === "audio",
    );
    if (!hasAudio) {
      try {
        peer.pc.addTransceiver("audio", { direction: "recvonly" });
      } catch {
        // conexão fechando
      }
    }
    if (this.kind === "VIDEO") {
      const hasVideo = transceivers.some(
        (transceiver) =>
          transceiver.sender?.track?.kind === "video" ||
          transceiver.receiver?.track?.kind === "video",
      );
      if (!hasVideo) {
        try {
          peer.pc.addTransceiver("video", { direction: "recvonly" });
        } catch {
          // conexão fechando
        }
      }
    }
  }

  private syncAllPeerTracks(): void {
    for (const peer of this.peers.values()) this.syncPeerTracks(peer);
  }

  private ownersByMidFor(peer: CallEnginePeer): Record<string, string> {
    const owners: Record<string, string> = {};
    for (const transceiver of peer.pc.getTransceivers()) {
      const mid = transceiver.mid;
      if (mid === null || mid === undefined) continue;
      const track = transceiver.sender?.track;
      if (!track) continue;
      const owner = this.trackOwners.get(track) ?? this.localUserId;
      owners[String(mid)] = owner;
    }
    return owners;
  }

  private mergeRemoteOwners(peer: CallEnginePeer, owners?: Record<string, string>): void {
    if (!owners) return;
    for (const [mid, owner] of Object.entries(owners)) {
      if (typeof owner === "string" && owner.length > 0) peer.remoteOwnersByMid[mid] = owner;
    }
  }

  private createPeer(userId: string): CallEnginePeer {
    const pc = new RTCPeerConnection({ iceServers: iceServersFor(this.options.join.iceServers) });
    const peer: CallEnginePeer = {
      userId,
      pc,
      polite: this.localUserId < userId,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      negotiating: false,
      needsNegotiation: false,
      needsIceRestart: false,
      restarts: 0,
      pendingCandidates: [],
      channels: new Set<RTCDataChannel>(),
      remoteOwnersByMid: {},
      connection: "connecting",
      restartTimer: null,
      closed: false,
    };
    this.peers.set(userId, peer);

    pc.onnegotiationneeded = () => {
      if (peer.closed || this.stopped) return;
      this.syncPeerTracks(peer);
      if (peer.negotiating) {
        peer.needsNegotiation = true;
        return;
      }
      void this.negotiate(peer);
    };
    pc.onicecandidate = (event) => {
      if (peer.closed || this.stopped || !event.candidate) return;
      const candidate = event.candidate;
      const payload: CallIcePayload = {
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex,
        usernameFragment: candidate.usernameFragment,
      };
      void this.sendSignalPayload(peer.userId, "ICE", payload);
    };
    pc.ontrack = (event) => {
      this.handleRemoteTrack(peer, event);
    };
    pc.ondatachannel = (event) => {
      this.bindChannel(peer, event.channel);
    };
    pc.onconnectionstatechange = () => {
      this.updatePeerConnection(peer);
    };
    pc.oniceconnectionstatechange = () => {
      this.updatePeerConnection(peer);
    };

    try {
      const channel = pc.createDataChannel("enois-call-state", { ordered: true });
      this.bindChannel(peer, channel);
    } catch {
      // sem data channel: a chamada segue, só os estados de mudo/câmera ficam locais
    }

    this.syncPeerTracks(peer);
    return peer;
  }

  private updatePeerConnection(peer: CallEnginePeer): void {
    if (peer.closed || this.stopped) return;
    const state = peer.pc.connectionState;
    const iceState = peer.pc.iceConnectionState;
    let next: CallParticipantConnection;
    if (state === "connected" || iceState === "connected" || iceState === "completed") {
      next = "connected";
      peer.restarts = 0;
    } else if (state === "failed" || iceState === "failed") {
      next = "failed";
      this.scheduleIceRestart(peer);
    } else if (state === "disconnected" || iceState === "disconnected") {
      next = "reconnecting";
      this.scheduleIceRestart(peer);
    } else if (state === "closed") {
      next = "failed";
    } else {
      next = "connecting";
    }
    if (next === peer.connection) return;
    peer.connection = next;
    if (next === "failed" || next === "reconnecting") {
      this.syncPeerTracks(peer);
    }
    this.emit();
  }

  private scheduleIceRestart(peer: CallEnginePeer): void {
    if (peer.closed || this.stopped || peer.restartTimer !== null) return;
    if (peer.restarts >= MAX_ICE_RESTARTS) return;
    peer.restarts += 1;
    const delay = 500 * peer.restarts;
    peer.restartTimer = setTimeout(() => {
      peer.restartTimer = null;
      if (peer.closed || this.stopped) return;
      if (peer.pc.connectionState === "connected") return;
      peer.needsIceRestart = true;
      void this.negotiate(peer);
    }, delay);
  }

  private async negotiate(peer: CallEnginePeer): Promise<void> {
    if (peer.closed || this.stopped) return;
    if (peer.negotiating) {
      peer.needsNegotiation = true;
      return;
    }
    peer.negotiating = true;
    try {
      do {
        peer.needsNegotiation = false;
        const restart = peer.needsIceRestart;
        peer.needsIceRestart = false;
        if (peer.closed || this.stopped) return;
        if (peer.pc.signalingState === "have-remote-offer") {
          peer.needsNegotiation = true;
          return;
        }
        const offer = await peer.pc.createOffer(restart ? { iceRestart: true } : undefined);
        if (peer.closed || this.stopped) return;
        if (peer.pc.signalingState !== "stable") {
          peer.needsNegotiation = true;
          break;
        }
        peer.makingOffer = true;
        try {
          await peer.pc.setLocalDescription(offer);
        } finally {
          peer.makingOffer = false;
        }
        if (peer.closed || this.stopped) return;
        const sdp = peer.pc.localDescription?.sdp ?? offer.sdp ?? "";
        if (!sdp) continue;
        const payload: CallSignalPayload = {
          type: "offer",
          sdp,
          ownersByMid: this.ownersByMidFor(peer),
        };
        await this.sendSignalPayload(peer.userId, "OFFER", payload);
      } while (peer.needsNegotiation && !peer.closed && !this.stopped);
    } catch {
      // colisão ou conexão fechando: negotiationneeded/handleOffer traz o próximo passo
    } finally {
      peer.negotiating = false;
      if (peer.needsNegotiation && !peer.closed && !this.stopped) {
        peer.needsNegotiation = false;
        void this.negotiate(peer);
      }
    }
  }

  private async createAnswerFor(peer: CallEnginePeer): Promise<void> {
    if (peer.closed || this.stopped) return;
    this.syncPeerTracks(peer);
    const answer = await peer.pc.createAnswer();
    if (peer.closed || this.stopped) return;
    await peer.pc.setLocalDescription(answer);
    if (peer.closed || this.stopped) return;
    const sdp = peer.pc.localDescription?.sdp ?? answer.sdp ?? "";
    if (!sdp) return;
    const payload: CallSignalPayload = {
      type: "answer",
      sdp,
      ownersByMid: this.ownersByMidFor(peer),
    };
    await this.sendSignalPayload(peer.userId, "ANSWER", payload);
  }

  private bindChannel(peer: CallEnginePeer, channel: RTCDataChannel): void {
    if (peer.channels.has(channel)) return;
    peer.channels.add(channel);
    const onOpen = () => {
      this.sendStateOnChannel(channel);
      this.sendKnownRemoteStatesOnChannel(channel);
    };
    if (typeof channel.addEventListener === "function") {
      channel.addEventListener("open", onOpen);
    } else {
      channel.onopen = onOpen;
    }
    channel.onmessage = (event) => {
      this.handleChannelMessage(peer, event.data);
    };
    channel.onclose = () => {
      peer.channels.delete(channel);
    };
    if (channel.readyState === "open") onOpen();
  }

  private sendStateOnChannel(channel: RTCDataChannel): void {
    if (channel.readyState !== "open") return;
    const payload: CallStatePayload = {
      type: "state",
      userId: this.localUserId,
      audioMuted: this.state.audioMuted,
      videoOff: this.state.videoOff,
      seq: this.localStateSeq,
    };
    try {
      channel.send(JSON.stringify(payload));
    } catch {
      // canal fechando
    }
  }

  private sendKnownRemoteStatesOnChannel(channel: RTCDataChannel): void {
    for (const [userId, state] of this.remoteStates) {
      const payload: CallStatePayload = {
        type: "state",
        userId,
        audioMuted: state.audioMuted,
        videoOff: state.videoOff,
        seq: state.seq,
      };
      try {
        channel.send(JSON.stringify(payload));
      } catch {
        return;
      }
    }
  }

  private broadcastLocalState(): void {
    if (this.stopped) return;
    this.localStateSeq += 1;
    for (const peer of this.peers.values()) {
      for (const channel of peer.channels) {
        if (channel.readyState === "open") this.sendStateOnChannel(channel);
      }
    }
  }

  private handleChannelMessage(peer: CallEnginePeer, raw: unknown): void {
    if (this.stopped) return;
    const payload = parseStatePayload(raw);
    if (!payload) return;
    if (payload.userId === this.localUserId) return;
    const seen = this.remoteStateSeen.get(payload.userId);
    if (seen !== undefined && payload.seq <= seen) return;
    this.remoteStateSeen.set(payload.userId, payload.seq);
    const previous = this.remoteStates.get(payload.userId);
    const changed =
      !previous ||
      previous.audioMuted !== payload.audioMuted ||
      previous.videoOff !== payload.videoOff;
    this.remoteStates.set(payload.userId, {
      audioMuted: payload.audioMuted,
      videoOff: payload.videoOff,
      seq: payload.seq,
    });
    const serialized = JSON.stringify(payload);
    for (const other of this.peers.values()) {
      if (other.userId === peer.userId || other.userId === payload.userId) continue;
      for (const channel of other.channels) {
        if (channel.readyState !== "open") continue;
        try {
          channel.send(serialized);
        } catch {
          // canal fechando
        }
      }
    }
    if (changed) this.emit();
  }

  private handleRemoteTrack(peer: CallEnginePeer, event: RTCTrackEvent): void {
    if (peer.closed || this.stopped) return;
    const track = event.track;
    const kind = normalizedKind(track.kind);
    const mid = event.transceiver?.mid;
    const owner =
      (mid !== null && mid !== undefined ? peer.remoteOwnersByMid[String(mid)] : undefined) ??
      peer.userId;
    if (owner === this.localUserId) return;
    const existing = this.candidates.find(
      (candidate) => candidate.track === track && candidate.sourcePeerId === peer.userId,
    );
    if (existing) return;
    const candidate: CallRemoteMedia = {
      track,
      ownerUserId: owner,
      sourcePeerId: peer.userId,
      kind,
      endedListener: () => {
        this.removeCandidate(candidate);
      },
    };
    try {
      track.addEventListener?.("ended", candidate.endedListener);
    } catch {
      // faixa já encerrada
    }
    this.candidates.push(candidate);
    this.recomputeActive(owner, kind);
    this.syncAllPeerTracks();
    this.emit();
  }

  private removeCandidate(candidate: CallRemoteMedia): void {
    const index = this.candidates.indexOf(candidate);
    if (index < 0) return;
    this.candidates.splice(index, 1);
    try {
      candidate.track.removeEventListener?.("ended", candidate.endedListener);
    } catch {
      // faixa já encerrada
    }
    this.recomputeActive(candidate.ownerUserId, candidate.kind);
    this.syncAllPeerTracks();
    if (!this.stopped) this.emit();
  }

  private recomputeActive(ownerUserId: string, kind: "audio" | "video"): CallRemoteMedia | null {
    const key = `${ownerUserId}:${kind}`;
    const previous = this.activeRemote.get(key) ?? null;
    const available = this.candidates.filter(
      (candidate) =>
        candidate.ownerUserId === ownerUserId &&
        candidate.kind === kind &&
        candidate.track.readyState !== "ended" &&
        this.peers.has(candidate.sourcePeerId) &&
        !this.peers.get(candidate.sourcePeerId)?.closed,
    );
    if (available.length === 0) {
      this.activeRemote.delete(key);
      return null;
    }
    const score = (candidate: CallRemoteMedia): number => {
      if (candidate.sourcePeerId === this.prevNeighbor) return 0;
      if (candidate.sourcePeerId === this.nextNeighbor) return 2;
      return 1;
    };
    available.sort((left, right) => {
      const diff = score(left) - score(right);
      if (diff !== 0) return diff;
      return left.sourcePeerId < right.sourcePeerId
        ? -1
        : left.sourcePeerId > right.sourcePeerId
          ? 1
          : 0;
    });
    const selected = available[0] as CallRemoteMedia;
    this.activeRemote.set(key, selected);
    if (previous?.track !== selected.track) {
      this.remoteStreamTracks.delete(ownerUserId);
    }
    return selected;
  }

  private handleSignal(peer: CallEnginePeer, signal: CallSignalView): void {
    if (signal.kind === "OFFER") {
      const payload = parseSignalPayload(signal.payload);
      if (!payload || payload.type !== "offer") return;
      void this.handleRemoteOffer(peer, payload);
      return;
    }
    if (signal.kind === "ANSWER") {
      const payload = parseSignalPayload(signal.payload);
      if (!payload || payload.type !== "answer") return;
      void this.handleRemoteAnswer(peer, payload);
      return;
    }
    if (signal.kind === "ICE") {
      const payload = parseIcePayload(signal.payload);
      if (!payload) return;
      void this.handleRemoteIce(peer, payload);
    }
  }

  private async handleRemoteOffer(peer: CallEnginePeer, payload: CallSignalPayload): Promise<void> {
    if (peer.closed || this.stopped) return;
    try {
      const readyForOffer =
        !peer.makingOffer &&
        (peer.pc.signalingState === "stable" || peer.isSettingRemoteAnswerPending);
      const offerCollision = !readyForOffer;
      peer.ignoreOffer = !peer.polite && offerCollision;
      if (peer.ignoreOffer) return;
      if (offerCollision && peer.polite) {
        if (peer.pc.signalingState !== "stable") {
          await peer.pc.setLocalDescription({ type: "rollback" });
        }
      }
      this.mergeRemoteOwners(peer, payload.ownersByMid);
      await peer.pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      if (peer.closed || this.stopped) return;
      await this.flushCandidates(peer);
      await this.createAnswerFor(peer);
      if (peer.needsNegotiation && !peer.negotiating) {
        peer.needsNegotiation = false;
        void this.negotiate(peer);
      }
    } catch {
      // oferta superada ou conexão fechando: a próxima negociação resolve
    }
  }

  private async handleRemoteAnswer(
    peer: CallEnginePeer,
    payload: CallSignalPayload,
  ): Promise<void> {
    if (peer.closed || this.stopped) return;
    if (peer.pc.signalingState !== "have-local-offer") return;
    try {
      this.mergeRemoteOwners(peer, payload.ownersByMid);
      peer.isSettingRemoteAnswerPending = true;
      await peer.pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
      peer.isSettingRemoteAnswerPending = false;
      if (peer.closed || this.stopped) return;
      await this.flushCandidates(peer);
    } catch {
      peer.isSettingRemoteAnswerPending = false;
      // resposta de oferta já superada: a próxima negociação resolve
    }
  }

  private async handleRemoteIce(peer: CallEnginePeer, payload: CallIcePayload): Promise<void> {
    if (peer.closed || this.stopped || peer.ignoreOffer) return;
    const candidate: RTCIceCandidateInit = {
      candidate: payload.candidate,
      sdpMid: payload.sdpMid ?? null,
      sdpMLineIndex: payload.sdpMLineIndex ?? null,
      usernameFragment: payload.usernameFragment ?? null,
    };
    if (!peer.pc.remoteDescription) {
      peer.pendingCandidates.push(candidate);
      return;
    }
    try {
      await peer.pc.addIceCandidate(candidate);
    } catch {
      // candidato atrasado ou de outra descrição
    }
  }

  private async flushCandidates(peer: CallEnginePeer): Promise<void> {
    if (peer.pendingCandidates.length === 0) return;
    const pending = peer.pendingCandidates.splice(0);
    for (const candidate of pending) {
      try {
        await peer.pc.addIceCandidate(candidate);
      } catch {
        // candidato atrasado
      }
    }
  }

  private handleIncomingSignal(signal: CallSignalView): void {
    if (this.stopped) return;
    const peer = this.peers.get(signal.fromUserId);
    if (!peer) {
      if (this.pendingSignals.length < MAX_PENDING_SIGNALS) this.pendingSignals.push(signal);
      void this.refreshRoster();
      return;
    }
    this.handleSignal(peer, signal);
  }

  private async sendSignalPayload(
    toUserId: string,
    kind: CallSignalKind,
    payload: CallSignalPayload | CallIcePayload,
  ): Promise<void> {
    if (this.stopped) return;
    try {
      await this.options.api.sendSignal(this.options.callId, {
        toUserId,
        kind,
        payload: JSON.stringify(payload),
      });
    } catch {
      // Sinal efêmero perdido: negotiationneeded/ICE restart pede de novo.
    }
  }

  private scheduleSignalPoll(delay: number): void {
    if (this.stopped || !this.started) return;
    this.clearSignalTimer();
    this.signalTimer = setTimeout(
      () => {
        this.signalTimer = null;
        void this.pollSignals();
      },
      Math.max(0, delay),
    );
  }

  private clearSignalTimer(): void {
    if (this.signalTimer !== null) {
      clearTimeout(this.signalTimer);
      this.signalTimer = null;
    }
  }

  private async pollSignals(): Promise<void> {
    if (this.stopped || !this.started) return;
    if (this.pollingSignals) {
      this.signalPollAgain = true;
      return;
    }
    this.pollingSignals = true;
    try {
      const signals = await this.options.api.signals(this.options.callId, this.signalCursor);
      if (this.stopped) return;
      for (const signal of signals) {
        const numeric = Number.parseInt(signal.id, 10);
        if (Number.isFinite(numeric) && numeric > this.signalCursor) {
          this.signalCursor = numeric;
        }
        this.handleIncomingSignal(signal);
      }
    } catch {
      // Rede fora: o próximo ciclo tenta de novo.
    } finally {
      this.pollingSignals = false;
      if (!this.stopped && this.started) {
        if (this.signalPollAgain) {
          this.signalPollAgain = false;
          void this.pollSignals();
        } else {
          this.scheduleSignalPoll(Math.max(20, this.options.join.signalPollIntervalMs || 1500));
        }
      }
    }
  }

  private scheduleRosterPoll(): void {
    if (this.stopped || !this.started) return;
    if (this.rosterTimer !== null) clearTimeout(this.rosterTimer);
    this.rosterTimer = setTimeout(() => {
      this.rosterTimer = null;
      this.refreshRoster();
      this.scheduleRosterPoll();
    }, ROSTER_POLL_MS);
  }

  private clearTimers(): void {
    this.clearSignalTimer();
    if (this.rosterTimer !== null) {
      clearTimeout(this.rosterTimer);
      this.rosterTimer = null;
    }
    for (const peer of this.peers.values()) {
      if (peer.restartTimer !== null) {
        clearTimeout(peer.restartTimer);
        peer.restartTimer = null;
      }
    }
  }

  private applyRoster(roster: CallRoster): void {
    if (this.stopped) return;
    const entries = roster.participants;
    const ids = entries.map((entry) => entry.userId);
    const host = roster.hostUserId ?? entries.find((entry) => entry.host)?.userId ?? null;
    const plan = planCallTopology(ids, this.localUserId);
    const neighbors = ringNeighbors(ids, this.localUserId);
    const signature = `${host ?? ""}|${plan.topology}|${plan.peers.join(",")}|${neighbors.prev ?? ""}|${neighbors.next ?? ""}|${entries
      .map(
        (entry) =>
          `${entry.userId}:${entry.displayName}:${entry.host ? 1 : 0}:${entry.initiator ? 1 : 0}:${entry.joinedAt}`,
      )
      .join(";")}`;
    this.prevNeighbor = neighbors.prev;
    this.nextNeighbor = neighbors.next;
    this.roster = entries;
    this.rosterIds = ids;
    this.state = {
      ...this.state,
      hostUserId: host,
      topology: plan.topology,
      roster: this.roster,
    };

    const present = new Set(ids);
    const departed = new Set<string>();
    for (const owner of new Set([...this.remoteStates.keys(), ...this.remoteStateSeen.keys()])) {
      if (!present.has(owner)) departed.add(owner);
    }
    for (const owner of departed) {
      this.remoteStates.delete(owner);
      this.remoteStateSeen.delete(owner);
    }
    const removed = this.candidates.filter((candidate) => !present.has(candidate.ownerUserId));
    if (removed.length > 0) {
      this.candidates = this.candidates.filter((candidate) => present.has(candidate.ownerUserId));
      for (const candidate of removed) {
        try {
          candidate.track.removeEventListener?.("ended", candidate.endedListener);
        } catch {
          // faixa já parada
        }
        if (this.activeRemote.get(`${candidate.ownerUserId}:${candidate.kind}`) === candidate) {
          this.recomputeActive(candidate.ownerUserId, candidate.kind);
        }
      }
      for (const owner of new Set(removed.map((candidate) => candidate.ownerUserId))) {
        this.remoteStreamTracks.delete(owner);
        this.remoteStreams.delete(owner);
      }
    }

    for (const peerId of [...this.peers.keys()]) {
      if (!plan.peers.includes(peerId)) this.closePeer(peerId);
    }
    if (signature !== this.lastRosterSignature) {
      this.lastRosterSignature = signature;
      for (const peerId of plan.peers) {
        if (!this.peers.has(peerId)) this.createPeer(peerId);
      }
      this.emit({
        hostUserId: host,
        topology: plan.topology,
        roster: this.roster,
      });
    } else {
      for (const peerId of plan.peers) {
        if (!this.peers.has(peerId)) this.createPeer(peerId);
      }
    }
    this.syncAllPeerTracks();
    this.processPendingSignals();
  }

  private processPendingSignals(): void {
    if (this.pendingSignals.length === 0) return;
    const pending = this.pendingSignals.splice(0);
    for (const signal of pending) {
      const peer = this.peers.get(signal.fromUserId);
      if (peer) this.handleSignal(peer, signal);
    }
  }

  private closePeer(userId: string): void {
    const peer = this.peers.get(userId);
    if (!peer) return;
    peer.closed = true;
    if (peer.restartTimer !== null) {
      clearTimeout(peer.restartTimer);
      peer.restartTimer = null;
    }
    for (const channel of peer.channels) {
      try {
        channel.close();
      } catch {
        // já fechado
      }
    }
    peer.channels.clear();
    try {
      peer.pc.onnegotiationneeded = null;
      peer.pc.onicecandidate = null;
      peer.pc.ontrack = null;
      peer.pc.ondatachannel = null;
      peer.pc.onconnectionstatechange = null;
      peer.pc.oniceconnectionstatechange = null;
      peer.pc.close();
    } catch {
      // já fechado
    }
    this.peers.delete(userId);
    const removed = this.candidates.filter((candidate) => candidate.sourcePeerId === userId);
    this.candidates = this.candidates.filter((candidate) => candidate.sourcePeerId !== userId);
    const affected = new Set<string>();
    for (const candidate of removed) {
      try {
        candidate.track.removeEventListener?.("ended", candidate.endedListener);
      } catch {
        // faixa já encerrada
      }
      affected.add(`${candidate.ownerUserId}:${candidate.kind}`);
    }
    for (const key of affected) {
      const [owner, kind] = key.split(":");
      if (owner && (kind === "audio" || kind === "video")) {
        this.recomputeActive(owner, kind);
      }
    }
    this.pendingSignals = this.pendingSignals.filter((signal) => signal.fromUserId !== userId);
  }

  private async acquireAudioTrack(deviceId?: string): Promise<MediaStreamTrack | null> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
    const audio: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
      const track = stream.getAudioTracks()[0] ?? null;
      stream.getTracks().forEach((item) => {
        if (item !== track) item.stop();
      });
      return track;
    } catch {
      return null;
    }
  }

  private async acquireVideoTrack(deviceId?: string): Promise<MediaStreamTrack | null> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
    const video: MediaTrackConstraints = {
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }),
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
      const track = stream.getVideoTracks()[0] ?? null;
      stream.getTracks().forEach((item) => {
        if (item !== track) item.stop();
      });
      return track;
    } catch {
      return null;
    }
  }

  private async refreshDevices(): Promise<void> {
    if (this.stopped) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (this.stopped) return;
      const toOptions = (kind: string) =>
        devices
          .filter((device) => device.kind === kind)
          .map((device, index) => ({
            deviceId: device.deviceId,
            label: device.label || device.deviceId || `${kind}-${index + 1}`,
          }))
          .filter((option) => option.deviceId !== "");
      const microphones = toOptions("audioinput");
      const cameras = toOptions("videoinput");
      const speakers = toOptions("audiooutput");
      const selectedMicrophoneId =
        this.state.selectedMicrophoneId ?? deviceIdFrom(this.localAudioTrack);
      const selectedCameraId = this.state.selectedCameraId ?? deviceIdFrom(this.cameraTrack);
      this.emit({
        microphones,
        cameras,
        speakers,
        selectedMicrophoneId,
        selectedCameraId,
        selectedSpeakerId: this.state.selectedSpeakerId ?? speakers[0]?.deviceId ?? null,
      });
    } catch {
      // enumeração bloqueada até a permissão: tenta de novo no próximo devicechange
    }
  }
}
