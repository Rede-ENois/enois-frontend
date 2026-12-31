/** Regras puras das experiências: testáveis sem DOM. */

export const RECEITAS: Record<string, string> = {
  "Agua+Fogo": "Vapor",
  "Agua+Terra": "Lama",
  "Fogo+Terra": "Ceramica",
  "Ar+Fogo": "Fumaca",
  "Agua+Ar": "Chuva",
  "Lama+Fogo": "Tijolo",
  "Vapor+Terra": "Geiser",
  "Chuva+Terra": "Planta",
  "Planta+Fogo": "Churrasco",
  "Fumaca+Ar": "Nuvem",
  "Nuvem+Chuva": "Tempestade",
};

export function misturar(a: string, b: string): string | null {
  if (!a || !b || a === b) return null;
  return RECEITAS[[a, b].sort().join("+")] ?? null;
}

export const REGRAS_SENHA: { texto: string; ok: (v: string) => boolean }[] = [
  { texto: "6 caracteres ou mais", ok: (v) => v.length >= 6 },
  { texto: "pelo menos um número", ok: (v) => /\d/.test(v) },
  { texto: "uma letra maiúscula", ok: (v) => /[A-Z]/.test(v) },
  { texto: "um símbolo (!@#$%)", ok: (v) => /[!@#$%]/.test(v) },
  { texto: "sem a letra A", ok: (v) => !/[aA]/.test(v) },
  { texto: "termina com número", ok: (v) => /\d$/.test(v) },
  {
    texto: "sem letras repetidas",
    ok: (v) =>
      new Set(v.replace(/[^A-Za-z]/g, "").toUpperCase()).size ===
      v.replace(/[^A-Za-z]/g, "").length,
  },
];

export function regrasQueFalharam(senha: string, quantidade: number): number[] {
  return REGRAS_SENHA.slice(0, quantidade)
    .map((regra, indice) => (regra.ok(senha) ? -1 : indice))
    .filter((indice) => indice >= 0);
}

export function pontuacaoNaMosca(tamanho: number): { pontos: number; rotulo: string } {
  if (tamanho >= 78) return { pontos: 100, rotulo: "Na mosca!" };
  if (tamanho >= 48) return { pontos: 70, rotulo: "Boa pontaria" };
  if (tamanho >= 24) return { pontos: 40, rotulo: "De raspão" };
  return { pontos: 10, rotulo: "Quase escapou" };
}

export function dicaTemperatura(distancia: number): string {
  if (distancia === 0) return "Acertou!";
  if (distancia <= 8) return "Tá quente!";
  if (distancia <= 25) return "Tá morno.";
  return "Tá frio.";
}

export function pontuacaoTorrada(felicidade: number, gasto: number, orcamento: number): number {
  const bonusMeta = gasto >= orcamento * 0.8 ? 50 : 0;
  const bonusSobra = Math.floor((orcamento - gasto) / 5);
  return Math.max(0, felicidade * 10 + bonusMeta + bonusSobra);
}
