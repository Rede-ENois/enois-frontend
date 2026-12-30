import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";

import type { Personalization } from "@/types/application/preferences/personalization";
import { WhatsNewDialog } from "@rede-enois/design-system/domain";

import { authApi } from "@/lib/api/auth";
import { preferencesApi } from "@/lib/api/preferences";
import { releaseNotesApi } from "@/lib/api/release-notes";
import { isNoticeDismissed, noticeShowsModal } from "@/lib/notice-dismissal";
import { hasSession } from "@/lib/require-auth";
import { usePersonalization } from "@/lib/use-personalization";
import { shouldShowWhatsNew } from "@/lib/whats-new";

import { useAdminNotice } from "@/components/notices/use-admin-notice";

/**
 * "O que há de novo" once per published release, mounted on the root next to the onboarding guard.
 * The popup is opt-in (`whatsNewEnabled` false by default, enabled in settings). The release comes
 * from the admin panel (`/novidades/atual`); its `updatedAt` is the version, so a republish opens
 * it again. Seen state lives in the account, so closing it is remembered across devices. Shares
 * the `auth-me` query with the onboarding guard and never opens on top of an admin notice popup.
 */
export function WhatsNewGate() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const onFeed = pathname === "/feed";
  const [open, setOpen] = useState(false);
  const notice = useAdminNotice();
  const queryClient = useQueryClient();
  const { data: personalization } = usePersonalization();
  const whatsNewEnabled = personalization?.whatsNewEnabled === true;

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => authApi.me(),
    enabled: onFeed && hasSession(),
    staleTime: 60_000,
  });

  const { data: release } = useQuery({
    queryKey: ["novidades", "atual"],
    queryFn: () => releaseNotesApi.current(),
    enabled: onFeed && hasSession() && whatsNewEnabled,
    // A release changes by publication, not by time: one read per visit is enough.
    staleTime: 5 * 60_000,
    retry: false,
  });

  const dismiss = useMutation({
    mutationFn: (version: string) => preferencesApi.dismissWhatsNew(version),
    onSuccess: (updated) => {
      queryClient.setQueryData(["personalization"], updated);
    },
  });

  useEffect(() => {
    // Dismissal is read from the account, so after closing an admin notice this opens on the next
    // navigation or visit, not in the same second. Fine for a once-per-release popup.
    const noticePending =
      !!notice && noticeShowsModal(notice.surface) && !isNoticeDismissed("modal", notice);
    if (
      !noticePending &&
      shouldShowWhatsNew(
        pathname,
        user,
        release?.updatedAt,
        whatsNewEnabled,
        personalization?.whatsNewLastSeen,
      )
    ) {
      setOpen(true);
    }
  }, [pathname, user, release, notice, whatsNewEnabled, personalization?.whatsNewLastSeen]);

  if (!release) return null;

  return (
    <WhatsNewDialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        setOpen(false);
        // Fecha sem reabrir enquanto o efeito reavalia: a versão vista vale na hora na conta;
        // se a chamada falhar, uma visita futura traz o aviso de novo.
        queryClient.setQueryData<Personalization>(["personalization"], (current) =>
          current ? { ...current, whatsNewLastSeen: release.updatedAt } : current,
        );
        dismiss.mutate(release.updatedAt);
      }}
      items={release.items.map((item, index) => ({ id: String(index), ...item }))}
    />
  );
}
