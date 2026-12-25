import { Link } from "@tanstack/react-router";

import { texts } from "@/texts";
import { Button } from "@rede-enois/design-system/ui";

/**
 * Aviso para quem entra em `/moderacao` sem ser admin: titular de moderador segue para o painel
 * dele; um usuário comum lê o convite e o caminho do painel em vez de uma fila que a API recusa.
 *
 * Mora aqui porque desenha markup e a regra `no-front-markup` proíbe isso na rota.
 */
export function ModerationRoleNotice({ canModerate }: { canModerate: boolean }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border-soft bg-surface-card p-5">
      <p className="text-sm text-text-subtle">
        {canModerate
          ? texts.sanctions.moderationQueueOnly
          : texts.sanctions.moderationQueueDescription}
      </p>

      <Button asChild className="rounded-full">
        <Link to="/moderador">{texts.sanctions.moderationOpenPanel}</Link>
      </Button>
    </div>
  );
}
