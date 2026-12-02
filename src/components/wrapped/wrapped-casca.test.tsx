// @vitest-environment jsdom
import { act } from "react";

import { texts } from "@/texts";
import { WrappedExperience } from "@rede-enois/design-system/domain";
import type { WrappedEstado } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DesignSystemProvider } from "@/components/design-system-provider";

/**
 * As mensagens da casca do Wrapped, montadas pelo MESMO provider do app (`DesignSystemProvider`).
 *
 * O texto padrão do DS para "sem dados" afirma que não houve atividade no ano — mas o mesmo estado
 * também recebe a conta fora do público da retrospectiva, e aí a frase seria falsa. O teste monta
 * a casca de verdade e confere que a pessoa lê a mensagem trocada, e não a do DS.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | undefined;
let hospedeiro: HTMLDivElement | undefined;

afterEach(() => {
  act(() => raiz?.unmount());
  hospedeiro?.remove();
  raiz = undefined;
  hospedeiro = undefined;
});

async function montar(estado: WrappedEstado) {
  hospedeiro = document.createElement("div");
  document.body.append(hospedeiro);
  raiz = createRoot(hospedeiro);
  await act(async () => {
    raiz?.render(
      <DesignSystemProvider>
        <WrappedExperience state={estado} nome="Ana" />
      </DesignSystemProvider>,
    );
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  return hospedeiro.textContent ?? "";
}

describe("casca do Wrapped", () => {
  it("sem dados não afirma que o ano foi quieto", async () => {
    const texto = await montar({ kind: "sem-dados" });
    expect(texto).toContain(texts.wrapped.semDadosTitulo);
    expect(texto).toContain(texts.wrapped.semDadosTexto);
  });

  it("ainda não pronta diz quando aparece, sem prometer na hora", async () => {
    const texto = await montar({ kind: "nao-pronta" });
    expect(texto).toContain(texts.wrapped.naoProntaTexto);
  });
});
