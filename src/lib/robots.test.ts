import { describe, expect, it } from "vitest";

import { ROBOTS_DISALLOWED_PATHS, buildRobotsTxt } from "./robots";

describe("robots.txt", () => {
  it("abre o site e aponta o sitemap absoluto em https, sem depender do Host da requisição", () => {
    const txt = buildRobotsTxt({ siteUrl: "https://enois.ia.br/" });

    expect(txt).toContain("User-agent: *\nAllow: /");
    expect(txt).toContain("Sitemap: https://enois.ia.br/sitemap.xml");
    // A barra final do siteUrl não vira barra dupla.
    expect(txt).not.toContain("ia.br//");
  });

  it("barra as telas que pedem sessão e deixa o conteúdo público aberto", () => {
    const txt = buildRobotsTxt({ siteUrl: "https://enois.ia.br" });

    for (const path of ["/feed", "/conta", "/configuracoes", "/admin", "/auth/", "/vagas/minhas"]) {
      expect(txt).toContain(`Disallow: ${path}`);
    }
    // O conteúdo que vive de busca continua liberado: nada de Disallow em post, perfil, blog ou vaga.
    expect(txt).not.toMatch(/Disallow: \/post/);
    expect(txt).not.toMatch(/Disallow: \/perfil/);
    expect(txt).not.toMatch(/Disallow: \/blog\b/);
    expect(txt).not.toMatch(/Disallow: \/vagas(\n|$)/);
  });

  it("libera explicitamente os rastreadores sociais (a miniatura do link depende deles)", () => {
    const txt = buildRobotsTxt({ siteUrl: "https://enois.ia.br" });

    for (const agent of ["WhatsApp", "TelegramBot", "Twitterbot", "LinkedInBot"]) {
      expect(txt).toContain(`User-agent: ${agent}\nAllow: /`);
    }
  });

  it("toda rota bloqueada aparece como uma linha Disallow só", () => {
    const txt = buildRobotsTxt({ siteUrl: "https://enois.ia.br" });
    const disallowLines = txt.split("\n").filter((line) => line.startsWith("Disallow: "));

    expect(disallowLines).toHaveLength(ROBOTS_DISALLOWED_PATHS.length);
  });
});
