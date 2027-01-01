import { Gamepad2 } from "lucide-react";
import { describe, expect, it } from "vitest";

import { exploreItems } from "./explore-items";

describe("salas do Explorar", () => {
  it("não oferece mais a sala de desafios diários", () => {
    expect(exploreItems.some((item) => item.href === "/jogos-diarios")).toBe(false);
    expect(exploreItems.some((item) => item.module === "DAILY_GAMES")).toBe(false);
    expect(exploreItems.some((item) => item.notifies === "DAILY_GAMES")).toBe(false);
  });

  it("mostra Minigames com ícone de jogo no lugar de Experiências", () => {
    const minigames = exploreItems.find((item) => item.href === "/experiencias");
    expect(minigames).toBeDefined();
    expect(minigames?.text.label).toBe("Minigames");
    expect(minigames?.icon).toBe(Gamepad2);
    expect(minigames?.keywords).toEqual(expect.arrayContaining(["minigames", "jogos rapidos"]));
    expect(exploreItems.some((item) => item.text.label === "Experiências")).toBe(false);
    expect(exploreItems.filter((item) => item.href === "/experiencias")).toHaveLength(1);
  });
});
