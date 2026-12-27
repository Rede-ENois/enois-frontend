import { useState } from "react";

import { texts } from "@/texts";
import { useMessages } from "@rede-enois/design-system";
import {
  Baby,
  Heart,
  KeyRound,
  Link2,
  Mail,
  Puzzle,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
} from "lucide-react";

import { useCurrentUser } from "@/lib/current-user";

import { ChangeEmailDialog } from "@/components/change-email-dialog";
import { ChangePasswordDialog } from "@/components/change-password-dialog";
import { DeleteAccountDialog } from "@/components/delete-account-dialog";
import { LinkedAccountsDialog } from "@/components/linked-accounts-dialog";

import {
  SettingsActionRow,
  SettingsCard,
  SettingsLinkRow,
  SettingsList,
  SettingsPageHeader,
  SettingsSection,
} from "./settings-shell";

/**
 * "Conta": acesso (e-mail, senha, contas vinculadas, jogos vinculados), segurança, situação da
 * conta (penalidades, supervisão parental), apoio ao projeto e encerramento. Os diálogos são os
 * mesmos de antes; aparência, perfil, bem-estar e privacidade agora têm páginas próprias.
 */
export function SettingsAccountPage() {
  const { data: profile } = useCurrentUser();
  const messages = useMessages().accountSettings;
  const [dialog, setDialog] = useState<"email" | "password" | "linked" | "delete" | null>(null);
  const openChange = (name: typeof dialog) => (open: boolean) => setDialog(open ? name : null);

  return (
    <div className="space-y-8">
      <SettingsPageHeader
        icon={UserCog}
        title={texts.settings.account.title}
        description={texts.settings.account.description}
      />

      <SettingsSection
        title={texts.settings.account.accessTitle}
        description={texts.settings.account.accessHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsActionRow
              icon={Mail}
              title={messages.changeEmail}
              hint={messages.hints.changeEmail}
              onClick={() => setDialog("email")}
            />
            <SettingsActionRow
              icon={KeyRound}
              title={messages.changePassword}
              hint={messages.hints.changePassword}
              onClick={() => setDialog("password")}
            />
            <SettingsActionRow
              icon={Link2}
              title={messages.linkedAccounts}
              hint={messages.hints.linkedAccounts}
              onClick={() => setDialog("linked")}
            />
            <SettingsLinkRow
              icon={Puzzle}
              title={messages.linkedGames}
              hint={messages.hints.linkedGames}
              to="/conta/jogos"
            />
            <SettingsLinkRow
              icon={ShieldCheck}
              title={messages.security}
              hint={messages.hints.security}
              to="/seguranca"
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title={texts.settings.account.statusTitle}
        description={texts.settings.account.statusHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsLinkRow
              icon={ShieldAlert}
              title={messages.sanctions}
              hint={messages.hints.sanctions}
              to="/penalidades"
            />
            <SettingsLinkRow
              icon={Baby}
              title={messages.guardian}
              hint={messages.hints.guardian}
              to="/responsavel"
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title={texts.settings.account.projectTitle}
        description={texts.settings.account.projectHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsLinkRow
              icon={Heart}
              title={messages.supportUs}
              hint={messages.hints.supportUs}
              to="/apoiar"
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title={texts.settings.account.dangerTitle}
        description={texts.settings.account.dangerHint}
      >
        <SettingsCard>
          <SettingsList>
            <SettingsActionRow
              icon={Trash2}
              title={messages.deleteAccount}
              hint={messages.hints.deleteAccount}
              onClick={() => setDialog("delete")}
              destructive
            />
          </SettingsList>
        </SettingsCard>
      </SettingsSection>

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
    </div>
  );
}
