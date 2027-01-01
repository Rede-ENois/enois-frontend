// @vitest-environment jsdom
import type { CallParticipantData } from "@rede-enois/design-system/domain";
import { afterEach, describe, expect, it, vi } from "vitest";

import { captureCallFrame, captureToFile } from "./call-capture";

function participant(mediaStream: MediaStream | null, videoOff = false): CallParticipantData {
  return {
    userId: "user_a",
    displayName: "Ana",
    videoOff,
    mediaStream,
  };
}

function streamWithTracks(tracks: Array<{ readyState: string }>): MediaStream {
  return {
    getVideoTracks: () => tracks,
  } as unknown as MediaStream;
}

describe("captura do momento da denúncia", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(globalThis, "MediaStream");
  });

  it("sem ninguém com câmera ligada não há imagem para capturar", async () => {
    await expect(captureCallFrame([])).resolves.toBeNull();
    await expect(
      captureCallFrame([participant(streamWithTracks([{ readyState: "live" }]), true)]),
    ).resolves.toBeNull();
    await expect(
      captureCallFrame([participant(streamWithTracks([{ readyState: "ended" }]))]),
    ).resolves.toBeNull();
  });

  it("monta a foto das faixas de vídeo vivas num canvas local", async () => {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const context = { fillStyle: "", fillRect, drawImage };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toDataURL: () => "data:image/jpeg;base64,AAAA",
    };
    const video = {
      muted: false,
      playsInline: false,
      srcObject: null,
      readyState: 2,
      videoWidth: 320,
      videoHeight: 180,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      play: () => Promise.resolve(),
    };
    vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
      tag === "canvas" ? (canvas as unknown as HTMLElement) : (video as unknown as HTMLElement),
    );
    Object.defineProperty(globalThis, "MediaStream", {
      configurable: true,
      value: class {
        constructor(readonly tracks: unknown[]) {}
      },
    });

    const result = await captureCallFrame([
      participant(streamWithTracks([{ readyState: "live" }])),
    ]);

    expect(result).toBe("data:image/jpeg;base64,AAAA");
    expect(fillRect).toHaveBeenCalled();
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(video.srcObject).toBeNull();
  });

  it("a data URL vira arquivo JPEG para subir pelo storage", () => {
    const file = captureToFile("data:image/jpeg;base64,AAAA");
    expect(file?.type).toBe("image/jpeg");
    expect(file?.name).toBe("captura-da-chamada.jpg");
    expect(captureToFile("sem-virgula")).toBeNull();
  });
});
