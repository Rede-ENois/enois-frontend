// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

/**
 * Fixar uma publicação no topo do próprio perfil (#1139): a lista do perfil abre pelo fixado,
 * fora da ordem cronológica, e ele aparece uma vez só — sem cópia no lugar em que a ordem o pôs.
 */

const { movePinnedFirst } = await import("./perfil.$username");

const lista = (...ids: string[]) => ids.map((id) => ({ id }));

describe("o fixado abre o perfil", () => {
  it("o post fixado vai pro topo e sai do lugar cronológico, sem cópia", () => {
    expect(movePinnedFirst(lista("novo", "meio", "antigo"), "antigo").map((p) => p.id)).toEqual([
      "antigo",
      "novo",
      "meio",
    ]);
  });

  it("sem fixado, ou com um que não está na página, a ordem não muda", () => {
    const cronologica = lista("novo", "meio", "antigo");
    expect(movePinnedFirst(cronologica, null)).toEqual(cronologica);
    expect(movePinnedFirst(cronologica, "de-outra-pagina")).toEqual(cronologica);
  });

  it("o fixado que já é o primeiro fica onde está", () => {
    expect(movePinnedFirst(lista("antigo", "novo"), "antigo").map((p) => p.id)).toEqual([
      "antigo",
      "novo",
    ]);
  });
});
