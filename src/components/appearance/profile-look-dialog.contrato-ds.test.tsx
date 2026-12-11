// @vitest-environment jsdom
import { act } from "react";

import { toProfileAppearance } from "@/types/application/profile/profile-appearance";
import { defaultMessages } from "@rede-enois/design-system";
import { ProfileLookDialog as ProfileLookDialogView } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OwnedItemsTab, ProfileIdentityTab } from "./profile-look-dialog-parts";

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/lib/api", () => ({
  cosmeticsApi: { setNameStyle: vi.fn(), setContributorTagColor: vi.fn() },
}));
vi.mock("@/components/wallet/owned-items", () => ({
  OwnedItems: () => <p>vitrine de itens</p>,
}));

/**
 * Contrato com o pacote instalado do design system, sem mock do DS: o `ProfileLookDialog` real
 * tem de aceitar os slots e os rótulos, e o `ProfileIdentityTab` (que usa o
 * `ProfileIdentitySection` real) tem de virar o separador. Um export que o pacote não traga
 * quebra este arquivo, não só o `tsc`.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("contrato do front com a Aparência do perfil do design system", () => {
  let root: Root;
  let host: HTMLDivElement;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  const tabLabels = () =>
    [...document.body.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);

  function openTab(label: string | null) {
    const trigger = [...document.body.querySelectorAll('[role="tab"]')].find(
      (tab) => tab.textContent === label,
    );
    if (!trigger) throw new Error(`separador não encontrado: ${label}`);
    act(() => trigger.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })));
  }

  it("os separadores Identidade e Itens entram pelo slot, com o conteúdo real", () => {
    act(() =>
      root.render(
        <ProfileLookDialogView
          open
          onOpenChange={() => {}}
          value={toProfileAppearance(null)}
          onPreview={() => {}}
          onDraftChange={() => {}}
          onSave={() => {}}
          messages={{
            ...defaultMessages.profileLookDialog,
            tabIdentity: "Quem eu sou",
            tabItems: "Meus itens",
          }}
          identitySlot={
            <ProfileIdentityTab
              profileName="Marina Rocha"
              contributor
              messages={defaultMessages.appearanceDialog}
            />
          }
          itemsSlot={<OwnedItemsTab onLeave={() => {}} />}
        />,
      ),
    );

    expect(tabLabels()).toEqual([
      defaultMessages.profileLookDialog.tabSocial,
      defaultMessages.profileLookDialog.tabProfessional,
      "Quem eu sou",
      "Meus itens",
    ]);

    openTab("Quem eu sou");
    const text = document.body.textContent ?? "";
    expect(text).toContain(defaultMessages.appearanceDialog.nameStyleTitle);
    expect(text).toContain(defaultMessages.appearanceDialog.contributorTagTitle);
    expect(text).toContain("Marina Rocha");

    openTab("Meus itens");
    expect(document.body.textContent).toContain("vitrine de itens");
  });

  it("sem o conteúdo o diálogo fica como antes: só a vitrine", () => {
    act(() =>
      root.render(
        <ProfileLookDialogView
          open
          onOpenChange={() => {}}
          value={toProfileAppearance(null)}
          onPreview={() => {}}
          onDraftChange={() => {}}
          onSave={() => {}}
        />,
      ),
    );

    expect(tabLabels()).toEqual([
      defaultMessages.profileLookDialog.tabSocial,
      defaultMessages.profileLookDialog.tabProfessional,
    ]);
  });
});
