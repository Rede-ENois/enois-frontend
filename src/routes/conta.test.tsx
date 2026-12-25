// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A página "/conta" (#514): a linha "Jogos vinculados" só aparece porque o app informa o href
 * dela; sem o href o design system a esconde. O teste prende o endereço que o menu leva.
 */

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));
vi.mock("@/lib/current-user", () => ({ useCurrentUser: () => ({ data: null }) }));
vi.mock("@/stores/preferences.store", () => ({
  usePreferencesStore: (select: (state: { revealSensitiveMedia: boolean }) => unknown) =>
    select({ revealSensitiveMedia: false }),
}));
vi.mock("@rede-enois/design-system/domain", () => ({
  AccountSettings: ({ hrefs }: { hrefs: Record<string, string> }) => (
    <div>{Object.entries(hrefs).map(([key, href]) => `${key}=${href}`)}</div>
  ),
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/change-email-dialog", () => ({ ChangeEmailDialog: () => null }));
vi.mock("@/components/change-password-dialog", () => ({ ChangePasswordDialog: () => null }));
vi.mock("@/components/delete-account-dialog", () => ({ DeleteAccountDialog: () => null }));
vi.mock("@/components/healthy-usage/healthy-usage-dialog", () => ({
  HealthyUsageDialog: () => null,
}));
vi.mock("@/components/linked-accounts-dialog", () => ({ LinkedAccountsDialog: () => null }));

const { Route } = await import("./conta");
const options = (Route as unknown as { options: Record<string, unknown> }).options;
const AccountSettingsPage = (options as { component: () => React.JSX.Element }).component;

describe("Conta e segurança", () => {
  it("aponta a linha Jogos vinculados para /conta/jogos", () => {
    const html = renderToStaticMarkup(<AccountSettingsPage />);
    expect(html).toContain("linkedGames=/conta/jogos");
  });

  it("aponta a linha Aparência e personalização para /conta/aparencia", () => {
    const html = renderToStaticMarkup(<AccountSettingsPage />);
    expect(html).toContain("appearance=/conta/aparencia");
  });
});
