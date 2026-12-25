import { useState } from "react";

import { createFileRoute } from "@tanstack/react-router";

import { usePreferencesStore } from "@/stores/preferences.store";
import { texts } from "@/texts";
import { AccountSettings } from "@rede-enois/design-system/domain";

import { useCurrentUser } from "@/lib/current-user";
import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { ChangeEmailDialog } from "@/components/change-email-dialog";
import { ChangePasswordDialog } from "@/components/change-password-dialog";
import { DeleteAccountDialog } from "@/components/delete-account-dialog";
import { HealthyUsageDialog } from "@/components/healthy-usage/healthy-usage-dialog";
import { LinkedAccountsDialog } from "@/components/linked-accounts-dialog";

export const Route = createFileRoute("/conta")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.account.settingsSeoTitle }] }),
  component: AccountSettingsPage,
});

/** "Conta e segurança" (issue #562): every account, privacy and preference item the menu left out. */
function AccountSettingsPage() {
  const { data: profile } = useCurrentUser();
  const [dialog, setDialog] = useState<
    "email" | "password" | "linked" | "delete" | "healthy" | null
  >(null);
  const openChange = (name: typeof dialog) => (open: boolean) => setDialog(open ? name : null);
  // Preferência de mídia sensível vive neste dispositivo (como o tema): o design system só
  // desenha a linha, e a escrita passa pela store persistida.
  const revealSensitiveMedia = usePreferencesStore((state) => state.revealSensitiveMedia);
  const setRevealSensitiveMedia = usePreferencesStore((state) => state.setRevealSensitiveMedia);

  return (
    <AppContainer>
      <AccountSettings
        hrefs={{
          appearance: "/conta/aparencia",
          security: "/seguranca",
          blockedUsers: "/bloqueados",
          myReports: "/denuncias",
          sanctions: "/penalidades",
          guardian: "/responsavel",
          mutedUsers: "/silenciados",
          notificationPreferences: "/notificacoes/preferencias",
          linkedGames: "/conta/jogos",
          supportUs: "/apoiar",
        }}
        onChangeEmail={() => setDialog("email")}
        onChangePassword={() => setDialog("password")}
        onOpenLinkedAccounts={() => setDialog("linked")}
        onDeleteAccount={() => setDialog("delete")}
        onOpenHealthyUsage={() => setDialog("healthy")}
        revealSensitiveMedia={revealSensitiveMedia}
        onToggleRevealSensitiveMedia={setRevealSensitiveMedia}
      />

      {profile && (
        <ChangeEmailDialog
          open={dialog === "email"}
          onOpenChange={openChange("email")}
          currentEmail={profile.email}
        />
      )}
      <ChangePasswordDialog open={dialog === "password"} onOpenChange={openChange("password")} />
      <LinkedAccountsDialog open={dialog === "linked"} onOpenChange={openChange("linked")} />
      <DeleteAccountDialog open={dialog === "delete"} onOpenChange={openChange("delete")} />
      <HealthyUsageDialog open={dialog === "healthy"} onOpenChange={openChange("healthy")} />
    </AppContainer>
  );
}
