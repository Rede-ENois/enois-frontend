import type { ReactNode } from "react";

import { Label } from "@rede-enois/design-system/ui";

/**
 * Rótulo visível + controle + texto de apoio. O rótulo fica ligado ao campo por `htmlFor`/`id`:
 * o `aria-label` sozinho não aparece na tela e deixava os campos numéricos sem explicação.
 */
export function LabeledField({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={id} className="text-xs text-text-subtle">
        {label}
      </Label>

      {children}

      {hint ? <p className="text-xs text-text-subtle">{hint}</p> : null}
    </div>
  );
}
