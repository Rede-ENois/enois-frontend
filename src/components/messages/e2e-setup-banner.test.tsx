// @vitest-environment jsdom
import { type ReactNode, act } from "react";

import type { E2eSetupBannerViewProps } from "@/types/components/messages/e2e-setup-banner-view-props";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Quem está num aparelho sem a senha antiga das mensagens tem saída no próprio aviso de bloqueio.
 *
 * O banner (desenhado pelo DS) dizia que a senha antiga não volta, sem oferecer como definir uma
 * nova. O app entrega ao DS só a callback da redefinição; o link e o formulário são do DS.
 */
const mocks = vi.hoisted(() => ({
  view: vi.fn(),
  redefinirSenha: vi.fn(),
}));

vi.mock("@rede-enois/design-system/domain", () => ({
  E2eSetupBanner: (props: Record<string, unknown>) => {
    mocks.view(props);
    return <div data-testid="banner-ds" />;
  },
}));
vi.mock("@/lib/e2e/key-manager", () => ({
  serverHasKeypair: vi.fn(),
  restoreFromBackup: vi.fn(),
  generateAndUpload: vi.fn(),
  redefinirSenhaDaCriptografia: mocks.redefinirSenha,
}));
vi.mock("@/lib/e2e/ativar-e2e", () => ({ ativarE2eComNovaSenha: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function montar(children: ReactNode) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(<>{children}</>);
  });
}

describe("banner de chaves: esqueceu a senha das mensagens", () => {
  beforeEach(() => {
    mocks.view.mockReset();
    mocks.redefinirSenha.mockReset();
  });

  afterEach(() => {
    if (root) act(() => root!.unmount());
    host?.remove();
    root = null;
    host = null;
  });

  it("entrega ao DS a redefinição da senha das mensagens sem pedir a antiga", async () => {
    const { E2eSetupBanner } = await import("./e2e-setup-banner");
    await montar(<E2eSetupBanner hasPassword onSetupComplete={() => {}} />);

    const props = mocks.view.mock.calls[0]![0] as E2eSetupBannerViewProps;
    expect(props.onResetEncryptionPassword).toBe(mocks.redefinirSenha);
  });

  it("a falha do recifrador volta como `false` para o DS mostrar o erro", async () => {
    mocks.redefinirSenha.mockResolvedValueOnce(false);
    const { E2eSetupBanner } = await import("./e2e-setup-banner");
    await montar(<E2eSetupBanner hasPassword onSetupComplete={() => {}} />);

    const props = mocks.view.mock.calls[0]![0] as E2eSetupBannerViewProps;
    await expect(props.onResetEncryptionPassword!("outra1")).resolves.toBe(false);
    expect(mocks.redefinirSenha).toHaveBeenCalledWith("outra1");
  });
});
