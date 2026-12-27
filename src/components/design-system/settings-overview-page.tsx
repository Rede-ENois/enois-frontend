import { useId } from "react";

import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Button } from "@rede-enois/design-system/ui";
import { ChevronRight, HeartHandshake, Settings } from "lucide-react";

import { SETTINGS_SECTIONS, SettingsPageHeader } from "./settings-shell";

/** Índice da central: cada categoria é um cartão que leva à página própria dela. */
export function SettingsOverviewPage() {
  const supportTitleId = useId();
  const categories = SETTINGS_SECTIONS.filter((section) => section.key !== "overview");

  return (
    <div className="space-y-5">
      <SettingsPageHeader
        icon={Settings}
        title={texts.settings.title}
        description={texts.settings.description}
        back={false}
      />

      <p className="max-w-2xl text-sm leading-relaxed text-text-subtle">
        {texts.settings.overview.intro}
      </p>

      <section
        aria-labelledby={supportTitleId}
        className="relative overflow-hidden rounded-3xl border border-primary/25 bg-surface-card shadow-card"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-signal-love/15"
        />

        <div className="relative flex flex-col gap-4 p-5 sm:p-6 md:flex-row md:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-signal-love ring-1 ring-signal-love/20">
            <HeartHandshake className="h-6 w-6" aria-hidden />
          </span>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h2
              id={supportTitleId}
              className="break-words text-lg font-semibold tracking-tight text-text-strong"
            >
              {texts.settings.overview.support.title}
            </h2>

            <p className="max-w-2xl break-words text-sm leading-relaxed text-text-subtle">
              {texts.settings.overview.support.description}
            </p>
          </div>

          <Button asChild size="lg" className="w-full shrink-0 rounded-full sm:w-auto">
            <Link to="/apoiar">{texts.settings.overview.support.cta}</Link>
          </Button>
        </div>
      </section>

      <section aria-label={texts.settings.overview.sectionsLabel}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {categories.map(({ key, to, icon: Icon }) => {
            const category = texts.settings.categories[key as Exclude<typeof key, "overview">];
            return (
              <li key={key} className="min-w-0">
                <Link
                  to={to}
                  className="group surface-card flex h-full min-w-0 items-start gap-3.5 rounded-2xl border border-border-soft p-4 transition hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>

                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block break-words text-base font-semibold text-text-strong">
                      {category.title}
                    </span>

                    <span className="block break-words text-sm leading-relaxed text-text-subtle">
                      {category.description}
                    </span>

                    <span className="block break-words text-xs leading-relaxed text-text-subtle">
                      {category.items}
                    </span>
                  </span>

                  <ChevronRight
                    className="mt-1 h-4 w-4 shrink-0 text-text-subtle transition group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
