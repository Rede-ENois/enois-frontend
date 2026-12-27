import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { NotificationPreferenceKey } from "@/types/application/notification/notification-preference-key";
import type { NotificationPreferences as Preferences } from "@/types/application/notification/notification-preferences";
import type { NotificationPreferencesSaveStatus } from "@rede-enois/design-system/domain";

import { notificationsApi } from "@/lib/api";

import { usePushState } from "./use-push-state";

const PREFERENCES_KEY = ["me", "notification-preferences"] as const;

/**
 * Estado das preferências de aviso da conta: consulta, salvamento parcial otimista por chave
 * (o valor muda na hora e volta ao anterior se o servidor recusar — só a chave que falhou) e o
 * estado do push neste aparelho. Compartilhado entre o painel completo e a página de
 * Notificações, para as duas renderizações lerem a mesma fonte.
 */
export function useNotificationPreferences() {
  const queryClient = useQueryClient();
  const push = usePushState();
  const [pending, setPending] = useState<Partial<Record<NotificationPreferenceKey, boolean>>>({});
  const [lastResult, setLastResult] = useState<NotificationPreferencesSaveStatus>("idle");

  const preferences = useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: () => notificationsApi.preferences(),
  });

  const setKey = (key: NotificationPreferenceKey, value: boolean) =>
    queryClient.setQueryData<Preferences>(PREFERENCES_KEY, (current) =>
      current ? { ...current, [key]: value } : current,
    );

  const save = useMutation({
    mutationFn: async ({ key, value }: { key: NotificationPreferenceKey; value: boolean }) => {
      const saved = await notificationsApi.updatePreferences({ [key]: value });
      const confirmed = saved[key];
      if (typeof confirmed !== "boolean") {
        throw new Error(`Notification preference response must contain a boolean for ${key}.`);
      }
      return confirmed;
    },
    onMutate: async ({ key, value }) => {
      await queryClient.cancelQueries({ queryKey: PREFERENCES_KEY });
      const previous = queryClient.getQueryData<Preferences>(PREFERENCES_KEY)?.[key];
      setKey(key, value);
      setPending((current) => ({ ...current, [key]: true }));
      return { previous };
    },
    onSuccess: (confirmed, { key }) => {
      setKey(key, confirmed);
      setLastResult("saved");
    },
    onError: (_error, { key }, context) => {
      if (context?.previous !== undefined) setKey(key, context.previous);
      setLastResult("error");
    },
    onSettled: (_data, _error, { key }) => setPending((current) => ({ ...current, [key]: false })),
  });

  const saving = Object.values(pending).some(Boolean);
  const saveStatus: NotificationPreferencesSaveStatus = saving ? "saving" : lastResult;

  return {
    push,
    data: preferences.data,
    loading: preferences.isPending,
    loadError: preferences.isError && !preferences.data,
    retry: () => void preferences.refetch(),
    pending,
    saveStatus,
    onChange: (key: NotificationPreferenceKey, value: boolean) => save.mutate({ key, value }),
  };
}
