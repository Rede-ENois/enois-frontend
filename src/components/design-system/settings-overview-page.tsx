import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { ChevronRight, Settings } from "lucide-react";

import { SETTINGS_SECTIONS, SettingsPageHeader } from "./settings-shell";

/** Índice da central: cada categoria é um cartão que leva à página própria dela. */
export function SettingsOverviewPage() {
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
