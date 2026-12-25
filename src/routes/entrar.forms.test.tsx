// @vitest-environment jsdom
import { type ComponentType, act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { Route } from "./entrar";

// O componente deixou de ser exportado para o TanStack dividir a rota em chunk próprio;
// o teste continua montando o mesmo componente pela rota.
const Auth = (Route as unknown as { options: { component: ComponentType } }).options.component;

/**
 * L-P0: com o bundle ainda sem hidratar (ou sob o burst de 429 do config), o Enter no campo
 * dispara o submit nativo do `<form>`. Sem `method="post"`, o navegador serializa `email` e
 * `password` na query string do GET — a senha acaba em histórico, log de CDN e `Referer`.
 * O teste fixa o atributo: ele vale mesmo sem nenhum listener do React no documento.
 */
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useSearch: () => ({ tab: "login" }),
  }),
  Link: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  useNavigate: () => () => undefined,
}));
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  authApi: { login: vi.fn() },
  clearSession: vi.fn(),
}));
vi.mock("@/lib/seo", () => ({ ogMetas: () => [] }));
vi.mock("@/components/auth-hero", () => ({ AuthHero: () => null }));
vi.mock("@/lib/use-auth-config", () => ({ useAuthConfig: () => ({ data: undefined }) }));
vi.mock(import("@/lib/session"), async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  storeSession: vi.fn(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("formulários de credencial em /entrar", () => {
  it("toda aba renderizada usa POST: submit nativo nunca leva credencial para a URL", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <Auth />
        </QueryClientProvider>,
      );
    });

    const forms = Array.from(host.querySelectorAll("form"));
    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) {
      expect(form.getAttribute("method")).toBe("post");
    }

    await act(async () => root.unmount());
    host.remove();
  });
});
