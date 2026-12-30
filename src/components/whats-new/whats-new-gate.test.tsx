// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Personalization } from "@/types/application/preferences/personalization";
import type { ReleaseNote } from "@/types/application/release-notes/release-note";
import type { WhatsNewDialogProps } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/feed",
  personalization: null as Personalization | null,
  release: null as ReleaseNote | null,
  me: vi.fn(),
  releaseCurrent: vi.fn(),
  dismissWhatsNew: vi.fn(),
}));

const BASE_PERSONALIZATION: Personalization = {
  likedTopics: [],
  blockedTopics: [],
  disabledModules: [],
  nightRestReminder: false,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
  whatsNewEnabled: false,
  whatsNewLastSeen: null,
};

const RELEASE: ReleaseNote = {
  id: "release-1",
  items: [{ title: "Novidade nova", description: "Uma mudança que chegou no aplicativo." }],
  publishedAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => unknown;
  }) => select({ location: { pathname: mocks.pathname } }),
}));

vi.mock("@/lib/use-personalization", () => ({
  usePersonalization: () => ({ data: mocks.personalization }),
}));

vi.mock("@/lib/api/auth", () => ({
  authApi: { me: () => mocks.me() },
}));

vi.mock("@/lib/api/preferences", () => ({
  preferencesApi: { dismissWhatsNew: (version: string) => mocks.dismissWhatsNew(version) },
}));

vi.mock("@/lib/api/release-notes", () => ({
  releaseNotesApi: { current: () => mocks.releaseCurrent() },
}));

vi.mock("@/lib/require-auth", () => ({ hasSession: () => true }));

vi.mock("@/components/notices/use-admin-notice", () => ({ useAdminNotice: () => null }));

vi.mock("@rede-enois/design-system/domain", () => ({
  WhatsNewDialog: ({ open, onOpenChange, items }: WhatsNewDialogProps) =>
    open ? (
      <div data-testid="whats-new-dialog">
        {items.map((item) => (
          <p key={item.id}>{item.title}</p>
        ))}

        <button type="button" onClick={() => onOpenChange(false)}>
          Entendi
        </button>
      </div>
    ) : null,
}));

const { WhatsNewGate } = await import("./whats-new-gate");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("WhatsNewGate", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.pathname = "/feed";
    mocks.personalization = { ...BASE_PERSONALIZATION };
    mocks.release = RELEASE;
    mocks.me.mockReset().mockResolvedValue({ onboardingCompleted: true });
    mocks.releaseCurrent.mockReset().mockResolvedValue(RELEASE);
    mocks.dismissWhatsNew.mockReset().mockResolvedValue({
      ...BASE_PERSONALIZATION,
      whatsNewEnabled: true,
      whatsNewLastSeen: RELEASE.updatedAt,
    });
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  async function render() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <WhatsNewGate />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  it("não abre nem busca novidades enquanto o changelog automático está desligado", async () => {
    await render();

    expect(mocks.releaseCurrent).not.toHaveBeenCalled();
    expect(document.querySelector('[data-testid="whats-new-dialog"]')).toBeNull();
  });

  it("abre quando ativado, ainda não visto, e marca a versão vista na conta ao fechar", async () => {
    mocks.personalization = {
      ...BASE_PERSONALIZATION,
      whatsNewEnabled: true,
      whatsNewLastSeen: null,
    };
    await render();

    expect(document.querySelector('[data-testid="whats-new-dialog"]')?.textContent).toContain(
      "Novidade nova",
    );

    const close = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Entendi",
    );
    await act(async () => close!.click());
    await flush();

    expect(mocks.dismissWhatsNew).toHaveBeenCalledWith(RELEASE.updatedAt);
    expect(document.querySelector('[data-testid="whats-new-dialog"]')).toBeNull();
  });

  it("não reabre para uma versão já vista na conta", async () => {
    mocks.personalization = {
      ...BASE_PERSONALIZATION,
      whatsNewEnabled: true,
      whatsNewLastSeen: RELEASE.updatedAt,
    };
    await render();

    expect(mocks.releaseCurrent).toHaveBeenCalled();
    expect(document.querySelector('[data-testid="whats-new-dialog"]')).toBeNull();
  });

  it("só aparece no feed", async () => {
    mocks.pathname = "/configuracoes/experiencia";
    mocks.personalization = {
      ...BASE_PERSONALIZATION,
      whatsNewEnabled: true,
      whatsNewLastSeen: null,
    };
    await render();

    expect(mocks.releaseCurrent).not.toHaveBeenCalled();
    expect(document.querySelector('[data-testid="whats-new-dialog"]')).toBeNull();
  });
});
