// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Regressão da issue #880: chamadas simultâneas de upload compartilhavam um único estado,
 * então o primeiro término sinalizava conclusão com outro ainda em andamento e o sucesso
 * de um irmão apagava a falha de outro. O estado precisa refletir o conjunto em curso,
 * não a última chamada.
 */

const mocks = vi.hoisted(() => ({
  requestUpload: vi.fn(),
  uploadToSignedUrl: vi.fn(),
  compressImage: vi.fn(async (f: File) => f),
}));

vi.mock("@/lib/api/media", () => ({
  mediaApi: {
    requestUpload: mocks.requestUpload,
    uploadToSignedUrl: mocks.uploadToSignedUrl,
  },
}));

// O prepare reencoda imagem/vídeo com APIs que o jsdom não tem; aqui o arquivo preparado é o
// próprio arquivo — o que está sob prova é o estado concorrente, não a compressão.
vi.mock("@/lib/media-file-type", () => ({ normalizeImageType: async (f: File) => f }));
vi.mock("@/lib/compress-image", () => ({ compressImage: mocks.compressImage }));
vi.mock("@/lib/video-limit", () => ({
  MAX_VIDEO_BYTES: 10 * 1024 * 1024,
  checkVideoLimit: async () => ({ ok: true }),
  isVideoFile: () => false,
}));

const { ApiError } = await import("@/lib/api-client");
const { MediaTooLargeError, useMediaUpload } = await import("./use-media-upload");

function file(name: string): File {
  return new File(["x"], name, { type: "image/png" });
}

const bridge = { current: null as ReturnType<typeof useMediaUpload> | null };

function HookProbe(): React.JSX.Element {
  const u = useMediaUpload();
  bridge.current = u;
  return (
    <div
      data-status={u.status}
      data-progress={String(u.progress)}
      data-error={u.error ?? ""}
      data-transports={JSON.stringify(
        Object.fromEntries(
          Object.entries(u.transports).map(([id, item]) => [
            id,
            { phase: item.phase, retry: "onRetry" in item && item.onRetry !== undefined },
          ]),
        ),
      )}
    />
  );
}

async function mountState(): Promise<{
  root: Root;
  host: HTMLElement;
}> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<HookProbe />));
  const el = () => host.firstElementChild as HTMLElement;
  return {
    root,
    host,
    snapshot: () => ({
      status: el().dataset.status ?? "",
      progress: el().dataset.progress ?? "",
      error: el().dataset.error ?? "",
      transports: JSON.parse(el().dataset.transports ?? "{}") as Record<
        string,
        { phase: string; retry: boolean }
      >,
    }),
  };
}

describe("useMediaUpload com envios simultâneos", () => {
  it("o progresso acompanha os bytes do PUT e o cancelamento aborta o envio (#925)", async () => {
    mocks.requestUpload.mockResolvedValue({
      id: "m",
      cdnUrl: "https://cdn/m",
      uploadUrl: "https://s3/put",
      provider: "S3",
      uploadHeaders: {},
    });
    const captura: { onProgress?: (f: number) => void; signal?: AbortSignal } = {};
    mocks.uploadToSignedUrl.mockImplementationOnce(
      (
        _url: string,
        _f: File,
        _h: unknown,
        onProgress: (f: number) => void,
        signal: AbortSignal,
      ) => {
        captura.onProgress = onProgress;
        captura.signal = signal;
        return new Promise((_resolve, reject) => {
          captura.signal?.addEventListener("abort", () =>
            reject(new DOMException("x", "AbortError")),
          );
        });
      },
    );

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let envio!: Promise<unknown>;
    await act(async () => {
      envio = u.upload(file("grande.png"), "POST_IMAGE", "grande").catch(() => undefined);
    });

    // Bytes reais do PUT chegam ao estado (antes a barra só movia por arquivo concluído).
    await act(async () => captura.onProgress?.(0.4));
    expect(snapshot().progress).toBe("40");
    await act(async () => captura.onProgress?.(0.9));
    expect(snapshot().progress).toBe("90");

    // Cancelar aborta o signal que o uploadToSignedUrl recebeu e encerra com erro limpo.
    await act(async () => u.cancel());
    await act(async () => envio);
    expect(snapshot().status).toBe("error");
    expect(captura.signal?.aborted).toBe(true);
    root.unmount();
    host.remove();
  });

  it("só conclui quando o último envio em curso termina", async () => {
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const gateFirst = new Promise<void>((r) => (releaseFirst = r));
    const gateSecond = new Promise<void>((r) => (releaseSecond = r));
    mocks.requestUpload.mockResolvedValue({
      id: "m",
      cdnUrl: "https://cdn/m",
      uploadUrl: "https://s3/put",
      provider: "S3",
      uploadHeaders: {},
    });
    mocks.uploadToSignedUrl.mockImplementationOnce(() => gateFirst);
    mocks.uploadToSignedUrl.mockImplementationOnce(() => gateSecond);

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let first!: Promise<unknown>;
    await act(async () => {
      first = u.upload(file("a.png"), "POST_IMAGE", "a");
    });
    await act(async () => {
      u.upload(file("b.png"), "POST_IMAGE", "b");
    });

    expect(snapshot().status).toBe("uploading");
    await act(async () => {
      releaseFirst();
    });
    await act(async () => first);

    // O primeiro terminou, mas o segundo ainda está no ar: nada de "done".
    expect(snapshot().status).toBe("uploading");
    await act(async () => {
      releaseSecond();
    });
    await act(async () => {});
    expect(snapshot().status).toBe("done");
    root.unmount();
    host!.remove();
  });

  it("falha de um irmão não é apagada pelo sucesso do outro", async () => {
    let releaseFail!: () => void;
    let releaseOk!: () => void;
    const gateFail = new Promise<void>((_, reject) => {
      releaseFail = () => reject(new Error("rede caiu"));
    });
    const gateOk = new Promise<void>((r) => (releaseOk = r));
    mocks.requestUpload.mockResolvedValue({
      id: "m",
      cdnUrl: "https://cdn/m",
      uploadUrl: "https://s3/put",
      provider: "S3",
      uploadHeaders: {},
    });
    mocks.uploadToSignedUrl.mockImplementationOnce(() => gateFail);
    mocks.uploadToSignedUrl.mockImplementationOnce(() => gateOk);

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let failing!: Promise<unknown>;
    await act(async () => {
      failing = u.upload(file("ruim.png"), "POST_IMAGE", "ruim").catch(() => undefined);
    });
    await act(async () => {
      u.upload(file("bom.png"), "POST_IMAGE", "bom");
    });

    await act(async () => {
      releaseFail();
    });
    await act(async () => failing);

    // O quebrado falhou, mas o bom ainda está no ar: o erro só se firma quando o conjunto termina.
    expect(snapshot().status).toBe("uploading");
    await act(async () => {
      releaseOk();
    });
    await act(async () => {});

    expect(snapshot().status).toBe("error");
    expect(snapshot().error).toBe("rede caiu");
    root.unmount();
    host!.remove();
  });
});

describe("useMediaUpload por anexo (#1144)", () => {
  const pronto = () =>
    mocks.requestUpload.mockResolvedValue({
      id: "m",
      cdnUrl: "https://cdn/m",
      uploadUrl: "https://s3/put",
      provider: "S3",
      uploadHeaders: {},
    });

  it("cada anexo mostra o próprio envio, do `sending` ao `awaiting-response`", async () => {
    pronto();
    let liberar!: () => void;
    mocks.uploadToSignedUrl.mockImplementationOnce(
      () => new Promise<void>((resolve) => (liberar = resolve)),
    );

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let envio!: Promise<unknown>;
    await act(async () => {
      envio = u.upload(file("a.png"), "POST_IMAGE", "anexo-a");
    });

    expect(snapshot().transports["anexo-a"]).toEqual({ phase: "sending", retry: false });

    await act(async () => liberar());
    await act(async () => envio);
    expect(snapshot().transports["anexo-a"]).toEqual({ phase: "awaiting-response", retry: false });
    root.unmount();
    host.remove();
  });

  it("falha técnica deixa repetir, e a falha é só daquele anexo", async () => {
    pronto();
    let falhar!: () => void;
    mocks.uploadToSignedUrl
      .mockImplementationOnce(
        () => new Promise<void>((_, reject) => (falhar = () => reject(new Error("rede caiu")))),
      )
      .mockResolvedValueOnce(undefined);

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let envio!: Promise<unknown>;
    await act(async () => {
      envio = u.upload(file("a.png"), "POST_IMAGE", "anexo-a").catch(() => undefined);
    });
    await act(async () => falhar());
    await act(async () => envio);

    expect(snapshot().transports["anexo-a"]).toEqual({ phase: "failed", retry: true });

    // O tentar de novo roda o envio daquele anexo outra vez, com pedido novo ao servidor.
    await act(async () => {
      const falho = bridge.current!.transports["anexo-a"] as { onRetry?: () => void };
      expect(falho).toHaveProperty("onRetry");
      falho.onRetry?.();
    });
    expect(mocks.requestUpload).toHaveBeenCalledTimes(2);
    await act(async () => {});
    expect(snapshot().transports["anexo-a"]).toEqual({ phase: "awaiting-response", retry: false });
    root.unmount();
    host.remove();
  });

  it("recusa de conteúdo e cancelamento não oferecem tentar de novo", async () => {
    pronto();
    mocks.uploadToSignedUrl
      .mockRejectedValueOnce(new ApiError(422, "IMAGE_CONTENT_NOT_ALLOWED", "não aceita"))
      .mockImplementationOnce(
        (_url: string, _f: File, _h: unknown, _p: unknown, sinal: AbortSignal) =>
          new Promise<void>((_, reject) =>
            sinal.addEventListener("abort", () => reject(new DOMException("x", "AbortError"))),
          ),
      );

    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    let recusa!: Promise<unknown>;
    await act(async () => {
      recusa = u.upload(file("a.png"), "POST_IMAGE", "negado").catch(() => undefined);
    });
    await act(async () => recusa);
    expect(snapshot().transports.negado).toBeUndefined();

    let cancelado!: Promise<unknown>;
    await act(async () => {
      cancelado = u.upload(file("b.png"), "POST_IMAGE", "cancelado").catch(() => undefined);
    });
    expect(snapshot().transports.cancelado).toEqual({ phase: "sending", retry: false });
    await act(async () =>
      (bridge.current!.transports.cancelado as { onCancel?: () => void }).onCancel?.(),
    );
    await act(async () => cancelado);
    expect(snapshot().transports.cancelado).toBeUndefined();
    root.unmount();
    host.remove();
  });
});

describe("fases observáveis do envio", () => {
  it("avisa preparação, envio e revisão uma única vez, inclusive sem evento de progresso", async () => {
    mocks.requestUpload.mockResolvedValue({
      id: "m",
      cdnUrl: "https://cdn/m",
      uploadUrl: "https://s3/put",
      provider: "S3",
      uploadHeaders: {},
    });
    mocks.uploadToSignedUrl.mockResolvedValue(undefined);
    const fases: string[] = [];
    const { root, host } = await mountState();
    const u = bridge.current!;

    let envio!: Promise<unknown>;
    await act(async () => {
      envio = u.upload(file("fases.png"), "POST_IMAGE", "fases", (fase) => fases.push(fase));
    });
    await act(async () => envio);

    expect(fases).toEqual(["preparing", "uploading", "reviewing"]);
    root.unmount();
    host.remove();
  });
});

describe("recusa por tamanho antes do envio", () => {
  it("diz o teto e o nome do arquivo, sem pedir ao servidor e sem oferecer tentar de novo", async () => {
    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    const enorme = new File([new Uint8Array(1)], "enorme.png", { type: "image/png" });
    Object.defineProperty(enorme, "size", { value: 600 * 1024 * 1024 });
    mocks.requestUpload.mockClear();

    let envio!: Promise<unknown>;
    await act(async () => {
      envio = u.upload(enorme, "POST_IMAGE", "enorme").catch(() => undefined);
    });
    await act(async () => envio);

    expect(mocks.requestUpload).not.toHaveBeenCalled();
    expect(snapshot().error).toBe(
      'O arquivo "enorme.png" tem mais de 500MB. O limite por arquivo é 500MB.',
    );
    // Nada de "tentar" numa recusa que se repetiria igual.
    expect(snapshot().transports.enorme).toBeUndefined();
    root.unmount();
    host.remove();
  });

  it("a recusa continua sem tentar de novo quando a compressão troca o arquivo por outro nome", async () => {
    const { root, host, snapshot } = await mountState();
    const u = bridge.current!;
    // A compressão encolhe (senão o prepare fica com o bruto) e troca o nome: o case é o casamento
    // da mensagem do bruto com a do preparado, que a recusa tipada dispensa.
    const blob = new File([new Uint8Array(1)], "blob", { type: "image/png" });
    Object.defineProperty(blob, "size", { value: 600 * 1024 * 1024 });
    mocks.compressImage.mockImplementationOnce(async () => blob);
    const enorme = new File([new Uint8Array(1)], "enorme.png", { type: "image/png" });
    Object.defineProperty(enorme, "size", { value: 700 * 1024 * 1024 });
    mocks.requestUpload.mockClear();

    let caught: unknown;
    await act(async () => {
      caught = await u.upload(enorme, "POST_IMAGE", "enorme").catch((e: unknown) => e);
    });

    expect(caught).toBeInstanceOf(MediaTooLargeError);
    expect(caught instanceof Error && caught.message).toBe(
      'O arquivo "blob" tem mais de 500MB. O limite por arquivo é 500MB.',
    );
    expect(mocks.requestUpload).not.toHaveBeenCalled();
    expect(snapshot().transports.enorme).toBeUndefined();
    root.unmount();
    host.remove();
  });
});
