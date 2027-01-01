// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api-client";

const mocks = vi.hoisted(() => ({
  reportable: vi.fn(),
  report: vi.fn(),
  upload: vi.fn(),
  capture: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  REPORT_REASONS: ["HARASSMENT", "SPAM", "OTHER"],
  callsApi: { reportable: mocks.reportable, report: mocks.report },
}));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({ upload: mocks.upload, status: "idle", progress: 0 }),
}));
vi.mock("@/lib/calls/call-capture", () => ({
  captureCallFrame: mocks.capture,
  captureToFile: () => new File(["x"], "captura-da-chamada.jpg", { type: "image/jpeg" }),
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@rede-enois/design-system/domain", () => ({
  CallReportDialog: (props: {
    open: boolean;
    people: Array<{ userId: string; displayName: string }>;
    reasons: Array<{ value: string; label: string }>;
    defaultReportedUserId?: string | null;
    loadingPeople?: boolean;
    captureDataUrl?: string | null;
    capturePending?: boolean;
    pending?: boolean;
    error?: string | null;
    onSubmit: (values: { reportedUserId: string; reason: string; description: string }) => void;
  }) => {
    if (!props.open) return null;
    return (
      <div data-testid="ds-report">
        {props.people.map((person) => (
          <span key={person.userId}>{person.displayName}</span>
        ))}

        {props.capturePending ? (
          <span>capturando</span>
        ) : props.captureDataUrl ? (
          <img src={props.captureDataUrl} alt={texts.calls.report.captureAlt} />
        ) : (
          <span>sem-captura</span>
        )}

        {props.error ? <p role="alert">{props.error}</p> : null}

        <button
          type="button"
          disabled={Boolean(props.pending || props.capturePending || props.people.length === 0)}
          onClick={() =>
            props.onSubmit({
              reportedUserId: props.defaultReportedUserId ?? props.people[0]?.userId ?? "",
              reason: props.reasons[0]?.value ?? "",
              description: "  o que houve  ",
            })
          }
        >
          Enviar denúncia
        </button>
      </div>
    );
  },
}));

const { CallReportDialog } = await import("./call-report-dialog");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PARTICIPANTS = [
  { userId: "user_a", displayName: "Ana", isLocal: true },
  { userId: "user_b", displayName: "Bia", isLocal: false },
];

describe("denúncia de chamada", () => {
  let host: HTMLDivElement;
  let root: Root;
  let client: QueryClient;
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  const onOpenChange = vi.fn();
  const button = (text: string) =>
    [...host.querySelectorAll("button")].find((item) => item.textContent === text)!;

  const render = async (open = true, defaultReportedUserId: string | null = null) => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <CallReportDialog
            callId="call_1"
            participants={PARTICIPANTS}
            open={open}
            onOpenChange={onOpenChange}
            defaultReportedUserId={defaultReportedUserId}
          />
        </QueryClientProvider>,
      ),
    );
    await settle();
  };

  beforeEach(() => {
    onOpenChange.mockReset();
    mocks.reportable.mockResolvedValue([
      { userId: "user_b", displayName: "Bia" },
      { userId: "user_c", displayName: "Caio" },
    ]);
    mocks.report.mockResolvedValue({ id: "report_1", status: "PENDING" });
    mocks.upload.mockResolvedValue({ mediaId: "media_1", cdnUrl: "https://cdn/x.jpg" });
    mocks.capture.mockResolvedValue("data:image/jpeg;base64,AAAA");
    host = document.createElement("div");
    document.body.append(host);
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("mostra quem estava na chamada e a captura do momento", async () => {
    await render();
    expect(host.textContent).toContain("Bia");
    expect(host.textContent).toContain("Caio");
    expect(host.querySelector("img")?.getAttribute("src")).toBe("data:image/jpeg;base64,AAAA");
  });

  it("envia a captura como prova e a denúncia com quem foi apontado", async () => {
    await render();
    await act(async () => button("Enviar denúncia").click());
    await settle();

    expect(mocks.upload).toHaveBeenCalledWith(
      expect.any(File),
      "REPORT_CAPTURE",
      expect.any(String),
    );
    expect(mocks.report).toHaveBeenCalledWith("call_1", {
      reportedUserId: "user_b",
      reason: "HARASSMENT",
      description: "o que houve",
      mediaId: "media_1",
    });
    expect(mocks.toast).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sala sem imagem legível manda a denúncia só com o relato", async () => {
    mocks.capture.mockResolvedValue(null);
    await render();
    expect(host.textContent).toContain("sem-captura");

    await act(async () => button("Enviar denúncia").click());
    await settle();

    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.report).toHaveBeenCalledWith("call_1", expect.objectContaining({ mediaId: null }));
  });

  it("ninguém além de quem denuncia na sala: não há quem apontar", async () => {
    mocks.reportable.mockResolvedValue([]);
    await render();
    expect(button("Enviar denúncia").disabled).toBe(true);
  });

  it("mantém o diálogo aberto e explica quando já denunciou a pessoa", async () => {
    mocks.report.mockRejectedValueOnce(
      new ApiError(409, "ALREADY_REPORTED", "Você já denunciou esta pessoa nesta chamada."),
    );
    await render();

    await act(async () => button("Enviar denúncia").click());
    await settle();

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      texts.calls.report.alreadyReported,
    );
  });
});
