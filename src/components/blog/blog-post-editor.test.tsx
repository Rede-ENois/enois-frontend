/**
 * O editor usa rota, sessão e consultas: aqui a prova é só a de tamanho, então ele é desenhado
 * dentro de um provedor mínimo de rota num ambiente de DOM.
 */
// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";

import { BLOG_CONTENT_MAX_LENGTH } from "@/constants/blog";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BlogPostEditor } from "./blog-post-editor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ requireAuth: () => true, user: { id: "u1" } }),
  useIsAuthenticated: () => true,
}));
vi.mock("@/components/app-container", () => ({
  AppContainer: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
// A fila do agendamento fica fora daqui: o teste não fala com a rede.
vi.mock("./scheduled-blog-posts", () => ({ ScheduledBlogPosts: () => null }));
vi.mock("@rede-enois/design-system/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rede-enois/design-system/ui")>();
  return { ...actual, useToast: () => ({ toast: vi.fn() }) };
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function renderEditor(bodyFormat: "HTML" | "MARKDOWN", editando = true) {
  const route = createRootRoute({
    component: () => (
      <BlogPostEditor post={editando ? ({ bodyFormat, body: "oi" } as unknown as never) : null} />
    ),
  });
  const router = createRouter({ routeTree: route, history: createMemoryHistory() });
  await router.load();
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  });
}

describe("BlogPostEditor", () => {
  it("aceita no campo o mesmo teto que o backend grava (200.000), não 20.000", async () => {
    expect(BLOG_CONTENT_MAX_LENGTH).toBe(200_000);

    // Post em HTML: o teto vai no próprio campo de código (o campo fica sempre à mão).
    await renderEditor("HTML");
    expect(host.querySelectorAll(`textarea[maxLength="${BLOG_CONTENT_MAX_LENGTH}"]`).length).toBe(
      1,
    );
    expect(host.querySelector('textarea[maxLength="20000"]')).toBeNull();
  });

  it("usa o mesmo teto no campo de texto (markdown)", async () => {
    await renderEditor("MARKDOWN");
    expect(host.querySelector(`[data-max-length="${BLOG_CONTENT_MAX_LENGTH}"]`)).not.toBeNull();
  });

  it("post novo tem 'Agendar', com a data e a opção de avisar quem segue (#1195)", async () => {
    await renderEditor("MARKDOWN", false);
    const agendar = [...host.querySelectorAll("button")].find(
      (botao) => botao.textContent === "Agendar",
    );
    expect(agendar).not.toBeUndefined();

    await act(async () => agendar?.click());

    const campo = host.querySelector<HTMLInputElement>("#blog-schedule-at");
    expect(campo?.type).toBe("datetime-local");
    // A hora mínima é a de agora + 1 min, como o agendamento do feed.
    expect(campo?.min).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    // Até marcar a data, o envio agendado está desligado.
    const enviar = [...host.querySelectorAll("button")].find(
      (botao) => botao.textContent === "Agendar post",
    ) as HTMLButtonElement;
    expect(enviar.disabled).toBe(true);
    // O aviso a quem segue continua ao lado.
    expect(host.querySelector("#blog-notify-subscribers")).not.toBeNull();
  });

  it("editando, não aparece 'Agendar'", async () => {
    await renderEditor("MARKDOWN");
    expect([...host.querySelectorAll("button")].some((b) => b.textContent === "Agendar")).toBe(
      false,
    );
  });
});
