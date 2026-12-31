import { describe, expect, it } from "vitest";

import { isProtectedPath, shouldLeaveAuth, shouldLeaveLanding } from "./require-auth";

describe("shouldLeaveAuth", () => {
  it("manda quem tem sessão de /entrar para o feed", () => {
    expect(shouldLeaveAuth("/entrar", true, undefined)).toBe(true);
    expect(shouldLeaveAuth("/entrar", true, {})).toBe(true);
  });

  it("deixa o visitante ver o login e o cadastro", () => {
    expect(shouldLeaveAuth("/entrar", false, undefined)).toBe(false);
  });

  it("deixa passar o aviso de sessão encerrada e o de chaves pós-troca de senha", () => {
    expect(shouldLeaveAuth("/entrar", true, { sessao: "encerrada" })).toBe(false);
    expect(shouldLeaveAuth("/entrar", true, { aviso: "chaves" })).toBe(false);
  });

  it("não mexe em nenhuma outra rota", () => {
    expect(shouldLeaveAuth("/feed", true, undefined)).toBe(false);
    expect(shouldLeaveAuth("/auth/reset", true, undefined)).toBe(false);
  });
});

describe("shouldLeaveLanding", () => {
  it("manda quem tem sessão da landing para o feed", () => {
    expect(shouldLeaveLanding("/", true, false)).toBe(true);
  });

  it("deixa a landing para o visitante", () => {
    expect(shouldLeaveLanding("/", false, false)).toBe(false);
  });

  it("não desvia quando há um destino de push pendente na query", () => {
    expect(shouldLeaveLanding("/", true, true)).toBe(false);
  });

  it("não mexe em nenhuma outra rota", () => {
    expect(shouldLeaveLanding("/feed", true, false)).toBe(false);
    expect(shouldLeaveLanding("/perfil/enois", true, false)).toBe(false);
  });
});

describe("isProtectedPath", () => {
  it("leva o catálogo de figurinhas ao login, porque a API exige sessão para listar", () => {
    expect(isProtectedPath("/figurinhas")).toBe(true);
  });

  it("não confunde o catálogo com outro caminho que começa igual", () => {
    expect(isProtectedPath("/figurinhas-antigas")).toBe(false);
  });

  it("cobre as listas e os painéis que só existem com conta", () => {
    expect(isProtectedPath("/silenciados")).toBe(true);
    expect(isProtectedPath("/denuncias")).toBe(true);
    expect(isProtectedPath("/penalidades")).toBe(true);
    expect(isProtectedPath("/moderador")).toBe(true);
    expect(isProtectedPath("/moderacao")).toBe(true);
    expect(isProtectedPath("/moderacao/report_1")).toBe(true);
    expect(isProtectedPath("/admin/documentos")).toBe(true);
    expect(isProtectedPath("/blog/post/new")).toBe(true);
    expect(isProtectedPath("/blog/post/post_1")).toBe(true);
    expect(isProtectedPath("/bancos-de-talentos")).toBe(true);
    expect(isProtectedPath("/bancos-de-talentos/bank_1")).toBe(true);
  });

  it("não confunde o editor de post com a leitura pública do blog", () => {
    expect(isProtectedPath("/blog/ana")).toBe(false);
    expect(isProtectedPath("/blogs")).toBe(false);
    expect(isProtectedPath("/blog/postal")).toBe(false);
  });

  it("deixa o convite de supervisão parental abrir para o responsável logar depois", () => {
    expect(isProtectedPath("/responsavel")).toBe(false);
  });
});
