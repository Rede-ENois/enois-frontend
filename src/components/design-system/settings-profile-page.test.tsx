// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { texts } from "@/texts";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profile: undefined as Record<string, unknown> | undefined,
  byUsername: vi.fn(),
  captured: null as Record<string, unknown> | null,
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
}));

vi.mock("@/lib/current-user", () => ({
  useCurrentUser: () => ({
    data: mocks.profile,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/lib/api", () => ({
  contributorSealsApi: { byUsername: mocks.byUsername },
}));

vi.mock("@/stores/preferences.store", () => ({
  usePreferencesStore: (select: (state: Record<string, unknown>) => unknown) =>
    select({ theme: "dark" }),
}));

vi.mock("@/lib/cosmetics", () => ({
  profileCardData: () => ({ name: "Marina Rocha" }),
}));

vi.mock("@/components/appearance/use-profile-look-panel-state", () => ({
  useProfileLookPanelState: (args: Record<string, unknown>) => {
    mocks.captured = args;
    return {
      panel: { marker: "painel-da-vitrine" },
      draft: {
        social: { theme: "arcade-8bit" },
        professional: { theme: "tema-papel" },
      },
    };
  },
}));

vi.mock("@rede-enois/design-system/domain", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rede-enois/design-system/domain")>()),
  ProfileLookPanel: (props: Record<string, unknown>) => (
    <div data-testid="profile-look-panel">{String(props.marker)}</div>
  ),
  ProfileThemeScope: ({
    look,
    mode,
    children,
  }: {
    look?: { theme?: string };
    mode?: string;
    children: React.ReactNode;
  }) => (
    <div data-testid="profile-theme-scope" data-theme={look?.theme} data-mode={mode}>
      {children}
    </div>
  ),
  ProfileCard: ({ profile }: { profile: { name: string } }) => (
    <div data-testid="profile-card">{profile.name}</div>
  ),
}));

const { SettingsProfilePage } = await import("./settings-profile-page");

const flush = () =>
  act(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
  });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Personalização do perfil", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    mocks.captured = null;
    mocks.byUsername.mockReset().mockResolvedValue([]);
    mocks.profile = {
      name: "Marina Rocha",
      username: "marina",
      profileAppearance: null,
      nameFont: null,
      nameColor: null,
      nameTheme: null,
      contributorTagColor: null,
    };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  async function render() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <SettingsProfilePage />
        </QueryClientProvider>,
      ),
    );
    await flush();
  }

  it("deixa claro que edita a vitrine pública e separa do tema do aplicativo", async () => {
    await render();

    expect(host.textContent).toContain(texts.settings.profile.title);
    expect(host.textContent).toContain(texts.settings.profile.description);
    expect(host.textContent).toContain(texts.settings.profile.publicNotice);
    expect(
      [...host.querySelectorAll("a")].some(
        (anchor) => anchor.getAttribute("href") === "/configuracoes/aparencia",
      ),
    ).toBe(true);
    expect(host.querySelector("[data-testid=profile-look-panel]")?.textContent).toBe(
      "painel-da-vitrine",
    );

    // A prévia é do perfil público (social e profissional), com o rascunho atual e o modo do app.
    const scopes = [...host.querySelectorAll("[data-testid=profile-theme-scope]")];
    expect(scopes.map((scope) => scope.getAttribute("data-theme"))).toEqual([
      "arcade-8bit",
      "tema-papel",
    ]);
    expect(scopes.every((scope) => scope.getAttribute("data-mode") === "dark")).toBe(true);
    expect(host.querySelectorAll("[data-testid=profile-card]")).toHaveLength(2);
    expect(host.textContent).toContain(texts.settings.profile.previewTitle);
  });

  it("entrega o perfil, a tag de contribuinte e os rótulos ao painel da vitrine", async () => {
    mocks.byUsername.mockResolvedValue([{ id: "selo" }]);
    await render();

    const captured = mocks.captured!;
    expect(captured.onPreview).toBeTypeOf("function");
    expect(captured.profile).toMatchObject({
      name: "Marina Rocha",
      contributor: true,
      messages: {
        tabIdentity: texts.appearance.profileLookTabIdentity,
        tabItems: texts.appearance.profileLookTabItems,
      },
    });
  });

  it("continua desenhando sem o perfil carregado", async () => {
    mocks.profile = undefined;
    await render();

    expect(host.textContent).toContain(texts.settings.profile.title);
    expect(host.querySelector("[data-testid=profile-look-panel]")).not.toBeNull();
    expect(mocks.byUsername).not.toHaveBeenCalled();
  });
});
