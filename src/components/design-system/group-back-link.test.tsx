import type { ReactNode } from "react";

import { texts } from "@/texts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// O Link do TanStack lê o contexto do roteador; aqui só interessa o destino que ele pinta.
vi.mock("@tanstack/react-router", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...original,
    Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  };
});

const { GroupBackLink } = await import("./group-back-link");

describe("GroupBackLink", () => {
  it("leva de volta para a lista de grupos", () => {
    const html = renderToStaticMarkup(<GroupBackLink />);

    expect(html).toContain(`href="/grupos"`);
    expect(html).toContain(texts.groupPage.back);
  });
});
