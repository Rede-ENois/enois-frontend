// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import { defaultMessages } from "@rede-enois/design-system";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: "/configuracoes/conta" } }),
}));

vi.mock("@/lib/current-user", () => ({
  useCurrentUser: () => ({ data: { email: "marina@exemplo.test" } }),
}));

vi.mock("@/components/change-email-dialog", () => ({
  ChangeEmailDialog: ({ open, currentEmail }: { open: boolean; currentEmail: string }) =>
    open ? <p>dialog-email:{currentEmail}</p> : null,
}));
vi.mock("@/components/change-password-dialog", () => ({
  ChangePasswordDialog: ({ open }: { open: boolean }) => (open ? <p>dialog-senha</p> : null),
}));
vi.mock("@/components/linked-accounts-dialog", () => ({
  LinkedAccountsDialog: ({ open }: { open: boolean }) => (open ? <p>dialog-vinculadas</p> : null),
}));
vi.mock("@/components/delete-account-dialog", () => ({
  DeleteAccountDialog: ({ open }: { open: boolean }) => (open ? <p>dialog-excluir</p> : null),
}));

const { SettingsAccountPage } = await import("./settings-account-page");

const messages = defaultMessages.accountSettings;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Conta", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  async function render() {
    await act(async () => root.render(<SettingsAccountPage />));
  }

  const actionButton = (label: string): HTMLButtonElement =>
    [...host.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes(label),
    )!;

  it("organiza acesso, situação e encerramento com os links existentes", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.account.title);
    expect(host.textContent).toContain(texts.settings.account.accessTitle);
    expect(host.textContent).toContain(texts.settings.account.statusTitle);
    expect(host.textContent).toContain(texts.settings.account.dangerTitle);

    const hrefs = [...host.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href"));
    expect(hrefs).toEqual([
      "/configuracoes",
      "/conta/jogos",
      "/seguranca",
      "/penalidades",
      "/responsavel",
    ]);
    // O convite de apoio saiu da Conta e mora na visão geral; não pode ficar duplicado aqui.
    expect(host.textContent).not.toContain(messages.supportUs);
    // O que agora tem página própria não se repete aqui.
    expect(host.textContent).not.toContain(messages.appearance);
    expect(host.textContent).not.toContain(messages.notificationPreferences);
    expect(host.textContent).not.toContain(messages.healthyUsage);
    expect(host.textContent).not.toContain(messages.revealSensitiveMedia);
  });

  it("abre os diálogos de e-mail, senha, contas vinculadas e exclusão", async () => {
    await render();

    await act(async () => actionButton(messages.changeEmail).click());
    expect(host.textContent).toContain("dialog-email:marina@exemplo.test");

    await act(async () => actionButton(messages.changePassword).click());
    expect(host.textContent).toContain("dialog-senha");

    await act(async () => actionButton(messages.linkedAccounts).click());
    expect(host.textContent).toContain("dialog-vinculadas");

    await act(async () => actionButton(messages.deleteAccount).click());
    expect(host.textContent).toContain("dialog-excluir");
  });
});
