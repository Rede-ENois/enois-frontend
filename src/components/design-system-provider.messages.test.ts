import type { ReactElement } from "react";

import { texts } from "@/texts";
import type { WordRankingAttempts } from "@/types/application/daily-games/word-ranking-attempts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { mensagensDoDesignSystem } from "./design-system-provider";

/**
 * O menu "Editar perfil" e o texto da "Aparência" são o mapa de onde cada ajuste mora; esta
 * prova prende que o provedor troca os rótulos que confundiam "Cores da interface / Só neste
 * aparelho" com "Aparência do perfil", e que o 3D aparece como desligado por padrão.
 */
describe("mensagensDoDesignSystem", () => {
  const messages = mensagensDoDesignSystem();

  it("o menu diz onde cada ajuste aparece e o 3D entra na aparência do perfil", () => {
    expect(messages.profileEditMenu).toMatchObject({
      infoHint: texts.profile.editMenu.infoHint,
      appearance: texts.profile.editMenu.appearance,
      appearanceHint: texts.profile.editMenu.appearanceHint,
      lookHint: texts.profile.editMenu.lookHint,
    });
    expect(messages.profileEditMenu?.lookHint).toContain("3D");
    expect(messages.profileEditMenu?.appearanceHint).toContain("aparelho");
  });

  it("o 3D do cartão se anuncia desligado por padrão", () => {
    expect(messages.healthyUsageDialog?.cardTiltDescription).toBe(
      texts.profile.cardTilt.description,
    );
    expect(messages.healthyUsageDialog?.cardTiltDescription).toContain("Desligado por padrão");
    expect(messages.appearanceDialog?.description).toBe(texts.appearance.description);
  });

  it("o item do menu da conta se chama Configurações", () => {
    expect(messages.accountMenu?.account).toBe(texts.settings.title);
    expect(messages.accountMenu?.account).toBe("Configurações");
  });

  it("ao perder a Palavra do dia, a mensagem diz qual era a palavra certa", () => {
    expect(mensagensDoDesignSystem().dailyWord?.lost).toBeUndefined();
    expect(mensagensDoDesignSystem("TERMO").dailyWord?.lost).toBe(
      "Não foi dessa vez. A palavra era TERMO.",
    );
  });

  it("o placar da Palavra ganha o selo dourado só para quem dobrou a aposta", () => {
    const rankingDetail = mensagensDoDesignSystem().dailyWord?.rankingDetail as unknown as (
      attempts: number | WordRankingAttempts,
    ) => string | ReactElement;

    expect(rankingDetail(4)).toBe("4 tentativas");

    const doubledHtml = renderToStaticMarkup(
      rankingDetail({ count: 4, doubled: true }) as ReactElement,
    );
    expect(doubledHtml).toContain("4 tentativas");
    expect(doubledHtml).toContain("Dobrou a aposta");

    const normalHtml = renderToStaticMarkup(
      rankingDetail({ count: 1, doubled: false }) as ReactElement,
    );
    expect(normalHtml).toContain("1 tentativa");
    expect(normalHtml).not.toContain("Dobrou a aposta");
  });

  it("o painel de moderação explica a fila e não promete um motivo digitado que o back ignora", () => {
    expect(messages.moderatorWorkspace).toMatchObject({
      navigation: texts.moderator.workspaceNavigation,
      searchPlaceholder: texts.moderator.workspaceSearchPlaceholder,
    });
    expect(messages.reportsSection).toMatchObject({
      title: texts.moderator.reports.title,
      description: texts.moderator.reports.description,
      error: texts.moderator.reports.loadError,
      retry: texts.moderator.retry,
      allReasons: texts.moderator.reports.allReasons,
      allTargets: texts.moderator.reports.allTargets,
      noFiltered: texts.moderator.reports.noFiltered,
    });
    expect(messages.reportsSection?.description).toBe(texts.moderator.reports.description);
    expect(messages.reportCard).toMatchObject({
      noContent: texts.moderator.reports.noContent,
      adminTitle: texts.moderator.reports.adminActions,
      adminHint: texts.moderator.reports.adminHint,
      penalizeError: texts.moderator.reports.actionError,
    });
    expect(messages.reportCard?.penalize).toBeUndefined();
  });
});
