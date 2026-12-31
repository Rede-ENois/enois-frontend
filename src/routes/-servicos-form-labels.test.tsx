// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const offer = {
  id: "sl_1",
  sellerId: "u_1",
  sellerName: null,
  sellerAvatar: null,
  category: "Programação",
  title: "Site completo com loja virtual",
  description: "Loja, agenda e painel.",
  deliverables: "Site no ar",
  price: 30000,
  currency: "FAISCA",
  deliveryDays: 7,
  status: "ACTIVE",
  createdAt: "2026-11-13T00:00:00Z",
};

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  messagesApi: { openDirect: vi.fn() },
  servicesApi: {
    catalog: vi.fn(async () => ({ ofertas: [offer], pedidos: [] })),
    mine: vi.fn(async () => ({
      ofertas: [offer],
      contratosComoComprador: [],
      contratosComoVendedor: [],
    })),
  },
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/use-auth", () => ({ useIsAuthenticated: () => true }));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

const routeComponent = (route: unknown) =>
  (route as { options: { component: () => React.JSX.Element } }).options.component;
const Servicos = routeComponent((await import("./servicos")).Route);
const MeusServicos = routeComponent((await import("./meus-servicos")).Route);

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const render = async (Page: () => React.JSX.Element) => {
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <Page />
      </QueryClientProvider>,
    );
  });
  await settle();
};

const click = async (label: string) => {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
};

describe("formulário de oferta de serviço explica preço e prazo (#1591)", () => {
  it("criar oferta em /servicos mostra rótulos visíveis e o texto de apoio do prazo", async () => {
    await render(Servicos);
    await click("Oferecer");

    const preco = document.body.querySelector("label[for='offer-price']");
    const prazo = document.body.querySelector("label[for='offer-delivery-days']");
    expect(preco?.textContent).toBe("Preço (faíscas)");
    expect(prazo?.textContent).toBe("Prazo (dias)");
    expect(document.body.textContent).toContain(
      "Dias corridos para entregar depois de aceitar o pedido (1 a 365).",
    );
    expect(document.body.querySelector("input#offer-price")).not.toBeNull();
    expect(document.body.querySelector("input#offer-delivery-days")).not.toBeNull();
  });

  it("editar oferta em /servicos mantém os mesmos rótulos e o apoio do prazo", async () => {
    await render(Servicos);
    const editar = Array.from(document.body.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Editar",
    );
    expect(editar).toBeDefined();
    await act(async () => editar!.click());

    expect(document.body.querySelector("label[for='offer-delivery-days']")?.textContent).toBe(
      "Prazo (dias)",
    );
    expect(document.body.textContent).toContain(
      "Dias corridos para entregar depois de aceitar o pedido (1 a 365).",
    );
  });

  it("criar serviço em /meus-servicos mostra o texto de apoio do prazo", async () => {
    await render(MeusServicos);
    await click("Publicar serviço");

    expect(document.body.querySelector("label[for='service-delivery-days']")?.textContent).toBe(
      "Prazo (dias)",
    );
    expect(document.body.textContent).toContain(
      "Dias corridos para entregar depois de aceitar o pedido (1 a 365).",
    );
  });
});
