import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { BrowserAdminRow } from "@/types/application/network/browser-admin-row";
import type { BrowserModerationConfirmation } from "@/types/components/moderation/browser-confirmation";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Label,
  LoadingState,
  useToast,
} from "@rede-enois/design-system/ui";
import { Ban, Laptop, RefreshCw, RotateCcw, ShieldAlert } from "lucide-react";

import { ApiError, adminNetworkApi } from "@/lib/api";
import { dataHora } from "@/lib/date/format";

import { SettingsCard } from "./settings-shell";

const LIST_KEY = ["admin", "network", "browsers"];
const DISCOVERABLE_KEY = ["admin", "network", "browsers", "discoverable"];

const MAX_HOURS = 720;

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function lastSeenLabel(value: string | null): string {
  if (!value) return texts.moderator.browsers.neverSeen;
  const formatted = dataHora(value);
  return formatted
    ? texts.moderator.browsers.lastSeen(formatted)
    : texts.moderator.browsers.neverSeen;
}

function availabilityVariant(
  availability: BrowserAdminRow["availability"],
): "default" | "secondary" | "outline" | "destructive" {
  switch (availability) {
    case "ACTIVE":
      return "default";
    case "BACKGROUND":
      return "secondary";
    case "REVOKED":
      return "destructive";
    default:
      return "outline";
  }
}

/**
 * Moderação de navegadores voluntários (nós BROWSER), separada da moderação de servidores.
 *
 * <p>A lista mostra disponibilidade classificada (o que o Control Plane sabe agora) sem expor
 * chave nem credencial; suspender, retomar e colocar em quarentena passam pelas rotas próprias
 * `/admin/network/browsers`.</p>
 */
export function BrowserNodesSection() {
  const copy = texts.moderator.browsers;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [confirmation, setConfirmation] = useState<BrowserModerationConfirmation | null>(null);
  const [quarantineTarget, setQuarantineTarget] = useState<BrowserAdminRow | null>(null);
  const [reason, setReason] = useState("");
  const [hours, setHours] = useState("24");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: LIST_KEY,
    queryFn: () => adminNetworkApi.browsers(),
    retry: false,
  });

  const discoverable = useQuery({
    queryKey: DISCOVERABLE_KEY,
    queryFn: () => adminNetworkApi.discoverableBrowsers(),
    retry: false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    void queryClient.invalidateQueries({ queryKey: DISCOVERABLE_KEY });
  };

  const failDialog = (error: unknown) => {
    setDialogError(errorMessage(error, copy.actionError));
  };

  const suspend = useMutation({
    mutationFn: (nodeId: string) => adminNetworkApi.suspendBrowser(nodeId),
    onSuccess: () => {
      setConfirmation(null);
      setDialogError(null);
      toast(copy.suspended, "success");
      refresh();
    },
    onError: failDialog,
  });

  const resume = useMutation({
    mutationFn: (nodeId: string) => adminNetworkApi.resumeBrowser(nodeId),
    onSuccess: () => {
      setConfirmation(null);
      setDialogError(null);
      toast(copy.resumed, "success");
      refresh();
    },
    onError: failDialog,
  });

  const quarantine = useMutation({
    mutationFn: (input: { nodeId: string; reason: string; until: string }) =>
      adminNetworkApi.quarantineBrowser(input.nodeId, {
        reason: input.reason,
        until: input.until,
      }),
    onSuccess: () => {
      setQuarantineTarget(null);
      setDialogError(null);
      setReason("");
      setHours("24");
      toast(copy.quarantined, "success");
      refresh();
    },
    onError: failDialog,
  });

  const openQuarantine = (row: BrowserAdminRow) => {
    setQuarantineTarget(row);
    setReason("");
    setHours("24");
    setDialogError(null);
  };

  const submitQuarantine = () => {
    if (!quarantineTarget) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setDialogError(copy.reasonRequired);
      return;
    }
    const parsedHours = Number(hours);
    if (!Number.isFinite(parsedHours) || parsedHours < 1 || parsedHours > MAX_HOURS) {
      setDialogError(copy.hoursInvalid);
      return;
    }
    setDialogError(null);
    quarantine.mutate({
      nodeId: quarantineTarget.nodeId,
      reason: trimmed,
      until: new Date(Date.now() + parsedHours * 3_600_000).toISOString(),
    });
  };

  const anyPending = suspend.isPending || resume.isPending || quarantine.isPending;
  const rows = list.data ?? [];
  const discoverableRows = discoverable.data ?? [];
  const confirmPending = confirmation?.kind === "resume" ? resume.isPending : suspend.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text-strong">{copy.title}</h2>

          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-text-subtle">
            {copy.description}
          </p>
        </div>

        <Button
          variant="outline"
          className="w-auto rounded-full"
          disabled={list.isFetching || anyPending}
          onClick={() => void list.refetch()}
        >
          <RefreshCw className={list.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} aria-hidden />
          {copy.refresh}
        </Button>
      </div>

      <SettingsCard>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Laptop className="h-5 w-5 shrink-0 text-primary" aria-hidden />

          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-text-strong">{copy.discoverableTitle}</p>

            <p className="text-xs leading-relaxed text-text-subtle">{copy.discoverableHint}</p>
          </div>

          <Badge variant="secondary">{copy.discoverableCount(discoverableRows.length)}</Badge>
        </div>
      </SettingsCard>

      {list.isLoading && rows.length === 0 ? (
        <LoadingState />
      ) : list.isError && rows.length === 0 ? (
        <EmptyState icon={ShieldAlert} title={copy.error}>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={() => void list.refetch()}
          >
            {copy.retry}
          </Button>
        </EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState icon={Laptop} title={copy.empty} />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const canResume = row.status === "SUSPENDED";
            const canSuspend =
              row.status !== "SUSPENDED" &&
              row.status !== "QUARANTINED" &&
              row.status !== "REVOKED";
            const canQuarantine = row.status !== "REVOKED";
            return (
              <li key={row.nodeId}>
                <SettingsCard>
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-text-strong">
                          {row.displayName}
                        </p>

                        <p className="text-xs text-text-subtle">
                          {texts.moderator.browsers.owner(row.ownerUserId)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={availabilityVariant(row.availability)}>
                          {copy.availability[row.availability]}
                        </Badge>

                        <Badge variant="outline">{copy.status[row.status]}</Badge>
                      </div>
                    </div>

                    <dl className="grid gap-2 text-xs text-text-subtle sm:grid-cols-3">
                      <div className="min-w-0">
                        <dt className="sr-only">{copy.availability[row.availability]}</dt>

                        <dd>{lastSeenLabel(row.lastSeenAt)}</dd>
                      </div>
                      {row.runtimeVersion ? (
                        <div className="min-w-0">
                          <dd>{copy.runtime(row.runtimeVersion)}</dd>
                        </div>
                      ) : null}
                      {row.region ? (
                        <div className="min-w-0">
                          <dd>{copy.region(row.region)}</dd>
                        </div>
                      ) : null}
                    </dl>

                    {canSuspend || canResume || canQuarantine ? (
                      <div className="flex flex-wrap gap-2">
                        {canSuspend ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-auto rounded-full"
                            disabled={anyPending}
                            onClick={() => {
                              setDialogError(null);
                              setConfirmation({ kind: "suspend", row });
                            }}
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden />
                            {copy.suspend}
                          </Button>
                        ) : null}
                        {canResume ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-auto rounded-full"
                            disabled={anyPending}
                            onClick={() => {
                              setDialogError(null);
                              setConfirmation({ kind: "resume", row });
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                            {copy.resume}
                          </Button>
                        ) : null}
                        {canQuarantine ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            className="w-auto rounded-full"
                            disabled={anyPending}
                            onClick={() => openQuarantine(row)}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                            {copy.quarantine}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </SettingsCard>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmation(null);
            setDialogError(null);
          }
        }}
        title={confirmation?.kind === "resume" ? copy.resumeTitle : copy.suspendTitle}
        description={
          confirmation
            ? confirmation.kind === "resume"
              ? copy.resumeBody(confirmation.row.displayName)
              : copy.suspendBody(confirmation.row.displayName)
            : ""
        }
        confirmLabel={copy.confirm}
        cancelLabel={copy.cancel}
        destructive={confirmation?.kind === "suspend"}
        pending={confirmPending}
        error={dialogError}
        onConfirm={() => {
          if (!confirmation) return;
          if (confirmation.kind === "resume") {
            resume.mutate(confirmation.row.nodeId);
          } else {
            suspend.mutate(confirmation.row.nodeId);
          }
        }}
      />

      <Dialog
        open={quarantineTarget !== null}
        onOpenChange={(open) => {
          if (!open && !quarantine.isPending) {
            setQuarantineTarget(null);
            setDialogError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{copy.quarantineTitle}</DialogTitle>

            <DialogDescription className="break-words">
              {quarantineTarget ? copy.quarantineBody(quarantineTarget.displayName) : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="browser-quarantine-reason">{copy.reasonLabel}</Label>

              <Input
                id="browser-quarantine-reason"
                value={reason}
                maxLength={200}
                placeholder={copy.reasonPlaceholder}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="browser-quarantine-hours">{copy.hoursLabel}</Label>

              <Input
                id="browser-quarantine-hours"
                type="number"
                min={1}
                max={MAX_HOURS}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
              />

              <p className="text-xs text-text-subtle">{copy.hoursHint}</p>
            </div>
          </div>

          {dialogError ? (
            <p role="alert" className="text-sm text-destructive">
              {dialogError}
            </p>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={quarantine.isPending}
              onClick={() => {
                setQuarantineTarget(null);
                setDialogError(null);
              }}
            >
              {copy.cancel}
            </Button>

            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={quarantine.isPending}
              onClick={submitQuarantine}
            >
              {copy.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
