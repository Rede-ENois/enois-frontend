/**
 * Toque da chamada recebida, sintetizado no navegador (Web Audio).
 *
 * Não usamos um áudio de banco público: os toques "livres" que existem por aí costumam ser
 * gravações de marca (a mesma coisa que a licença CC0 do repositório não cobre). Um par de tons
 * gerados aqui não tem dono, não pesa no bundle e não depende de arquivo. O tom é derivado do ID
 * da chamada: a mesma chamada toca sempre o mesmo par de notas, e chamadas diferentes soam
 * diferentes — sem estado e sem aleatoriedade.
 *
 * O contexto de áudio é único do documento e só nasce/retoma num gesto do usuário
 * (`unlockRingtoneAudio` liga os ouvintes na montagem do provider). O toque é um buffer em loop:
 * não depende de `setTimeout`, que o navegador atrasa em aba em segundo plano. Enquanto o contexto
 * estiver suspenso, a fonte fica agendada e começa sozinha no primeiro gesto que retomar o áudio.
 */
import type { RingtoneOptions } from "@/types/application/call/ringtone-options";

const RING_CYCLE_SECONDS = 3;
const TONE_SECONDS = 0.35;
const SECOND_TONE_OFFSET_SECONDS = 0.45;
const TONE_AMPLITUDE = 0.3;

let sharedContext: AudioContext | null = null;

function audioContextClass(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ??
    null
  );
}

function getSharedContext(): AudioContext | null {
  if (sharedContext && sharedContext.state !== "closed") return sharedContext;
  const AudioContextClass = audioContextClass();
  if (!AudioContextClass) return null;
  try {
    sharedContext = new AudioContextClass();
  } catch {
    sharedContext = null;
  }
  return sharedContext;
}

/**
 * Base do primeiro tom, derivada do ID da chamada (FNV-1a): cada chamada soa sempre igual a si
 * mesma e diferente das outras, sem estado e sem aleatoriedade. A segunda base é a primeira
 * descendo uma quinta, para não soar estridente.
 */
function baseTone(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return 500 + (hash % 350);
}

function primeContext(context: AudioContext) {
  try {
    const silent = context.createBuffer(1, 1, context.sampleRate || 44100);
    const source = context.createBufferSource();
    source.buffer = silent;
    source.connect(context.destination);
    source.start(0);
  } catch {
    // Contexto sem buffer (ou já fechado): o resume ainda pode liberar o áudio.
  }
}

/**
 * Destrava o áudio no primeiro gesto do usuário. Deve ser chamado uma vez na montagem do app e
 * devolve a limpeza dos ouvintes (unmount). Criar/retomar o contexto fora de um gesto é o que
 * fazia o toque existir nos testes e ficar mudo no navegador de verdade.
 */
export function unlockRingtoneAudio(): () => void {
  if (typeof window === "undefined") return () => {};
  if (sharedContext?.state === "closed") sharedContext = null;
  if (sharedContext?.state === "running") return () => {};

  let done = false;

  function removeListeners() {
    window.removeEventListener("pointerdown", onPointer, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("touchstart", onTouch, true);
  }

  function unlock() {
    if (done) return;
    const context = getSharedContext();
    if (!context) return;
    done = true;
    removeListeners();
    if (context.state !== "running") void context.resume().catch(() => {});
    primeContext(context);
  }

  function onPointer() {
    unlock();
  }

  function onKey() {
    unlock();
  }

  function onTouch() {
    unlock();
  }

  window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
  window.addEventListener("keydown", onKey, { capture: true });
  window.addEventListener("touchstart", onTouch, { capture: true, passive: true });

  return removeListeners;
}

function ringBuffer(context: AudioContext, base: number): AudioBuffer {
  const sampleRate = context.sampleRate || 44100;
  const frameCount = Math.max(1, Math.round(sampleRate * RING_CYCLE_SECONDS));
  const buffer = context.createBuffer(1, frameCount, sampleRate);
  const samples = buffer.getChannelData(0);

  /** Dois tons curtos por ciclo, como um telefone tocando, sem estridência. */
  const addTone = (offsetSeconds: number, frequency: number) => {
    const start = Math.floor(offsetSeconds * sampleRate);
    const length = Math.min(Math.floor(TONE_SECONDS * sampleRate), frameCount - start);
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const attack = Math.min(1, t / 0.02);
      const decay = Math.exp(-t * 9);
      samples[start + i] += Math.sin(2 * Math.PI * frequency * t) * TONE_AMPLITUDE * attack * decay;
    }
  };

  addTone(0, base);
  addTone(SECOND_TONE_OFFSET_SECONDS, base * 0.75);
  return buffer;
}

export function startRingtone({ enabled, callId = "" }: RingtoneOptions): () => void {
  if (!enabled || typeof window === "undefined") return () => {};
  const context = getSharedContext();
  if (!context) return () => {};
  const audioContext = context;

  const source = audioContext.createBufferSource();
  source.buffer = ringBuffer(audioContext, baseTone(callId));
  source.loop = true;
  source.connect(audioContext.destination);

  let stopped = false;
  let started = false;

  function stop() {
    if (stopped) return;
    stopped = true;
    audioContext.removeEventListener("statechange", startSource);
    if (started) {
      try {
        source.stop();
      } catch {
        // Já parou sozinho (contexto fechado): não há o que encerrar.
      }
    }
    try {
      source.disconnect();
    } catch {
      // Fonte já desconectada: nada a fazer.
    }
  }

  function startSource() {
    if (stopped || started || audioContext.state !== "running") return;
    try {
      source.start(0);
      started = true;
    } catch {
      stop();
    }
  }

  audioContext.addEventListener("statechange", startSource);
  startSource();
  if (audioContext.state !== "running") void audioContext.resume().catch(() => {});

  return stop;
}
