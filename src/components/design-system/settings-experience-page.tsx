import { useEffect, useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import { Button, LoadingState, useToast } from "@rede-enois/design-system/ui";
import { Compass, EyeOff, Heart, ShieldOff, Sparkles } from "lucide-react";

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
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: personalization, isPending, isError, refetch } = usePersonalization();

  const [liked, setLiked] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [disabledModules, setDisabledModules] = useState<string[]>([]);
  const [whatsNew, setWhatsNew] = useState(false);

  useEffect(() => {
    if (!personalization) return;
    setLiked(personalization.likedTopics);
    setBlocked(personalization.blockedTopics);
    setDisabledModules(personalization.disabledModules);
    setWhatsNew(personalization.whatsNewEnabled);
  }, [personalization]);

  const save = useMutation({
    mutationFn: () =>
      preferencesApi.setPersonalization({
        likedTopics: liked,
        blockedTopics: blocked,
        disabledModules,
        whatsNewEnabled: whatsNew,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["personalization"] });
      toast(texts.personalization.saved, "success");
    },
    onError: (error: unknown) =>
      toast(
        error instanceof Error && error.message ? error.message : texts.personalization.saveError,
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
          title={texts.settings.experience.title}
          description={texts.settings.experience.description}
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
          title={texts.settings.experience.title}
          description={texts.settings.experience.description}
        />

        <SettingsCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="min-w-0 text-sm text-text-subtle">
            {texts.settings.experience.loadError}
          </p>

          <Button
            size="sm"
            variant="outline"
            className="w-auto rounded-full"
            onClick={() => void refetch()}
          >
            {texts.settings.experience.retry}
          </Button>
        </SettingsCard>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={Compass}
        title={texts.settings.experience.title}
        description={texts.settings.experience.description}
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
        title={texts.settings.experience.whatsNewTitle}
        description={texts.settings.experience.whatsNewHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsToggleRow
              title={texts.settings.experience.whatsNewToggle}
              hint={texts.settings.experience.whatsNewToggleHint}
              checked={whatsNew}
              onCheckedChange={setWhatsNew}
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
          {save.isPending ? texts.common.saving : texts.settings.experience.save}
        </Button>
      </div>
    </div>
  );
}
