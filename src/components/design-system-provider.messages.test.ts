import { texts } from "@/texts";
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
});
