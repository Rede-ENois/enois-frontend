import { describe, expect, it } from "vitest";

import { connectionMatches, filterConnections } from "./connection-search";

const users = [
  { id: "1", name: "Ana Souza", username: "anasouza" },
  { id: "2", name: "João Pereira", username: "joaop" },
  { id: "3", name: "Maria Lima", username: "maria.lima" },
];

describe("connectionMatches", () => {
  it("ignora caixa e acento no nome", () => {
    expect(connectionMatches(users[1]!, "JOAO")).toBe(true);
    expect(connectionMatches(users[0]!, "sOuZa")).toBe(true);
  });

  it("acha pelo @usuário com ou sem @", () => {
    expect(connectionMatches(users[2]!, "@maria.lima")).toBe(true);
    expect(connectionMatches(users[2]!, "LIMA")).toBe(true);
    expect(connectionMatches(users[2]!, "souza")).toBe(false);
  });

  it("termo vazio ou só @ não filtra", () => {
    expect(connectionMatches(users[0]!, "  ")).toBe(true);
    expect(connectionMatches(users[0]!, "@")).toBe(true);
  });
});

describe("filterConnections", () => {
  it("mantém a ordem do servidor e devolve só quem bate", () => {
    expect(filterConnections(users, "lima").map((user) => user.id)).toEqual(["3"]);
    expect(filterConnections(users, "a").map((user) => user.id)).toEqual(["1", "2", "3"]);
    expect(filterConnections(users, "zzz")).toEqual([]);
  });

  it("sem termo devolve todas", () => {
    expect(filterConnections(users, " ")).toHaveLength(3);
  });
});
