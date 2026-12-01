// @vitest-environment jsdom
import { useWrappedPopupStore } from "@/stores/wrapped-popup.store";
import type { WrappedResposta } from "@/types/application/wrapped/wrapped-resposta";
import { beforeEach, describe, expect, it } from "vitest";

import { deveAbrirPopupDoWrapped, fecharPopupDoWrapped, temOQueMostrar } from "./wrapped-popup";

const ANO = 2026;
const dezembroNoBrasil = new Date("2026-12-15T15:00:00-03:00");
const primeiroDeJaneiro = new Date("2027-01-01T00:00:01-03:00");
const novembro = new Date("2026-11-30T23:59:00-03:00");
const pessoa = { onboardingCompleted: true };

// O mínimo de `WrappedResposta` que a decisão do popup olha (o resto é da view).
const pronta = { status: "READY", retrospectiva: {}, dadosInsuficientes: false } as WrappedResposta;
const semAtividade = {
  status: "READY",
  retrospectiva: null,
  dadosInsuficientes: true,
} as WrappedResposta;
const aCaminho = {
  status: "NOT_READY",
  retrospectiva: null,
  dadosInsuficientes: null,
} as WrappedResposta;

describe("popup do Énóis Wrapped", () => {
  beforeEach(() => {
    localStorage.clear();
    useWrappedPopupStore.setState({ fechados: [] });
  });

  it("abre no perfil em dezembro, uma vez por navegador", () => {
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(
      true,
    );
    expect(deveAbrirPopupDoWrapped("/perfil", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(true);

    fecharPopupDoWrapped(ANO);
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(
      false,
    );
  });

  it("fica offline fora de dezembro: em 1º de janeiro a janela fechou e em novembro ela ainda não abriu", () => {
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, pronta, primeiroDeJaneiro)).toBe(
      false,
    );
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, pronta, novembro)).toBe(false);
  });

  it("também convida no feed e na home, mas nunca na própria retrospectiva", () => {
    expect(deveAbrirPopupDoWrapped("/feed", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(true);
    expect(deveAbrirPopupDoWrapped("/wrapped", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(false);
    expect(deveAbrirPopupDoWrapped("/configuracoes", ANO, pessoa, pronta, dezembroNoBrasil)).toBe(
      false,
    );
  });

  it("não convida quem não tem retrospectiva para ver nem quem não está logado", () => {
    expect(
      deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, semAtividade, dezembroNoBrasil),
    ).toBe(false);
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, pessoa, aCaminho, dezembroNoBrasil)).toBe(
      true,
    );
    expect(deveAbrirPopupDoWrapped("/perfil/mel", ANO, null, pronta, dezembroNoBrasil)).toBe(false);
  });

  it("só convida para o que existe: pronta, a caminho ou nada", () => {
    expect(temOQueMostrar(pronta)).toBe(true);
    expect(temOQueMostrar(aCaminho)).toBe(true);
    expect(temOQueMostrar(semAtividade)).toBe(false);
    expect(
      temOQueMostrar({ status: "FORA_DA_JANELA", retrospectiva: null, dadosInsuficientes: null }),
    ).toBe(false);
  });
});
