/**
 * A fila do agendamento na tela do editor: só os posts DO BLOG aparecem, cancelar tira a linha da
 * tela e "Trazer para o editor" devolve o texto e tira o agendado da fila — tudo pelo mesmo
 * endpoint do feed, com o id do agendado (o servidor confere o dono).
 */
// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScheduledBlogPosts } from "./scheduled-blog-posts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  scheduled: vi.fn(),
  cancelScheduled: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("@/lib/api/feed", () => ({
  feedApi: {
    scheduled: () => mocks.scheduled(),
    cancelScheduled: (id: string) => mocks.cancelScheduled(id),
  },
}));
// Botão nativo e toast sem provedor: aqui a prova é a fila, não o DS.
vi.mock("@rede-enois/design-system/ui", () => ({
  Button: ({ children, ...props }: React.ComponentProps<"button">) => (
    <button {...props}>{children}</button>
  ),
  useToast: () => ({ toast: mocks.toast }),
}));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  mocks.scheduled.mockReset();
  mocks.cancelScheduled.mockReset();
  mocks.toast.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const agendado = (id: string, type: string, content: string, extra = {}) => ({
  id,
  type,
  content,
  scheduledAt: "2026-12-12T15:00:00Z",
  createdAt: "2026-12-11T15:00:00Z",
  attempts: 0,
  ...extra,
});

/** A consulta resolve num microtask: desenha, deixa a rede responder e espera o DOM mudar. */
async function renderFila(onBringBack?: (agendado: unknown) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ScheduledBlogPosts onBringBack={onBringBack} />
      </QueryClientProvider>,
    );
  });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
}

const botao = (texto: string) =>
  [...host.querySelectorAll("button")].find((item) => item.textContent === texto) as
    HTMLButtonElement | undefined;
/** O X da fila não tem texto: o nome dele é o `aria-label`. */
const botaoRotulado = (rotulo: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`) ?? undefined;

describe("ScheduledBlogPosts", () => {
  it("mostra o agendado do blog com o horário; o do feed fica de fora", async () => {
    mocks.scheduled.mockResolvedValue([
      agendado("a", "BLOG", "Meu texto"),
      agendado("b", "INSIGHT", "Post do feed", { topic: "TECNOLOGIA" }),
    ]);
    await renderFila();

    expect(host.textContent).toContain("1 post agendado");
    expect(host.textContent).toContain("Meu texto");
    expect(host.textContent).not.toContain("Post do feed");
  });

  it("post do blog agendado não é acusado de estar sem assunto", async () => {
    mocks.scheduled.mockResolvedValue([agendado("a", "BLOG", "Meu texto")]);
    await renderFila();

    expect(host.textContent).not.toContain("sem assunto");
  });

  it("cancelar chama a fila do agendamento e tira a linha da tela", async () => {
    mocks.scheduled.mockResolvedValue([
      agendado("a", "BLOG", "Meu texto"),
      agendado("c", "BLOG", "Outro texto"),
    ]);
    mocks.cancelScheduled.mockResolvedValue({ id: "a", status: "CANCELLED" });
    await renderFila();

    await act(async () => botaoRotulado("Cancelar agendamento")?.click());

    expect(mocks.cancelScheduled).toHaveBeenCalledWith("a");
    // A resposta da fila chega num microtask: a linha sai de tela logo depois.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    expect(host.textContent).not.toContain("Meu texto");
    expect(host.textContent).toContain("Outro texto");
  });

  it("trazer de volta devolve o texto, tira o agendado e não come chaves do código", async () => {
    mocks.scheduled.mockResolvedValue([
      agendado("a", "BLOG", "Título da fila", {
        bodyFormat: "HTML",
        articleBody: "<p>function soma(a, b) { return a + b; }</p>",
      }),
    ]);
    mocks.cancelScheduled.mockResolvedValue({ id: "a", status: "CANCELLED" });
    const onBringBack = vi.fn();

    await renderFila(onBringBack);
    await act(async () => botao("Trazer para o compositor")?.click());

    expect(onBringBack).toHaveBeenCalledWith({
      title: "Título da fila",
      body: "<p>function soma(a, b) { return a + b; }</p>",
      format: "HTML",
    });
    expect(mocks.cancelScheduled).toHaveBeenCalledWith("a");
    // A resposta da fila chega num microtask: o agendado sai da tela logo depois.
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    expect(host.textContent).toBe("");
  });

  it("sem agendado do blog, não ocupa espaço na tela", async () => {
    mocks.scheduled.mockResolvedValue([
      agendado("b", "INSIGHT", "Post do feed", { topic: "TECNOLOGIA" }),
    ]);
    await renderFila();
    expect(host.textContent).toBe("");
  });
});
