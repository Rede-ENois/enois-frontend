import { useEffect, useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ReportReason } from "@/types/application/report/report-reason";
import type { CallCaptureState } from "@/types/components/calls/call-capture-state";
import type { CallReportDialogProps } from "@/types/components/calls/call-report-dialog-props";
import {
  type CallReportValues,
  CallReportDialog as DsCallReportDialog,
} from "@rede-enois/design-system/domain";
import { useToast } from "@rede-enois/design-system/ui";

import { REPORT_REASONS, callsApi } from "@/lib/api";
import { ApiError, randomUUID } from "@/lib/api-client";
import { captureCallFrame, captureToFile } from "@/lib/calls/call-capture";
import { useMediaUpload } from "@/lib/use-media-upload";

const MAX_DESCRIPTION = 1200;

const REASON_OPTIONS = REPORT_REASONS.map((value) => ({
  value,
  label: texts.myReports.reason[value] ?? value,
}));

/**
 * Denúncia de chamada: escolhe quem, diz o motivo e o que aconteceu, e manda junto uma captura do
 * que está na tela AGORA.
 *
 * A foto é pedida no instante em que o diálogo abre — é o "print do momento da denúncia". A mídia
 * P2P vive no próprio navegador, então um canvas local tira a foto das faixas de vídeo recebidas.
 * Sem imagem legível a denúncia segue só com o relato, e a tela diz isso em vez de fingir que
 * capturou.
 */
export function CallReportDialog({
  callId,
  participants,
  open,
  onOpenChange,
  defaultReportedUserId = null,
}: CallReportDialogProps) {
  const { toast } = useToast();
  const upload = useMediaUpload();
  const [capture, setCapture] = useState<CallCaptureState>({ status: "pending" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const participantsRef = useRef(participants);

  const reportable = useQuery({
    queryKey: ["calls", callId, "reportable"],
    queryFn: () => callsApi.reportable(callId),
    enabled: open,
  });

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  // Cada abertura é uma denúncia nova: tira a foto do instante atual e limpa o erro anterior.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setCapture({ status: "pending" });

    let alive = true;
    void captureCallFrame(participantsRef.current).then((dataUrl) => {
      if (!alive) return;
      setCapture(dataUrl ? { status: "ready", dataUrl } : { status: "missing" });
    });
    return () => {
      alive = false;
    };
  }, [open, callId]);

  const send = async (values: CallReportValues) => {
    const reason = REPORT_REASONS.find((item) => item === values.reason) as
      ReportReason | undefined;
    if (!reason) {
      setError(texts.calls.report.error);
      return;
    }
    setSending(true);
    setError(null);
    try {
      let mediaId: string | null = null;
      if (capture.status === "ready") {
        const file = captureToFile(capture.dataUrl);
        if (file) {
          // A captura é prova para a moderação: sobe com propósito próprio e não é publicada.
          const uploaded = await upload.upload(file, "REPORT_CAPTURE", randomUUID());
          mediaId = uploaded.mediaId;
        }
      }
      await callsApi.report(callId, {
        reportedUserId: values.reportedUserId,
        reason,
        description: values.description.trim(),
        mediaId,
      });
      onOpenChange(false);
      toast(texts.calls.report.success, "success");
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : undefined;
      if (code === "ALREADY_REPORTED") {
        setError(texts.calls.report.alreadyReported);
      } else if (code === "NOT_IN_CALL") {
        setError(texts.calls.report.notInCall);
      } else if (code === "DESCRIPTION_TOO_LONG") {
        setError(texts.calls.report.tooLong);
      } else {
        setError(texts.calls.report.error);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <DsCallReportDialog
      open={open}
      onOpenChange={onOpenChange}
      people={(reportable.data ?? []).map((person) => ({
        userId: person.userId,
        displayName: person.displayName,
      }))}
      reasons={REASON_OPTIONS}
      defaultReportedUserId={defaultReportedUserId}
      loadingPeople={reportable.isLoading}
      captureDataUrl={capture.status === "ready" ? capture.dataUrl : null}
      capturePending={capture.status === "pending"}
      pending={sending}
      error={error}
      maxDescriptionLength={MAX_DESCRIPTION}
      onSubmit={(values) => void send(values)}
    />
  );
}
