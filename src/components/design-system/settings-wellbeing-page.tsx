import { useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import { Button, Input, LoadingState, useToast } from "@rede-enois/design-system/ui";
import { HeartPulse } from "lucide-react";

import { preferencesApi } from "@/lib/api";
import {
  HEALTHY_USAGE_MAX_MINUTES,
  HEALTHY_USAGE_MIN_MINUTES,
  clampMinutes,
  readHealthyUsage,
  writeHealthyUsage,
} from "@/lib/healthy-usage";
import { usePersonalization } from "@/lib/use-personalization";

import {
  SettingsCard,
  SettingsList,
  SettingsPageHeader,
  SettingsSection,
  SettingsToggleRow,
} from "./settings-shell";

/**
 * "Bem-estar": lembrete de pausa (configuração local do aparelho, gravada ao salvar) e lembrete
 * de descanso da madrugada (preferência da conta). O "Salvar" grava só `nightRestReminder` no
 * servidor — não sobrescreve experiência nem preferências visuais — e só então grava o lembrete
 * de pausa neste aparelho, para os dois lados contarem a mesma história.
 */
export function SettingsWellbeingPage() {
  const messages = useMessages().healthyUsageDialog;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: personalization, isPending, isError, refetch } = usePersonalization();

  const [enabled, setEnabled] = useState(false);
  const [minutes, setMinutes] = useState(30);
  const [nightRest, setNightRest] = useState(true);

  useEffect(() => {
    const config = readHealthyUsage();
    setEnabled(config.enabled);
    setMinutes(config.minutes);
  }, []);

  useEffect(() => {
    if (!personalization) return;
    setNightRest(personalization.nightRestReminder);
  }, [personalization]);

  const save = useMutation({
    mutationFn: () => preferencesApi.setPersonalization({ nightRestReminder: nightRest }),
    onSuccess: () => {
      writeHealthyUsage({ enabled, minutes: clampMinutes(minutes) });
      void queryClient.invalidateQueries({ queryKey: ["personalization"] });
      toast(texts.personalization.saved, "success");
    },
    onError: (error: unknown) =>
      toast(
        error instanceof Error && error.message ? error.message : texts.personalization.saveError,
        "error",
      ),
  });

  if (isPending) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={HeartPulse}
          title={texts.settings.wellbeing.title}
          description={texts.settings.wellbeing.description}
        />
        <LoadingState />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={HeartPulse}
          title={texts.settings.wellbeing.title}
          description={texts.settings.wellbeing.description}
        />

        <SettingsCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="min-w-0 text-sm text-text-subtle">
            {texts.settings.wellbeing.loadError}
          </p>

          <Button
            size="sm"
            variant="outline"
            className="w-auto rounded-full"
            onClick={() => void refetch()}
          >
            {texts.settings.wellbeing.retry}
          </Button>
        </SettingsCard>
      </div>
    );
  }

  const clamped = clampMinutes(minutes);

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={HeartPulse}
        title={texts.settings.wellbeing.title}
        description={texts.settings.wellbeing.description}
      />

      <SettingsSection
        title={texts.settings.wellbeing.pauseTitle}
        description={messages.description}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsToggleRow
              title={messages.switchLabel}
              hint={messages.switchHint}
              checked={enabled}
              onCheckedChange={setEnabled}
            />

            <div className="space-y-2 px-4 py-4">
              <label
                htmlFor="wellbeing-minutes"
                className="block text-sm font-medium text-text-strong"
              >
                {messages.minutesLabel}
              </label>

              <div className="flex items-center gap-2">
                <div className="w-28 shrink-0">
                  <Input
                    id="wellbeing-minutes"
                    type="number"
                    min={HEALTHY_USAGE_MIN_MINUTES}
                    max={HEALTHY_USAGE_MAX_MINUTES}
                    value={minutes}
                    disabled={!enabled}
                    onChange={(event) => setMinutes(Number(event.target.value))}
                    className="w-full"
                  />
                </div>

                <span className="text-sm text-text-subtle">{messages.minutesUnit}</span>
              </div>

              <p className="text-xs leading-relaxed text-text-subtle">{messages.minutesHint}</p>
            </div>
          </SettingsList>

          <p
            role="status"
            className="border-t border-border-soft px-4 py-3 text-xs font-medium text-text-strong"
          >
            {enabled
              ? texts.settings.wellbeing.pauseOn(clamped)
              : texts.settings.wellbeing.pauseOff}
          </p>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title={texts.settings.wellbeing.restTitle}>
        <SettingsCard>
          <SettingsList>
            <SettingsToggleRow
              title={messages.nightRestTitle}
              hint={messages.nightRestDescription}
              checked={nightRest}
              onCheckedChange={setNightRest}
            />
          </SettingsList>

          <p
            role="status"
            className="border-t border-border-soft px-4 py-3 text-xs font-medium text-text-strong"
          >
            {nightRest ? texts.settings.wellbeing.restOn : texts.settings.wellbeing.restOff}
          </p>
        </SettingsCard>
      </SettingsSection>

      <div className="flex justify-end">
        <Button
          className="w-full rounded-full sm:w-auto"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? texts.common.saving : texts.common.save}
        </Button>
      </div>
    </div>
  );
}
