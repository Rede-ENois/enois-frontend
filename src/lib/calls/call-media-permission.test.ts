// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { acquireCallMedia } from "./call-media-permission";

function fakeStream(audio = 1, video = 0) {
  const tracks = Array.from({ length: audio + video }, () => ({ stop: vi.fn() }));
  return {
    stream: {
      getTracks: () => tracks,
      getAudioTracks: () => tracks.slice(0, audio),
      getVideoTracks: () => tracks.slice(audio),
    } as unknown as MediaStream,
    tracks,
  };
}

function stubMedia(getUserMedia: (constraints: MediaStreamConstraints) => Promise<unknown>) {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn(getUserMedia) },
  });
}

describe("captura de microfone e câmera da chamada", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "mediaDevices");
    vi.clearAllMocks();
  });

  it("pede áudio e vídeo na chamada de vídeo e devolve o stream vivo para o motor", async () => {
    const media = fakeStream(1, 1);
    stubMedia(async () => media.stream);

    const result = await acquireCallMedia("VIDEO");

    expect(result.outcome).toBe("granted");
    expect(result.stream).toBe(media.stream);
    const constraints = (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(constraints.audio).toBeTruthy();
    expect(constraints.video).toBeTruthy();
    // O stream continua ativo: o motor P2P o usa para enviar aos outros navegadores.
    expect(media.tracks.every((track) => track.stop.mock.calls.length === 0)).toBe(true);
  });

  it("a chamada de voz não acende a câmera", async () => {
    const media = fakeStream(1, 0);
    stubMedia(async () => media.stream);

    const result = await acquireCallMedia("AUDIO");

    expect(result.outcome).toBe("granted");
    const constraints = (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
    expect(constraints.audio).toBeTruthy();
    expect(constraints.video).toBe(false);
  });

  it("recusa do navegador vira denied sem stream", async () => {
    stubMedia(async () => {
      throw new DOMException("no", "NotAllowedError");
    });

    await expect(acquireCallMedia("VIDEO")).resolves.toEqual({
      outcome: "denied",
      stream: null,
    });
  });

  it("câmera ausente ou ocupada numa chamada de vídeo cai para só microfone", async () => {
    const audioOnly = fakeStream(1, 0);
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException("busy", "NotReadableError"))
      .mockResolvedValueOnce(audioOnly.stream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    const result = await acquireCallMedia("VIDEO");

    expect(result.outcome).toBe("granted");
    expect(result.stream).toBe(audioOnly.stream);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia.mock.calls[1][0].video).toBe(false);
  });

  it("sem microfone nem câmera disponíveis vira unavailable", async () => {
    stubMedia(async () => {
      throw new DOMException("busy", "NotReadableError");
    });

    await expect(acquireCallMedia("VIDEO")).resolves.toEqual({
      outcome: "unavailable",
      stream: null,
    });
  });

  it("navegador sem acesso à mídia não quebra a chamada", async () => {
    await expect(acquireCallMedia("VIDEO")).resolves.toEqual({
      outcome: "unsupported",
      stream: null,
    });
  });
});
