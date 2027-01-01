import { useEffect, useId, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useI18n } from "@/i18n/use-i18n";
import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import { Button, LoadingState, useToast } from "@rede-enois/design-system/ui";
import { Compass, EyeOff, Heart, Languages, ShieldOff, Sparkles } from "lucide-react";

import { preferencesApi } from "@/lib/api";
import { usePersonalization } from "@/lib/use-personalization";

import {
  SettingsCard,
  SettingsList,
  SettingsPageHeader,
  SettingsSection,
  SettingsToggleRow,
} from "./settings-shell";
import { TopicMultiSelect } from "./topic-multi-select";

/**
 * "Experiência": o que a pessoa quer ver, o que prefere evitar e quais áreas não quer ver. As
 * três coisas ficam em grupos separados (recomendação x visibilidade de áreas) e o "Salvar" grava
 * só estes três campos — não sobrescreve bem-estar nem preferências visuais.
 */
export function SettingsExperiencePage() {
  const messages = useMessages().healthyUsageDialog;
  const { t } = useI18n();
  const localeSelectId = useId();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: personalization, isPending, isError, refetch } = usePersonalization();

  const [liked, setLiked] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [disabledModules, setDisabledModules] = useState<string[]>([]);
  const [whatsNew, setWhatsNew] = useState(false);
  const [preferredLocale, setPreferredLocale] = useState("");
  const [autoTranslatePosts, setAutoTranslatePosts] = useState(false);

  useEffect(() => {
    if (!personalization) return;
    setLiked(personalization.likedTopics);
    setBlocked(personalization.blockedTopics);
    setDisabledModules(personalization.disabledModules);
    setWhatsNew(personalization.whatsNewEnabled);
    setPreferredLocale(personalization.preferredLocale ?? "");
    setAutoTranslatePosts(personalization.autoTranslatePosts ?? false);
  }, [personalization]);

  const save = useMutation({
    mutationFn: () =>
      preferencesApi.setPersonalization({
        likedTopics: liked,
        blockedTopics: blocked,
        disabledModules,
        whatsNewEnabled: whatsNew,
        preferredLocale,
        autoTranslatePosts,
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(["personalization"], result);
      void queryClient.invalidateQueries({ queryKey: ["personalization"] });
      toast(t("settings.experience.saved"), "success");
    },
    onError: (error: unknown) =>
      toast(
        error instanceof Error && error.message
          ? error.message
          : t("settings.experience.saveError"),
        "error",
      ),
  });

  // Um assunto não pode estar nos dois lados: marcar num remove do outro (o backend recusa o
  // conflito, e a tela evita chegar lá).
  const toggleLiked = (topic: string) => {
    setLiked((current) =>
      current.includes(topic) ? current.filter((value) => value !== topic) : [...current, topic],
    );
    setBlocked((current) => current.filter((value) => value !== topic));
  };

  const toggleBlocked = (topic: string) => {
    setBlocked((current) =>
      current.includes(topic) ? current.filter((value) => value !== topic) : [...current, topic],
    );
    setLiked((current) => current.filter((value) => value !== topic));
  };

  const toggleModule = (module: string, off: boolean) => {
    setDisabledModules((current) =>
      off ? [...current, module] : current.filter((value) => value !== module),
    );
  };

  if (isPending) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={Compass}
          title={t("settings.experience.title")}
          description={t("settings.experience.description")}
        />
        <LoadingState />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <SettingsPageHeader
          icon={Compass}
          title={t("settings.experience.title")}
          description={t("settings.experience.description")}
        />

        <SettingsCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="min-w-0 text-sm text-text-subtle">
            {t("settings.experience.loadError")}
          </p>

          <Button
            size="sm"
            variant="outline"
            className="w-auto rounded-full"
            onClick={() => void refetch()}
          >
            {t("settings.experience.retry")}
          </Button>
        </SettingsCard>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={Compass}
        title={t("settings.experience.title")}
        description={t("settings.experience.description")}
      />

      <p className="text-sm text-text-subtle" role="status">
        {texts.settings.experience.summary(liked.length, blocked.length, disabledModules.length)}
      </p>

      <SettingsSection
        title={texts.settings.experience.recommendationGroup}
        description={texts.settings.experience.recommendationHint}
      >
        <div className="space-y-6">
          <SettingsSection
            level={3}
            icon={Heart}
            title={messages.likeTitle}
            description={messages.likeHint}
          >
            <SettingsCard className="p-4">
              <TopicMultiSelect
                sectionTitle={messages.likeTitle}
                selected={liked}
                onToggle={toggleLiked}
              />
            </SettingsCard>
          </SettingsSection>

          <SettingsSection
            level={3}
            icon={ShieldOff}
            title={messages.dislikeTitle}
            description={messages.dislikeHint}
          >
            <SettingsCard className="p-4">
              <TopicMultiSelect
                sectionTitle={messages.dislikeTitle}
                selected={blocked}
                onToggle={toggleBlocked}
              />
            </SettingsCard>
          </SettingsSection>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={EyeOff}
        title={messages.modulesTitle}
        description={messages.modulesHint}
      >
        <SettingsCard>
          <SettingsList>
            {messages.modules.map((module) => {
              const off = disabledModules.includes(module.id);
              return (
                <SettingsToggleRow
                  key={module.id}
                  title={module.label}
                  hint={module.hint}
                  checked={!off}
                  onCheckedChange={(on) => toggleModule(module.id, !on)}
                />
              );
            })}
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        icon={Sparkles}
        title={t("settings.experience.whatsNewTitle")}
        description={t("settings.experience.whatsNewHint")}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsToggleRow
              title={t("settings.experience.whatsNewToggle")}
              hint={t("settings.experience.whatsNewToggleHint")}
              checked={whatsNew}
              onCheckedChange={setWhatsNew}
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        icon={Languages}
        title={t("settings.experience.languageTitle")}
        description={t("settings.experience.languageHint")}
      >
        <SettingsCard>
          <SettingsList>
            <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor={localeSelectId} className="text-sm font-medium text-text-strong">
                {t("settings.experience.languageLabel")}
              </label>

              <select
                id={localeSelectId}
                value={preferredLocale}
                onChange={(event) => setPreferredLocale(event.target.value)}
                className="min-h-10 rounded-lg border border-border-soft bg-surface-1 px-3 py-2 text-sm text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-64"
              >
                <option value="">{t("settings.experience.languageAuto")}</option>

                <option value="pt-BR">{t("settings.experience.languagePtBr")}</option>

                <option value="en">{t("settings.experience.languageEn")}</option>

                <option value="es">{t("settings.experience.languageEs")}</option>
              </select>
            </div>

            <SettingsToggleRow
              title={t("settings.experience.autoTranslateTitle")}
              hint={t("settings.experience.autoTranslateHint")}
              checked={autoTranslatePosts}
              onCheckedChange={setAutoTranslatePosts}
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <div className="flex justify-end">
        <Button
          className="w-full rounded-full sm:w-auto"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? t("settings.experience.saving") : t("settings.experience.save")}
        </Button>
      </div>
    </div>
  );
}
