import { useId } from "react";

import { texts } from "@/texts";
import type { PushState } from "@/types/components/notifications/push-state";
import { NotificationPreferences } from "@rede-enois/design-system/domain";
import { Switch } from "@rede-enois/design-system/ui";

import { useNotificationPreferences } from "@/components/notifications/use-notification-preferences";

/**
 * O interruptor de avisos no navegador deste aparelho. Com a permissão negada não há o que
 * ligar daqui (o pedido não abre de novo): a tela diz isso em vez de mostrar um interruptor
 * desligado que não faria nada.
 */
export function DevicePushControl({ push }: { push: PushState }) {
  const id = useId();

  if (!push.available && !push.denied) return null;

  if (push.denied) {
    return <p className="text-sm text-text-subtle">{texts.account.menu.pushDenied}</p>;
  }

  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-sm font-medium text-text-strong">
          {push.active
            ? texts.notificationPreferences.deviceOn
            : texts.notificationPreferences.deviceOff}
        </p>
      </div>

      <Switch
        checked={push.active}
        disabled={push.busy}
        aria-busy={push.busy}
        aria-labelledby={`${id}-label`}
        onCheckedChange={() => push.toggle()}
      />
    </div>
  );
}

/** O bloco "Avisos neste aparelho" como card autônomo (usado dentro do painel completo). */
function PushDeviceRow({ push }: { push: PushState }) {
  if (!push.available && !push.denied) return null;

  return (
    <section className="surface-card p-4">
      <h2 className="text-base font-medium text-text-strong">
        {texts.notificationPreferences.deviceTitle}
      </h2>

      <p className="mt-0.5 text-sm text-text-subtle">{texts.notificationPreferences.deviceHint}</p>

      <div className="mt-3">
        <DevicePushControl push={push} />
      </div>
    </section>
  );
}

/** Só as preferências da conta (e-mail, silêncio, categorias de push e comunidades). */
export function NotificationPreferencesFields({
  state,
}: {
  state: ReturnType<typeof useNotificationPreferences>;
}) {
  const { data, loading, loadError, retry, pending, saveStatus, onChange, push } = state;

  return (
    <NotificationPreferences
      values={
        data
          ? {
              weeklyDigest: data.weeklyDigest,
              pushSocial: data.pushSocial,
              pushMessages: data.pushMessages,
              pushGroups: data.pushGroups,
              pushJobs: data.pushJobs,
              pushSystem: data.pushSystem,
              muteReactions: data.muteReactions,
              mutePostComments: data.mutePostComments,
            }
          : null
      }
      loading={loading}
      loadError={loadError}
      onRetry={retry}
      onChange={onChange}
      communityProjects={data?.communityProjects}
      onCommunityProjectsChange={(value) => onChange("communityProjects", value)}
      communityProjectsPending={pending.communityProjects}
      favoriteCommunityPosts={data?.favoriteCommunityPosts}
      onFavoriteCommunityPostsChange={(value) => onChange("favoriteCommunityPosts", value)}
      favoriteCommunityPostsPending={pending.favoriteCommunityPosts}
      pending={pending}
      saveStatus={saveStatus}
      pushEnabled={push.active}
      pushBusy={push.busy}
    />
  );
}

/**
 * Painel completo de avisos: o bloco do aparelho e as preferências da conta, na mesma fonte de
 * estado (`useNotificationPreferences`). A página de Notificações usa as duas partes em seções
 * próprias, compartilhando o mesmo hook.
 */
export function NotificationPreferencesPanel() {
  const state = useNotificationPreferences();

  return (
    <div className="space-y-4">
      <PushDeviceRow push={state.push} />
      <NotificationPreferencesFields state={state} />
    </div>
  );
}
