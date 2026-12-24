// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { EnoisProvider } from "@rede-enois/design-system";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Publicação de documentos legais.
 *
 * O que o teste trava: a página tem título e volta para o painel; quem não é admin vê o aviso e
 * o caminho do painel, não o formulário; e o admin vê o formulário com os históricos. A regra
 * de quem é admin é a resposta do servidor (`/moderation/me`), nunca um palpite da tela.
 */

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  historico: vi.fn(),
  criar: vi.fn(),
  publicar: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/api", () => ({
  moderationApi: { me: () => mocks.me() },
}));
vi.mock("@/lib/documentos", () => ({
  TIPOS_DE_DOCUMENTO: ["DIRETRIZES", "TERMOS_DE_USO"],
  documentosAdminApi: {
    criarRascunho: (data: unknown) => mocks.criar(data),
    publicar: (id: string) => mocks.publicar(id),
  },
  documentosApi: { historico: (tipo: string) => mocks.historico(tipo) },
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth: () => undefined }));

const { Route } = await import("./admin.documentos");
const AdminDocumentos = (Route as unknown as { options: { component: () => React.JSX.Element } })
  .options.component;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
let client: QueryClient;

async function renderPage() {
  host = document.createElement("div");
  document.body.appendChild(host);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root = createRoot(host);
    root.render(
      <QueryClientProvider client={client}>
        <EnoisProvider>
          <AdminDocumentos />
        </EnoisProvider>
      </QueryClientProvider>,
    );
  });
  for (let turn = 0; turn < 100; turn += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    if (host.querySelector("h1")) break;
  }
}

beforeEach(() => {
  mocks.me.mockReset();
  mocks.historico.mockReset();
  mocks.criar.mockReset();
  mocks.publicar.mockReset();
  mocks.historico.mockResolvedValue([]);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("AdminDocumentos", () => {
  it("tem título, volta para o painel e mande o não-admin para o painel de moderação", async () => {
    mocks.me.mockResolvedValue({ reputation: 10, moderator: true, admin: false, eligible: false });
    await renderPage();

    expect(host.querySelector("h1")?.textContent).toBe("Documentos legais");
    const links = [...host.querySelectorAll('a[href="/moderador"]')].map((a) => a.textContent);
    expect(links).toContain("Painel de moderador");
    expect(host.textContent).toContain("só para administradores da plataforma");
    expect(links).toContain("Ir para o painel de moderação");
    expect(host.querySelector("#documento-conteudo")).toBeNull();
  });

  it("mostra o formulário e as versões publicadas para o admin", async () => {
    mocks.me.mockResolvedValue({ reputation: 10, moderator: true, admin: true, eligible: false });
    mocks.historico.mockResolvedValue([
      {
        id: "dl_1",
        tipo: "TERMOS_DE_USO",
        versao: 3,
        titulo: "Termos de Uso — versão 3",
        vigente: true,
      },
    ]);
    await renderPage();
    for (let turn = 0; turn < 100; turn += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
      });
      if (host.querySelector("#documento-conteudo")) break;
    }

    expect(host.querySelector("#documento-conteudo")).not.toBeNull();
    expect(host.textContent).toContain("Termos de Uso — versão 3");
    expect(host.textContent).toContain("Versão em vigor.");
  });
});
