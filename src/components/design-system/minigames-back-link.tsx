import { texts } from "@/texts";
import { AppLink } from "@rede-enois/design-system/ui";
import { ChevronLeft } from "lucide-react";

/** Mesmo caminho de volta dos minigames: leva de Palavras/Édraw para a tela de Minigames. */
export function MinigamesBackLink() {
  return (
    <div className="mb-3">
      <AppLink
        href="/experiencias"
        data-testid="minigames-back-link"
        className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-2 hover:underline"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {texts.minigames.backLink}
      </AppLink>
    </div>
  );
}
