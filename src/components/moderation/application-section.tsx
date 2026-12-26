import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { texts } from "@/texts";
import type { ModeratorMeView } from "@/types/application/moderation/moderator-me-view";
import { Button, Input, Textarea, useToast } from "@rede-enois/design-system/ui";

import { moderationApi } from "@/lib/api";

import { ModeratorApplicationView } from "@/components/design-system/moderator-panel-view";

/**
 * A tela de quem ainda não é moderador: credibilidade, candidatura pendente/recusada e o
 * formulário de candidatura (só quando elegível e sem candidatura em aberto).
 *
 * O formulário é o container (estado, mutação, aviso); o desenho mora na vista do design system.
 * A regra de quem pode se candidatar é do back (`eligible`): a tela só reflete `/moderation/me`.
 */
export function ApplicationSection({ me }: { me: ModeratorMeView }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [motivation, setMotivation] = useState("");
  const [experience, setExperience] = useState("");
  const [availability, setAvailability] = useState("");

  const apply = useMutation({
    mutationFn: () =>
      moderationApi.apply({
        motivation: motivation.trim(),
        experience: experience.trim() || undefined,
        availability: availability.trim() || undefined,
      }),
    onSuccess: () => {
      toast(texts.moderator.eligibility.sent, "success");
      setMotivation("");
      setExperience("");
      setAvailability("");
      void queryClient.invalidateQueries({ queryKey: ["moderator", "me"] });
    },
    onError: () => toast(texts.moderator.eligibility.error, "error"),
  });

  const application = me.application;
  const pending = application?.status === "PENDING";
  const rejected = application?.status === "REJECTED";
  const revoked = application?.status === "REVOKED";
  const showForm = me.eligible && !pending && !me.moderator;

  return (
    <ModeratorApplicationView
      me={me}
      application={application}
      pending={pending}
      rejected={rejected}
      revoked={revoked}
      showForm={showForm}
      motivation={motivation}
      experience={experience}
      availability={availability}
      applying={apply.isPending}
      onMotivation={setMotivation}
      onExperience={setExperience}
      onAvailability={setAvailability}
      onSubmit={() => {
        if (motivation.trim().length < 20) return;
        apply.mutate();
      }}
    />
  );
}
