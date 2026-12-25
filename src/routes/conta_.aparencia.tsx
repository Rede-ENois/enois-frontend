import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";

import { requireAuth } from "@/lib/require-auth";

import { AppContainer } from "@/components/app-container";
import { AccountAppearancePage } from "@/components/design-system/account-appearance-page";

export const Route = createFileRoute("/conta_/aparencia")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.account.appearance.seoTitle }] }),
  component: AccountAppearanceRoute,
});

function AccountAppearanceRoute() {
  return (
    <AppContainer>
      <AccountAppearancePage />
    </AppContainer>
  );
}
