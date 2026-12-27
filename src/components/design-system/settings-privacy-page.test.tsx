// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import { defaultMessages } from "@rede-enois/design-system";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reveal: false,
  setReveal: vi.fn(),
}));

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
  }) => select({ location: { pathname: "/configuracoes/privacidade" } }),
}));

vi.mock("@/stores/preferences.store", () => ({
  usePreferencesStore: (select: (state: Record<string, unknown>) => unknown) =>
    select({
      revealSensitiveMedia: mocks.reveal,
      setRevealSensitiveMedia: mocks.setReveal,
    }),
}));

const { SettingsPrivacyPage } = await import("./settings-privacy-page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Privacidade", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.reveal = false;
    mocks.setReveal.mockReset();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  async function render() {
    await act(async () => root.render(<SettingsPrivacyPage />));
  }

  it("mostra a exibição de mídia sensível e alterna na hora", async () => {
    await render();
    expect(host.textContent).toContain(texts.settings.privacy.title);
    expect(host.textContent).toContain(texts.settings.privacy.displayTitle);
    expect(host.textContent).toContain(defaultMessages.accountAppearance.revealSensitiveMedia);
    expect(host.textContent).toContain(defaultMessages.accountAppearance.revealSensitiveMediaHint);

    const toggle = host.querySelector<HTMLButtonElement>('button[role="switch"]')!;
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    await act(async () => toggle.click());
    expect(mocks.setReveal).toHaveBeenCalledWith(true);
  });

  it("leva para as listas e registros existentes sem inventar controles", async () => {
    await render();
    const hrefs = [...host.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href"));
    expect(hrefs).toEqual(["/configuracoes", "/bloqueados", "/silenciados", "/denuncias"]);
    const messages = defaultMessages.accountSettings;
    expect(host.textContent).toContain(messages.blockedUsers);
    expect(host.textContent).toContain(messages.mutedUsers);
    expect(host.textContent).toContain(messages.myReports);
    expect(host.textContent).toContain(messages.hints.blockedUsers);
  });
});
