import { useId, useState } from "react";

import { TOPICS, TOPIC_LABELS } from "@/constants/community-topics";
import { texts } from "@/texts";
import { Button, Label, Select } from "@rede-enois/design-system/ui";

/** Assuntos aplicáveis pela moderação: mesma taxonomia do backend, sem o filtro "Todas". */
const TOPIC_OPTIONS = TOPICS.filter((topic) => topic !== "Todas").map((topic) => ({
  value: topic,
  label: TOPIC_LABELS[topic],
}));

/**
 * Escolha do assunto correto de um post denunciado por categoria errada. O backend só aceita
 * assuntos da taxonomia e recusa post de comunidade (que herda o assunto da própria comunidade).
 */
export function PostTopicForm({
  pending,
  onApply,
}: {
  pending: boolean;
  /** Aplica o assunto no post da denúncia; devolve `true` quando o servidor confirmou. */
  onApply: (topic: string) => Promise<boolean>;
}) {
  const id = useId();
  const [topic, setTopic] = useState("");

  const apply = async () => {
    if (!topic || pending) return;
    const ok = await onApply(topic);
    if (ok) setTopic("");
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1">
          <Label htmlFor={`${id}-topic`} className="text-xs text-text-subtle">
            {texts.moderator.reports.recategorizeLabel}
          </Label>

          <Select
            id={`${id}-topic`}
            value={topic}
            disabled={pending}
            onChange={(event) => setTopic(event.target.value)}
          >
            <option value="">{texts.moderator.reports.recategorizeChoose}</option>

            {TOPIC_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <Button
          type="button"
          size="sm"
          className="w-auto rounded-full"
          disabled={pending || !topic}
          onClick={() => void apply()}
        >
          {texts.moderator.reports.recategorizeApply}
        </Button>
      </div>

      <p className="text-xs text-text-subtle">{texts.moderator.reports.recategorizeHint}</p>
    </div>
  );
}
