import { useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { Personalization } from "@/types/application/preferences/personalization";
import { useMessages } from "@rede-enois/design-system";
import { Button, LoadingState, useToast } from "@rede-enois/design-system/ui";

import { preferencesApi } from "@/lib/api";
import { writeBatataMode } from "@/lib/batata-mode";
import {
  prefersReducedMotion,
  readCardTilt,
  readForceMotion,
  writeCardTilt,
  writeForceMotion,
  writeLiteMode,
} from "@/lib/lite-mode";
import { usePersonalization } from "@/lib/use-personalization";

import { SettingsCard, SettingsList, SettingsSection, SettingsToggleRow } from "./settings-shell";

/**
 * Preferências visuais do aparelho: desempenho (lite/BATATA), movimento e efeito 3D do cartão.
 * Ficam em Aparência do aplicativo porque mudam só como ESTA pessoa vê o app; não tocam no tema
 * do perfil público. BATATA vale no clique (como sempre foi); as demais gravam no "Salvar".
 */
export function VisualPreferencesSection() {
  const messages = useMessages().healthyUsageDialog;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: personalization, isPending, isError, refetch } = usePersonalization();

  const [liteMode, setLiteMode] = useState(false);
  const [batataMode, setBatataMode] = useState(false);
  const [forceMotion, setForceMotion] = useState(false);
  const [cardTilt, setCardTilt] = useState(false);
  const [reducedMotionDevice, setReducedMotionDevice] = useState(false);

  useEffect(() => {
    setForceMotion(readForceMotion());
    setCardTilt(readCardTilt());
    setReducedMotionDevice(prefersReducedMotion());
  }, []);

  useEffect(() => {
    if (!personalization) return;
    setLiteMode(personalization.liteMode);
    setBatataMode(personalization.batataMode);
  }, [personalization]);

  const save = useMutation({
    mutationFn: () => preferencesApi.setPersonalization({ liteMode }),
    onSuccess: () => {
      writeLiteMode(liteMode);
      writeForceMotion(forceMotion);
      writeCardTilt(cardTilt);
      void queryClient.invalidateQueries({ queryKey: ["personalization"] });
      toast(texts.settings.appearance.saved, "success");
    },
    onError: (error: unknown) =>
      toast(
        error instanceof Error && error.message
          ? error.message
          : texts.settings.appearance.saveError,
        "error",
      ),
  });

  /**
   * BATATA aplica e grava na hora: ele muda a cara da tela inteira, então a pessoa precisa ver o
   * resultado para decidir. Otimista no cache; se o servidor recusar, volta o espelho e o estado.
   */
  const toggleBatata = useMutation({
    mutationFn: (on: boolean) => preferencesApi.setPersonalization({ batataMode: on }),
    onMutate: (on: boolean) => {
      const previous = queryClient.getQueryData<Personalization>(["personalization"]);
      writeBatataMode(on);
      setBatataMode(on);
      queryClient.setQueryData<Personalization>(["personalization"], (current) =>
        current ? { ...current, batataMode: on } : current,
      );
      return { previous };
    },
    onError: (error: unknown, _on, context) => {
      const previous = context?.previous;
      writeBatataMode(previous?.batataMode ?? false);
      setBatataMode(previous?.batataMode ?? false);
      if (previous) queryClient.setQueryData(["personalization"], previous);
      toast(
        error instanceof Error && error.message ? error.message : texts.personalization.batataError,
        "error",
      );
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["personalization"] }),
  });

  // BATATA já entrega o que o lite entrega (e mais): as animações ficam desligadas de qualquer
  // jeito, então a chave de "manter as animações" não teria efeito nenhum.
  const animationsOff = liteMode || batataMode;

  return (
    <SettingsSection
      title={texts.settings.appearance.visualTitle}
      description={texts.settings.appearance.visualHint}
    >
      {isPending ? (
        <SettingsCard>
          <LoadingState />
        </SettingsCard>
      ) : isError ? (
        <SettingsCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="min-w-0 text-sm text-text-subtle">{texts.settings.appearance.loadError}</p>

          <Button
            size="sm"
            variant="outline"
            className="w-auto rounded-full"
            onClick={() => void refetch()}
          >
            {texts.common.tryAgain}
          </Button>
        </SettingsCard>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-text-strong">
              {texts.settings.appearance.performanceTitle}
            </h3>

            <SettingsCard>
              <SettingsList>
                <SettingsToggleRow
                  title={messages.liteTitle}
                  hint={messages.liteDescription}
                  detail={messages.liteWhy}
                  checked={liteMode}
                  onCheckedChange={setLiteMode}
                />
                <SettingsToggleRow
                  title={messages.batataTitle}
                  hint={messages.batataDescription}
                  detail={messages.batataWhy}
                  checked={batataMode}
                  onCheckedChange={(on) => toggleBatata.mutate(on)}
                  disabled={toggleBatata.isPending}
                />
              </SettingsList>
            </SettingsCard>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-text-strong">
              {texts.settings.appearance.motionTitle}
            </h3>

            <SettingsCard>
              <SettingsList>
                {reducedMotionDevice ? (
                  <SettingsToggleRow
                    title={messages.forceMotionTitle}
                    hint={messages.forceMotionDescription}
                    checked={forceMotion && !animationsOff}
                    disabled={animationsOff}
                    onCheckedChange={setForceMotion}
                  />
                ) : null}

                <SettingsToggleRow
                  title={messages.cardTiltTitle}
                  hint={messages.cardTiltDescription}
                  checked={cardTilt}
                  onCheckedChange={setCardTilt}
                />
              </SettingsList>
            </SettingsCard>
          </div>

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
      )}
    </SettingsSection>
  );
}
