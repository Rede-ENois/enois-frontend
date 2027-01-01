import { describe, expect, it } from "vitest";

import { planCallTopology, ringNeighbors } from "./call-topology";

describe("planCallTopology", () => {
  it("monta malha completa até quatro pessoas, sempre incluindo quem está nesta ponta", () => {
    expect(planCallTopology([], "a")).toEqual({ topology: "mesh", peers: [] });
    expect(planCallTopology(["b"], "a")).toEqual({ topology: "mesh", peers: ["b"] });
    expect(planCallTopology(["b", "a", "b"], "a")).toEqual({ topology: "mesh", peers: ["b"] });
    expect(planCallTopology(["d", "b", "c", "a"], "b")).toEqual({
      topology: "mesh",
      peers: ["a", "c", "d"],
    });
  });

  it("acima de quatro pessoas fecha um anel determinístico pelos vizinhos da ordem dos ids", () => {
    const ids = ["e", "b", "d", "a", "c"];
    expect(planCallTopology(ids, "c")).toEqual({ topology: "relay", peers: ["b", "d"] });
    expect(planCallTopology(ids, "a")).toEqual({ topology: "relay", peers: ["e", "b"] });
    expect(planCallTopology(ids, "e")).toEqual({ topology: "relay", peers: ["d", "a"] });
  });

  it("ignora repetidos e quem ainda não veio no roster, sem mudar o anel", () => {
    const ids = ["b", "a", "b", "d", "a", "e", "c"];
    expect(planCallTopology(ids, "c")).toEqual({ topology: "relay", peers: ["b", "d"] });
    expect(planCallTopology(["a", "b", "c", "d", "e"], "f")).toEqual({
      topology: "relay",
      peers: ["e", "a"],
    });
  });

  it("não escolhe ninguém como hub: cada ponta tem exatamente duas conexões no anel", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const peers = ids.map((id) => planCallTopology(ids, id).peers);
    expect(peers.every((list) => list.length === 2)).toBe(true);
    expect(peers.flat().sort()).toEqual([
      "a",
      "a",
      "b",
      "b",
      "c",
      "c",
      "d",
      "d",
      "e",
      "e",
      "f",
      "f",
    ]);
  });
});

describe("ringNeighbors", () => {
  it("não tem vizinhos de anel quando a sala cabe na malha", () => {
    expect(ringNeighbors(["a", "b", "c", "d"], "b")).toEqual({ prev: null, next: null });
    expect(ringNeighbors([], "a")).toEqual({ prev: null, next: null });
  });

  it("devolve anterior e próximo com volta no início e no fim do anel", () => {
    const ids = ["d", "b", "e", "a", "c"];
    expect(ringNeighbors(ids, "a")).toEqual({ prev: "e", next: "b" });
    expect(ringNeighbors(ids, "c")).toEqual({ prev: "b", next: "d" });
    expect(ringNeighbors(ids, "e")).toEqual({ prev: "d", next: "a" });
  });

  it("ordena e deduplica o roster antes de achar os vizinhos", () => {
    const ids = ["b", "a", "b", "d", "a", "e", "c"];
    expect(ringNeighbors(ids, "c")).toEqual({ prev: "b", next: "d" });
    expect(ringNeighbors(["a", "b", "c", "d", "e"], "f")).toEqual({ prev: "e", next: "a" });
  });
});
