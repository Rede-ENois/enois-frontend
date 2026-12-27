import { type KeyboardEvent, useId, useMemo, useState } from "react";

import { TOPICS, TOPIC_LABELS } from "@/constants/community-topics";
import { texts } from "@/texts";
import { Popover, PopoverContent, PopoverTrigger } from "@rede-enois/design-system/ui";
import { Check, Plus, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";

/** Os assuntos reais da plataforma (mesma taxonomia das comunidades); "Todas" não é assunto. */
const TOPIC_OPTIONS = TOPICS.filter((topic) => topic !== "Todas").map((topic) => ({
  value: topic,
  label: TOPIC_LABELS[topic],
}));

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Seletor recolhível de assuntos: só os escolhidos ficam visíveis como chips removíveis; o
 * botão "+" abre um popover com todos os assuntos, busca e seleção múltipla. Cada seção passa a
 * própria lista e o próprio toggle — o estado de "quero ver" e "não gosto" continua separado.
 */
export function TopicMultiSelect({
  sectionTitle,
  selected,
  onToggle,
}: {
  sectionTitle: string;
  selected: readonly string[];
  onToggle: (topic: string) => void;
}) {
  const copy = texts.settings.experience.topics;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchId = useId();
  const listId = useId();

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedTopics = useMemo(
    () =>
      selected.map(
        (value) => TOPIC_OPTIONS.find((topic) => topic.value === value) ?? { value, label: value },
      ),
    [selected],
  );
  const options = useMemo(() => {
    const needle = fold(query.trim());
    if (!needle) return TOPIC_OPTIONS;
    return TOPIC_OPTIONS.filter(
      (topic) => fold(topic.label).includes(needle) || fold(topic.value).includes(needle),
    );
  }, [query]);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  };

  const handleOptionsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const buttons = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-topic-option]"),
    ];
    if (buttons.length === 0) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) return;
    event.preventDefault();
    let next = current;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = (current + 1) % buttons.length;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = (current - 1 + buttons.length) % buttons.length;
    }
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = buttons.length - 1;
    buttons[next]?.focus();
  };

  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-1.5"
      role="group"
      aria-label={sectionTitle}
    >
      {selectedTopics.map((topic) => (
        <span
          key={topic.value}
          className="inline-flex h-9 max-w-full items-center gap-1 rounded-full border border-primary/30 bg-primary-soft pl-3 pr-1 text-sm font-semibold text-text-strong"
        >
          <span className="min-w-0 break-words">{topic.label}</span>

          <button
            type="button"
            onClick={() => onToggle(topic.value)}
            aria-label={copy.remove(topic.label, sectionTitle)}
            className="grid size-7 shrink-0 place-items-center rounded-full text-text-subtle transition hover:bg-primary/15 hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </span>
      ))}

      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          {selectedTopics.length === 0 ? (
            <button
              type="button"
              aria-label={copy.addFor(sectionTitle)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-border-soft px-3 text-sm font-medium text-text-subtle transition hover:border-primary hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-4 w-4" aria-hidden />

              <>{copy.add}</>
            </button>
          ) : (
            <button
              type="button"
              aria-label={copy.addFor(sectionTitle)}
              className="inline-flex size-9 items-center justify-center rounded-full border border-dashed border-border-soft text-text-subtle transition hover:border-primary hover:text-text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          )}
        </PopoverTrigger>

        <PopoverContent
          align="start"
          side="bottom"
          sideOffset={6}
          collisionPadding={12}
          role="dialog"
          aria-label={copy.optionsLabel(sectionTitle)}
          className="z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border-soft bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <div className="space-y-3">
            <label htmlFor={searchId} className="sr-only">
              {copy.searchLabel}
            </label>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle"
                aria-hidden
              />
              <input
                id={searchId}
                type="search"
                value={query}
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchLabel}
                className="h-10 w-full rounded-xl border border-border-soft bg-surface-1 pl-9 pr-3 text-sm text-text-strong outline-none transition placeholder:text-text-subtle focus:border-primary focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div
              id={listId}
              aria-label={copy.optionsLabel(sectionTitle)}
              onKeyDown={handleOptionsKeyDown}
              className="max-h-[min(18rem,50dvh)] overflow-y-auto overscroll-contain"
            >
              {options.length === 0 ? (
                <p className="px-1 py-3 text-sm text-text-subtle">{copy.noResults}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {options.map((topic) => {
                    const active = selectedSet.has(topic.value);
                    return (
                      <button
                        key={topic.value}
                        type="button"
                        data-topic-option
                        aria-pressed={active}
                        onClick={() => onToggle(topic.value)}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "border-transparent bg-primary-soft text-text-strong"
                            : "border-border-soft bg-transparent text-text-subtle hover:bg-surface-2 hover:text-text-strong",
                        )}
                      >
                        {active ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        ) : null}

                        <>{topic.label}</>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
