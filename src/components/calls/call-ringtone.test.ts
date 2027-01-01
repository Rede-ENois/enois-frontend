// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeAudioContext {
  static contexts: FakeAudioContext[] = [];
  static initialState = "suspended";
  static gestureActive = false;

  state: string;
  sampleRate = 8000;
  destination = {};
  resumeCount = 0;
  closeCount = 0;
  buffers: {
    length: number;
    sampleRate: number;
    data: Float32Array;
    getChannelData: () => Float32Array;
  }[] = [];
  sources: {
    buffer: unknown;
    loop: boolean;
    started: boolean;
    stopped: boolean;
    connected: boolean;
    disconnected: boolean;
    start: () => void;
    stop: () => void;
    connect: () => void;
    disconnect: () => void;
  }[] = [];
  listeners = new Map<string, Set<() => void>>();

  constructor() {
    this.state = FakeAudioContext.initialState;
    FakeAudioContext.contexts.push(this);
  }

  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    const buffer = {
      length,
      sampleRate,
      data,
      getChannelData: () => data,
    };
    this.buffers.push(buffer);
    return buffer;
  }

  createBufferSource() {
    const source = {
      buffer: null as unknown,
      loop: false,
      started: false,
      stopped: false,
      connected: false,
      disconnected: false,
      start: () => {},
      stop: () => {},
      connect: () => {},
      disconnect: () => {},
    };
    source.start = () => {
      source.started = true;
    };
    source.stop = () => {
      source.stopped = true;
    };
    source.connect = () => {
      source.connected = true;
    };
    source.disconnect = () => {
      source.disconnected = true;
    };
    this.sources.push(source);
    return source;
  }

  addEventListener(type: string, listener: () => void) {
    const listeners = this.listeners.get(type) ?? new Set<() => void>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: () => void) {
    this.listeners.get(type)?.delete(listener);
  }

  private emitStateChange() {
    for (const listener of [...(this.listeners.get("statechange") ?? [])]) listener();
  }

  resume() {
    this.resumeCount += 1;
    // Fora de um gesto do usuário o navegador não libera o áudio.
    if (this.state !== "running" && FakeAudioContext.gestureActive) {
      this.state = "running";
      this.emitStateChange();
    }
    return Promise.resolve();
  }

  close() {
    this.closeCount += 1;
    this.state = "closed";
    this.emitStateChange();
    return Promise.resolve();
  }
}

let unlockCleanup: (() => void) | null = null;

function firstContext() {
  const context = FakeAudioContext.contexts[0];
  if (!context) throw new Error("AudioContext não foi criado");
  return context;
}

function userGesture(type = "pointerdown") {
  FakeAudioContext.gestureActive = true;
  try {
    window.dispatchEvent(new Event(type));
  } finally {
    FakeAudioContext.gestureActive = false;
  }
}

describe("toque de chamada", () => {
  beforeEach(() => {
    vi.resetModules();
    FakeAudioContext.contexts.length = 0;
    FakeAudioContext.initialState = "suspended";
    FakeAudioContext.gestureActive = false;
    unlockCleanup = null;
    Object.assign(window, { AudioContext: FakeAudioContext });
  });

  afterEach(() => {
    unlockCleanup?.();
    unlockCleanup = null;
    Reflect.deleteProperty(window, "AudioContext");
  });

  it("não cria áudio nenhum quando está desligado", async () => {
    const { startRingtone } = await import("./call-ringtone");
    const stop = startRingtone({ enabled: false, callId: "call_off" });
    expect(FakeAudioContext.contexts).toHaveLength(0);
    stop();
    expect(FakeAudioContext.contexts).toHaveLength(0);
  });

  it("só cria e retoma o contexto no primeiro gesto do usuário", async () => {
    const { unlockRingtoneAudio } = await import("./call-ringtone");
    unlockCleanup = unlockRingtoneAudio();
    expect(FakeAudioContext.contexts).toHaveLength(0);

    userGesture("pointerdown");

    expect(FakeAudioContext.contexts).toHaveLength(1);
    const context = firstContext();
    expect(context.state).toBe("running");
    expect(context.resumeCount).toBe(1);
    expect(context.buffers[0]?.length).toBe(1);
    expect(context.sources[0]?.started).toBe(true);

    window.dispatchEvent(new Event("keydown"));
    expect(context.resumeCount).toBe(1);
  });

  it("deixa a fonte agendada e começa o toque quando o gesto libera o áudio", async () => {
    const { startRingtone, unlockRingtoneAudio } = await import("./call-ringtone");
    unlockCleanup = unlockRingtoneAudio();

    const stop = startRingtone({ enabled: true, callId: "call_suspended" });
    const context = firstContext();
    const ringtone = context.sources[0]!;
    expect(context.state).toBe("suspended");
    expect(ringtone.loop).toBe(true);
    expect(ringtone.connected).toBe(true);
    expect(ringtone.started).toBe(false);

    userGesture("touchstart");

    expect(context.state).toBe("running");
    expect(ringtone.started).toBe(true);
    stop();
  });

  it("parar encerra a fonte mas mantém o contexto para o próximo toque", async () => {
    const { startRingtone, unlockRingtoneAudio } = await import("./call-ringtone");
    unlockCleanup = unlockRingtoneAudio();
    userGesture("keydown");

    const stop = startRingtone({ enabled: true, callId: "call_a" });
    const context = firstContext();
    const firstSource = context.sources.find((source) => source.loop)!;
    stop();

    expect(firstSource.stopped).toBe(true);
    expect(firstSource.disconnected).toBe(true);
    expect(context.state).toBe("running");
    expect(context.closeCount).toBe(0);

    const stopAgain = startRingtone({ enabled: true, callId: "call_a" });
    expect(FakeAudioContext.contexts).toHaveLength(1);
    stopAgain();
  });

  it("parar antes de liberar o áudio impede o toque de começar depois", async () => {
    const { startRingtone, unlockRingtoneAudio } = await import("./call-ringtone");
    unlockCleanup = unlockRingtoneAudio();

    const stop = startRingtone({ enabled: true, callId: "call_stopped" });
    const context = firstContext();
    const ringtone = context.sources[0]!;
    stop();

    userGesture("keydown");

    expect(context.state).toBe("running");
    expect(ringtone.started).toBe(false);
  });

  it("a mesma chamada toca sempre as mesmas notas, e chamadas diferentes soam diferentes", async () => {
    const { startRingtone, unlockRingtoneAudio } = await import("./call-ringtone");
    unlockCleanup = unlockRingtoneAudio();
    userGesture("keydown");
    const context = firstContext();

    const stopA = startRingtone({ enabled: true, callId: "call_aaa" });
    const bufferA = context.buffers[context.buffers.length - 1]!;
    const samplesA = Array.from(bufferA.data.subarray(0, 1600));
    expect(samplesA.some((value) => Math.abs(value) > 0.01)).toBe(true);
    stopA();

    const stopA2 = startRingtone({ enabled: true, callId: "call_aaa" });
    const bufferA2 = context.buffers[context.buffers.length - 1]!;
    expect(Array.from(bufferA2.data.subarray(0, 1600))).toEqual(samplesA);
    stopA2();

    const stopB = startRingtone({ enabled: true, callId: "call_bbb" });
    const bufferB = context.buffers[context.buffers.length - 1]!;
    expect(Array.from(bufferB.data.subarray(0, 1600))).not.toEqual(samplesA);
    stopB();
  });
});
