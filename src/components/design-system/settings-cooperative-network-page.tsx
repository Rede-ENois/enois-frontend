import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  DEFAULT_BROWSER_LIMITS,
  MAX_BANDWIDTH_MBPS,
  MAX_STORAGE_MB,
} from "@/modules/cooperative-network/runtime/browser-node-runtime";
import type { BrowserNodeRuntime } from "@/modules/cooperative-network/runtime/browser-node-runtime";
import { getCooperativeNetworkRuntime } from "@/modules/cooperative-network/runtime/cooperative-network-runtime";
import { texts } from "@/texts";
import type { BrowserCapabilities } from "@/types/application/cooperative-network/browser-capabilities";
import type { BrowserConsumedPermission } from "@/types/application/cooperative-network/browser-consumed-permission";
import type { BrowserNode } from "@/types/application/cooperative-network/browser-node";
import type { BrowserNodeLimits } from "@/types/application/cooperative-network/browser-node-limits";
import type { BrowserPermission } from "@/types/application/cooperative-network/browser-permission";
import type { BrowserPermissionScope } from "@/types/application/cooperative-network/browser-permission-scope";
import type { BrowserRuntimePhase } from "@/types/application/cooperative-network/browser-runtime-phase";
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  Label,
  LoadingState,
  useToast,
} from "@rede-enois/design-system/ui";
import { Activity, HardDrive, Laptop, Network, ShieldAlert, Trash2 } from "lucide-react";

import { useCurrentUser } from "@/lib/current-user";
import { dataHora } from "@/lib/date/format";

import {
  SettingsCard,
  SettingsList,
  SettingsPageHeader,
  SettingsSection,
  SettingsToggleRow,
} from "./settings-shell";

const CAPABILITY_KEYS: (keyof BrowserCapabilities)[] = [
  "webCrypto",
  "indexedDb",
  "opfs",
  "webRtc",
  "webWorker",
  "wasm",
];

function formatDateTime(value: string | null): string | null {
  if (!value) return null;
  return dataHora(value) || value;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function phaseBadgeVariant(phase: BrowserRuntimePhase) {
  if (phase === "active") return "default" as const;
  if (phase === "revoked" || phase === "error") return "destructive" as const;
  if (phase === "unsupported" || phase === "inactive") return "outline" as const;
  return "secondary" as const;
}

/**
 * "Rede cooperativa": consentimento explícito para este navegador participar da rede como nó
 * BROWSER. Nada é registrado ao abrir a tela — o runtime só carrega o estado local e, se a
 * pessoa já tiver ativado antes, retoma o heartbeat enquanto a aba estiver visível. A página
 * mostra o que o Control Plane sabe, os limites/consentimentos editáveis, o estado/contadores do
 * executor local e a lista de dispositivos da conta com revogação confirmada.
 */
export function SettingsCooperativeNetworkPage({
  runtime: providedRuntime,
  ownerUserId: providedOwnerUserId,
}: {
  runtime?: BrowserNodeRuntime;
  ownerUserId?: string;
} = {}) {
  const copy = texts.settings.cooperative;
  const { data: profile } = useCurrentUser();
  const ownerUserId = providedOwnerUserId ?? profile?.id ?? null;
  const runtime = providedRuntime ?? getCooperativeNetworkRuntime();
  const snapshot = useSyncExternalStore(
    runtime.subscribe,
    runtime.getSnapshot,
    runtime.getSnapshot,
  );
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const supported = runtime.isSupported();

  const [displayName, setDisplayName] = useState("");
  const [limits, setLimits] = useState<BrowserNodeLimits>(DEFAULT_BROWSER_LIMITS);
  const syncedKey = useRef<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<BrowserNode | null>(null);

  useEffect(() => {
    if (!ownerUserId) return;
    void runtime.bootstrap(ownerUserId);
    // O runtime único é mantido vivo pelo ponto de montagem global enquanto houver sessão; só o
    // runtime injetado (testes/telas isoladas) é suspenso quando esta tela sai.
    return () => {
      if (providedRuntime) runtime.suspend();
    };
  }, [providedRuntime, runtime, ownerUserId]);

  const syncKey = `${snapshot.ownerUserId ?? ""}|${snapshot.nodeId ?? ""}|${snapshot.phase}`;
  useEffect(() => {
    if (snapshot.phase === "initializing" || snapshot.phase === "activating") return;
    if (syncedKey.current === syncKey) return;
    syncedKey.current = syncKey;
    setDisplayName(snapshot.displayName ?? "");
    setLimits(snapshot.limits ?? DEFAULT_BROWSER_LIMITS);
  }, [syncKey, snapshot.phase, snapshot.displayName, snapshot.limits]);

  const devices = useQuery({
    queryKey: ["cooperative-browser-nodes", ownerUserId],
    queryFn: () => runtime.listDevices(),
    enabled: Boolean(ownerUserId) && supported,
    retry: false,
  });

  const invalidateDevices = () =>
    queryClient.invalidateQueries({ queryKey: ["cooperative-browser-nodes"] });

  const activation = useMutation({
    mutationFn: () => {
      if (!ownerUserId) throw new Error(copy.genericError);
      return runtime.activate(ownerUserId, { displayName, limits });
    },
    onSuccess: async () => {
      await invalidateDevices();
      toast(copy.activationSuccess, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.activateError), "error"),
  });

  const saveLimits = useMutation({
    mutationFn: () => {
      if (!ownerUserId) throw new Error(copy.genericError);
      return runtime.updateLimits(ownerUserId, limits);
    },
    onSuccess: async () => {
      await invalidateDevices();
      toast(copy.limitsSaved, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.saveError), "error"),
  });

  const deactivation = useMutation({
    mutationFn: async () => {
      if (!ownerUserId) return;
      await runtime.deactivate(ownerUserId);
    },
    onSuccess: async () => {
      await invalidateDevices();
      toast(copy.deactivated, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.deactivateError), "error"),
  });

  const discard = useMutation({
    mutationFn: async () => {
      if (!ownerUserId) return;
      await runtime.discardLocal(ownerUserId);
    },
    onSuccess: async () => {
      await invalidateDevices();
      toast(copy.discardSuccess, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.discardError), "error"),
  });

  const revocation = useMutation({
    mutationFn: (nodeId: string) => {
      if (!ownerUserId) throw new Error(copy.genericError);
      return runtime.revoke(ownerUserId, nodeId);
    },
    onSuccess: async () => {
      setConfirmTarget(null);
      await invalidateDevices();
      toast(copy.revokedSuccess, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.revokeError), "error"),
  });

  const revoked = snapshot.phase === "revoked" || snapshot.serverStatus === "REVOKED";
  const isActive = snapshot.phase === "active" && !revoked;

  const permissionsQuery = useQuery({
    queryKey: ["cooperative-browser-permissions", snapshot.nodeId],
    queryFn: () => runtime.myPermissions(),
    enabled: Boolean(ownerUserId) && Boolean(snapshot.nodeId) && !revoked && isActive,
    retry: false,
  });

  const grantScopeMutation = useMutation({
    mutationFn: async (scope: BrowserPermissionScope) => {
      if (!snapshot.nodeId) throw new Error(copy.genericError);
      return runtime.grantPermission(snapshot.nodeId, scope, 300);
    },
    onSuccess: async () => {
      await permissionsQuery.refetch();
      toast(copy.grantSuccess, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.grantError), "error"),
  });

  const revokePermissionMutation = useMutation({
    mutationFn: (permissionId: string) => {
      if (!snapshot.nodeId) throw new Error(copy.genericError);
      return runtime.revokePermission(snapshot.nodeId, permissionId);
    },
    onSuccess: async () => {
      await permissionsQuery.refetch();
      toast(copy.revokePermissionSuccess, "success");
    },
    onError: (error: unknown) => toast(messageOf(error, copy.revokePermissionError), "error"),
  });

  const busy =
    activation.isPending ||
    saveLimits.isPending ||
    deactivation.isPending ||
    discard.isPending ||
    revocation.isPending ||
    grantScopeMutation.isPending ||
    revokePermissionMutation.isPending;
  const credentialExpiresAt = formatDateTime(snapshot.credentialExpiresAt);
  const lastHeartbeatAt = formatDateTime(snapshot.lastHeartbeatAt);

  return (
    <div className="space-y-8">
      <SettingsPageHeader icon={Network} title={copy.title} description={copy.description} />

      {!ownerUserId || snapshot.phase === "initializing" ? (
        <SettingsCard className="p-6">
          <LoadingState />
        </SettingsCard>
      ) : snapshot.phase === "unsupported" || !supported ? (
        <SettingsCard className="space-y-2 p-5">
          <h2 className="text-base font-semibold text-text-strong">{copy.unsupportedTitle}</h2>

          <p className="text-sm leading-relaxed text-text-subtle">{copy.unsupportedBody}</p>
        </SettingsCard>
      ) : (
        <>
          <SettingsSection icon={Laptop} title={copy.stateTitle} description={copy.stateHint}>
            <SettingsCard className="space-y-4 p-4">
              <p className="text-sm leading-relaxed text-text-subtle">{copy.optInNote}</p>

              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.phaseLabel}
                  </dt>

                  <dd className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-text-strong">
                    <Badge variant={phaseBadgeVariant(snapshot.phase)}>
                      {copy.phase[snapshot.phase]}
                    </Badge>

                    {snapshot.serverStatus ? (
                      <Badge
                        variant={
                          snapshot.serverStatus === "REVOKED"
                            ? "destructive"
                            : snapshot.serverStatus === "ACTIVE"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {copy.serverStatusLabel}: {copy.serverStatus[snapshot.serverStatus]}
                      </Badge>
                    ) : null}
                  </dd>
                </div>

                {snapshot.displayName ? (
                  <div className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                      {copy.displayNameLabel}
                    </dt>

                    <dd className="mt-1.5 break-words text-sm text-text-strong">
                      {snapshot.displayName}
                    </dd>
                  </div>
                ) : null}

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.nodeIdLabel}
                  </dt>

                  <dd className="mt-1.5 break-all font-mono text-xs text-text-strong">
                    {snapshot.nodeId ?? copy.none}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.thumbprintLabel}
                  </dt>

                  <dd className="mt-1.5 break-all font-mono text-xs text-text-strong">
                    {snapshot.thumbprint ?? copy.none}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.credentialLabel}
                  </dt>

                  <dd className="mt-1.5 text-sm text-text-strong">
                    {credentialExpiresAt ?? copy.none}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.lastHeartbeatLabel}
                  </dt>

                  <dd className="mt-1.5 text-sm text-text-strong">
                    {lastHeartbeatAt ?? copy.none}
                  </dd>
                </div>
              </dl>

              {snapshot.phase === "inactive" && !snapshot.nodeId ? (
                <p className="text-sm text-text-subtle">{copy.notRegistered}</p>
              ) : null}

              {snapshot.errorCode && !revoked ? (
                <p role="alert" className="text-sm text-destructive">
                  {copy.errorNotice(snapshot.errorCode)}
                </p>
              ) : null}

              {revoked ? (
                <div className="space-y-3 rounded-xl border border-destructive/30 p-3">
                  <p role="alert" className="text-sm leading-relaxed text-text-strong">
                    {copy.revokedNotice}
                  </p>

                  {snapshot.nodeId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-auto rounded-full"
                      disabled={busy}
                      onClick={() => discard.mutate()}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden />

                      <span>{copy.discardLocal}</span>
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                  {copy.capabilitiesTitle}
                </p>

                <ul className="flex flex-wrap gap-2">
                  {CAPABILITY_KEYS.map((key) => {
                    const available = Boolean(snapshot.capabilities?.[key]);
                    return (
                      <li key={key}>
                        <Badge variant={available ? "secondary" : "outline"}>
                          {copy.capabilities[key]}: {available ? copy.available : copy.unavailable}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </SettingsCard>
          </SettingsSection>

          {!revoked ? (
            <SettingsSection title={copy.participationTitle} description={copy.participationHint}>
              <SettingsCard>
                <SettingsList>
                  {!snapshot.nodeId ? (
                    <div className="space-y-1.5 px-4 py-4">
                      <Label htmlFor="cooperative-display-name">{copy.displayNameLabel}</Label>

                      <Input
                        id="cooperative-display-name"
                        value={displayName}
                        maxLength={120}
                        placeholder={copy.displayNamePlaceholder}
                        disabled={busy}
                        onChange={(event) => setDisplayName(event.target.value)}
                      />

                      <p className="text-xs leading-relaxed text-text-subtle">
                        {copy.displayNameHint}
                      </p>
                    </div>
                  ) : null}

                  <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="cooperative-storage-mb">{copy.storageLabel}</Label>

                      <Input
                        id="cooperative-storage-mb"
                        type="number"
                        min={0}
                        max={MAX_STORAGE_MB}
                        step={1}
                        value={limits.storageMb}
                        disabled={busy}
                        onChange={(event) =>
                          setLimits((current) => ({
                            ...current,
                            storageMb: Number(event.target.value),
                          }))
                        }
                      />

                      <p className="text-xs leading-relaxed text-text-subtle">
                        {copy.storageLimitHint}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="cooperative-bandwidth-mbps">{copy.bandwidthLabel}</Label>

                      <Input
                        id="cooperative-bandwidth-mbps"
                        type="number"
                        min={0}
                        max={MAX_BANDWIDTH_MBPS}
                        step={1}
                        value={limits.bandwidthMbps}
                        disabled={busy}
                        onChange={(event) =>
                          setLimits((current) => ({
                            ...current,
                            bandwidthMbps: Number(event.target.value),
                          }))
                        }
                      />

                      <p className="text-xs leading-relaxed text-text-subtle">
                        {copy.bandwidthLimitHint}
                      </p>
                    </div>
                  </div>

                  <SettingsToggleRow
                    title={copy.storageToggle}
                    hint={copy.storageHint}
                    checked={limits.storageEnabled}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      setLimits((current) => ({ ...current, storageEnabled: checked }))
                    }
                  />
                  <SettingsToggleRow
                    title={copy.processingToggle}
                    hint={copy.processingHint}
                    checked={limits.processingEnabled}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      setLimits((current) => ({ ...current, processingEnabled: checked }))
                    }
                  />

                  <div className="space-y-2 px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {isActive ? (
                        <>
                          <Button
                            className="w-auto rounded-full"
                            disabled={busy}
                            onClick={() => saveLimits.mutate()}
                          >
                            {saveLimits.isPending ? copy.savingLimits : copy.saveLimits}
                          </Button>

                          <Button
                            variant="outline"
                            className="w-auto rounded-full"
                            disabled={busy}
                            onClick={() => deactivation.mutate()}
                          >
                            {deactivation.isPending ? copy.deactivating : copy.deactivate}
                          </Button>
                        </>
                      ) : (
                        <Button
                          className="w-auto rounded-full"
                          disabled={busy}
                          onClick={() => activation.mutate()}
                        >
                          {activation.isPending ? copy.activating : copy.activate}
                        </Button>
                      )}
                    </div>

                    {isActive ? (
                      <p className="text-xs leading-relaxed text-text-subtle">
                        {copy.deactivateHint}
                      </p>
                    ) : null}
                  </div>
                </SettingsList>
              </SettingsCard>
            </SettingsSection>
          ) : null}

          <SettingsSection
            icon={Activity}
            title={copy.contributionTitle}
            description={copy.contributionHint}
          >
            <SettingsCard className="space-y-4 p-4">
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.tasksDoneLabel}
                  </dt>

                  <dd className="mt-1 text-lg font-semibold text-text-strong">
                    {snapshot.execution.completed}
                  </dd>

                  {snapshot.execution.completed === 0 ? (
                    <p className="text-xs text-text-subtle">{copy.zeroTasks}</p>
                  ) : null}
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.queuedLabel}
                  </dt>

                  <dd className="mt-1 text-lg font-semibold text-text-strong">
                    {snapshot.execution.queued}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.tasksFailedLabel}
                  </dt>

                  <dd className="mt-1 text-lg font-semibold text-text-strong">
                    {snapshot.execution.failed}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.storageUsedLabel}
                  </dt>

                  <dd className="mt-1 text-lg font-semibold text-text-strong">
                    {copy.storageUsedValue(formatMegabytes(snapshot.storage.bytesUsed))}
                  </dd>

                  {snapshot.storage.bytesUsed === 0 ? (
                    <p className="text-xs text-text-subtle">{copy.zeroStorage}</p>
                  ) : (
                    <p className="text-xs text-text-subtle">
                      {copy.storageUsedOfLimit(
                        formatMegabytes(snapshot.storage.bytesUsed),
                        Math.round(snapshot.storage.bytesLimit / (1024 * 1024)),
                      )}
                    </p>
                  )}
                </div>
              </dl>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.executionTitle}
                  </p>

                  <Badge
                    variant={
                      snapshot.execution.state === "error"
                        ? "destructive"
                        : snapshot.execution.state === "running"
                          ? "default"
                          : snapshot.execution.state === "idle"
                            ? "secondary"
                            : "outline"
                    }
                  >
                    {copy.executionState[snapshot.execution.state]}
                  </Badge>
                </div>

                <p className="text-sm text-text-strong">
                  {snapshot.execution.workerSupported
                    ? copy.workerAvailable
                    : copy.workerUnavailable}
                </p>

                <p className="text-xs leading-relaxed text-text-subtle">{copy.executionHint}</p>

                {snapshot.execution.lastErrorCode ? (
                  <p role="alert" className="text-sm text-destructive">
                    {copy.executionError(snapshot.execution.lastErrorCode)}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.networkTitle}
                  </p>

                  <Badge
                    variant={
                      snapshot.network.state === "error"
                        ? "destructive"
                        : snapshot.network.state === "unsupported"
                          ? "outline"
                          : snapshot.network.state === "idle"
                            ? "secondary"
                            : "default"
                    }
                  >
                    {copy.networkState[snapshot.network.state]}
                  </Badge>
                </div>

                <p className="text-sm text-text-strong">
                  {snapshot.network.supported ? copy.networkSupported : copy.networkUnsupported}
                </p>

                <dl className="grid gap-3 sm:grid-cols-4">
                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.networkDirectLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.network.directMessages}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.networkRelayLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.network.relayMessages}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.networkPeersLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.network.peers.filter((peer) => peer.state === "connected").length}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.networkDiscoveredLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.network.discovered.length}
                    </dd>
                  </div>
                </dl>

                <p className="text-xs leading-relaxed text-text-subtle">{copy.networkHint}</p>

                {snapshot.network.lastErrorCode ? (
                  <p role="alert" className="text-sm text-destructive">
                    {copy.networkError(snapshot.network.lastErrorCode)}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                    {copy.storageTitle}
                  </p>

                  <Badge variant={snapshot.storage.available ? "secondary" : "outline"}>
                    {copy.storageBackend[snapshot.storage.backend]}
                  </Badge>
                </div>

                <p className="text-sm text-text-strong">
                  {snapshot.storage.available ? copy.storageAvailable : copy.storageUnavailable}
                </p>

                <dl className="grid gap-3 sm:grid-cols-4">
                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageFragmentsLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.fragmentsStored}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageLimitLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {copy.storageLimitValue(
                        Math.round(snapshot.storage.bytesLimit / (1024 * 1024)),
                      )}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageUploadsLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.uploads}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageDownloadsLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.downloads}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageReleasesLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.releases}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageExpiredLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.expired}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageCorruptedLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.corrupted}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-xs text-text-subtle">{copy.storageReconciledLabel}</dt>

                    <dd className="mt-1 text-base font-semibold text-text-strong">
                      {snapshot.storage.reconciled}
                    </dd>
                  </div>
                </dl>

                <p className="text-xs leading-relaxed text-text-subtle">
                  {copy.storageSectionHint}
                </p>

                {snapshot.storage.lastErrorCode ? (
                  <p role="alert" className="text-sm text-destructive">
                    {copy.storageError(snapshot.storage.lastErrorCode)}
                  </p>
                ) : null}
              </div>

              <p className="text-xs leading-relaxed text-text-subtle">{copy.countersNote}</p>
            </SettingsCard>
          </SettingsSection>

          <SettingsSection
            icon={HardDrive}
            title={copy.devicesTitle}
            description={copy.devicesHint}
          >
            <SettingsCard>
              {devices.isPending ? (
                <div className="p-4">
                  <LoadingState />
                </div>
              ) : devices.isError ? (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <p role="alert" className="min-w-0 text-sm text-text-subtle">
                    {copy.devicesError}
                  </p>

                  <Button
                    size="sm"
                    variant="outline"
                    className="w-auto rounded-full"
                    onClick={() => void devices.refetch()}
                  >
                    {copy.devicesRetry}
                  </Button>
                </div>
              ) : !devices.data || devices.data.length === 0 ? (
                <p className="p-4 text-sm text-text-subtle">{copy.devicesEmpty}</p>
              ) : (
                <SettingsList>
                  {devices.data.map((node) => {
                    const isCurrent = node.id === snapshot.nodeId;
                    const lastSeen = formatDateTime(node.lastSeenAt);
                    const createdAt = formatDateTime(node.createdAt);
                    return (
                      <div
                        key={node.id}
                        className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-words text-sm font-semibold text-text-strong">
                              {node.displayName}
                            </p>

                            {isCurrent ? (
                              <Badge variant="secondary">{copy.thisDevice}</Badge>
                            ) : null}

                            <Badge
                              variant={
                                node.status === "REVOKED"
                                  ? "destructive"
                                  : node.status === "ACTIVE"
                                    ? "outline"
                                    : "outline"
                              }
                            >
                              {copy.serverStatus[node.status]}
                            </Badge>
                          </div>

                          <p className="break-words text-xs text-text-subtle">
                            {copy.deviceLimits(
                              node.limits.storageMb,
                              node.limits.bandwidthMbps,
                              node.limits.storageEnabled,
                              node.limits.processingEnabled,
                            )}
                          </p>

                          <p className="break-all font-mono text-xs text-text-subtle">
                            {node.keyThumbprint}
                          </p>

                          {lastSeen || createdAt ? (
                            <p className="text-xs text-text-subtle">
                              {lastSeen ? copy.deviceLastSeen(lastSeen) : null}
                              {lastSeen && createdAt ? " · " : null}
                              {createdAt ? copy.deviceRegistered(createdAt) : null}
                            </p>
                          ) : null}
                        </div>

                        {node.status !== "REVOKED" ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            className="w-auto shrink-0 gap-1.5 rounded-full"
                            disabled={busy}
                            onClick={() => setConfirmTarget(node)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />

                            <span>{copy.revoke}</span>
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
                </SettingsList>
              )}
            </SettingsCard>
          </SettingsSection>

          {!revoked && isActive ? (
            <SettingsSection
              icon={ShieldAlert}
              title={copy.permissionsTitle}
              description={copy.permissionsHint}
            >
              <SettingsCard className="space-y-4 p-4">
                {permissionsQuery.isPending ? (
                  <div className="p-4">
                    <LoadingState />
                  </div>
                ) : permissionsQuery.isError ? (
                  <div className="p-4 text-sm text-text-subtle">{copy.devicesError}</div>
                ) : permissionsQuery.data?.length === 0 ? (
                  <p className="p-4 text-xs text-text-subtle">{copy.noPermissions}</p>
                ) : (
                  <>
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                        {copy.grantTitle}
                      </p>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                          disabled={busy || grantScopeMutation.isPending}
                          onClick={() => void grantScopeMutation.mutate("TASK_EXECUTE")}
                        >
                          {grantScopeMutation.isPending ? copy.granting : copy.scopeTaskExecute}
                        </Button>

                        <Button
                          disabled={busy || grantScopeMutation.isPending}
                          onClick={() => void grantScopeMutation.mutate("STORAGE_STORE")}
                        >
                          {grantScopeMutation.isPending ? copy.granting : copy.scopeStorageStore}
                        </Button>
                      </div>

                      <p className="text-xs text-text-subtle">{copy.ttlHint}</p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-text-subtle">
                        {copy.permissionsTitle}
                      </p>

                      <SettingsList>
                        {permissionsQuery.data.map((permission) => (
                          <div
                            key={permission.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border rounded-lg"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-text-strong">
                                {permission.scope === "TASK_EXECUTE"
                                  ? copy.scopeTaskExecute
                                  : copy.scopeStorageStore}
                              </p>

                              <p className="text-xs text-text-subtle">
                                {copy.generationLabel}: {permission.generation} ·{" "}
                                {copy.expiresAtLabel}:{" "}
                                {formatDateTime(permission.expiresAt) ?? copy.none}
                              </p>

                              <p className="text-xs text-text-subtle">
                                {copy.statusLabel}:{" "}
                                <Badge
                                  variant={
                                    permission.status === "ACTIVE"
                                      ? "secondary"
                                      : permission.status === "REVOKED"
                                        ? "destructive"
                                        : "outline"
                                  }
                                >
                                  {permission.status === "ACTIVE"
                                    ? copy.statusActive
                                    : permission.status === "REVOKED"
                                      ? copy.statusRevoked
                                      : permission.status === "EXPIRED"
                                        ? copy.statusExpired
                                        : copy.statusSuperseded}
                                </Badge>
                              </p>
                            </div>
                            {permission.status === "ACTIVE" ? (
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={busy || revokePermissionMutation.isPending}
                                onClick={() => void revokePermissionMutation.mutate(permission.id)}
                              >
                                {revokePermissionMutation.isPending
                                  ? copy.revokingPermission
                                  : copy.revokePermissionButton}
                              </Button>
                            ) : null}
                          </div>
                        ))}
                      </SettingsList>
                    </div>
                  </>
                )}
              </SettingsCard>
            </SettingsSection>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null);
        }}
        title={confirmTarget ? copy.revokeTitle(confirmTarget.displayName) : copy.revokeConfirm}
        description={confirmTarget?.id === snapshot.nodeId ? copy.revokeLocalBody : copy.revokeBody}
        confirmLabel={copy.revokeConfirm}
        cancelLabel={copy.cancel}
        destructive
        pending={revocation.isPending}
        onConfirm={() => {
          if (confirmTarget) revocation.mutate(confirmTarget.id);
        }}
      />
    </div>
  );
}
