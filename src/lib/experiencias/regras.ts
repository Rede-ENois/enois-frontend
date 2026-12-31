import type { Aleatorio } from "@/types/experiencias/aleatorio";
import type { CelulaCircuito } from "@/types/experiencias/celula-circuito";
import type { ItemLeilao } from "@/types/experiencias/item-leilao";
import type { LoteLeilao } from "@/types/experiencias/lote-leilao";
import type { NivelCalor } from "@/types/experiencias/nivel-calor";
import type { Peixe } from "@/types/experiencias/peixe";
import type { Produto } from "@/types/experiencias/produto";
import type { Receita } from "@/types/experiencias/receita";

/**
 * Regras puras das experiências interativas do Énóis.
 *
 * Ficam separadas da interface para serem testadas sem DOM e para a pontuação máxima de cada
 * jogo ficar documentada — o backend recusa qualquer envio acima do teto.
 */

export function embaralhar<T>(lista: readonly T[], rng: Aleatorio = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/* ------------------------------------------------------------------ Mistureba */

export const ELEMENTOS_BASE = ["Agua", "Fogo", "Terra", "Ar"] as const;

export const RECEITAS = [
  { a: "Agua", b: "Fogo", resultado: "Vapor" },
  { a: "Agua", b: "Terra", resultado: "Lama" },
  { a: "Fogo", b: "Terra", resultado: "Ceramica" },
  { a: "Ar", b: "Fogo", resultado: "Fumaca" },
  { a: "Agua", b: "Ar", resultado: "Chuva" },
  { a: "Lama", b: "Fogo", resultado: "Tijolo" },
  { a: "Vapor", b: "Terra", resultado: "Geiser" },
  { a: "Chuva", b: "Terra", resultado: "Planta" },
  { a: "Planta", b: "Fogo", resultado: "Churrasco" },
  { a: "Fumaca", b: "Ar", resultado: "Nuvem" },
  { a: "Nuvem", b: "Chuva", resultado: "Tempestade" },
  { a: "Vapor", b: "Ar", resultado: "Neblina" },
  { a: "Ceramica", b: "Fogo", resultado: "Vidro" },
  { a: "Tijolo", b: "Fogo", resultado: "Vulcao" },
  { a: "Planta", b: "Terra", resultado: "Arvore" },
  { a: "Arvore", b: "Fogo", resultado: "Carvao" },
  { a: "Lama", b: "Ar", resultado: "Seca" },
  { a: "Vidro", b: "Chuva", resultado: "Espelho" },
] as const;

export const NOMES_ELEMENTOS: Record<string, { rotulo: string; emoji: string }> = {
  Agua: { rotulo: "Água", emoji: "💧" },
  Fogo: { rotulo: "Fogo", emoji: "🔥" },
  Terra: { rotulo: "Terra", emoji: "🪴" },
  Ar: { rotulo: "Ar", emoji: "💨" },
  Vapor: { rotulo: "Vapor", emoji: "♨️" },
  Lama: { rotulo: "Lama", emoji: "🟤" },
  Ceramica: { rotulo: "Cerâmica", emoji: "🏺" },
  Fumaca: { rotulo: "Fumaça", emoji: "🌫️" },
  Chuva: { rotulo: "Chuva", emoji: "🌧️" },
  Tijolo: { rotulo: "Tijolo", emoji: "🧱" },
  Geiser: { rotulo: "Gêiser", emoji: "⛲" },
  Planta: { rotulo: "Planta", emoji: "🌱" },
  Churrasco: { rotulo: "Churrasco", emoji: "🍖" },
  Nuvem: { rotulo: "Nuvem", emoji: "☁️" },
  Tempestade: { rotulo: "Tempestade", emoji: "⛈️" },
  Neblina: { rotulo: "Neblina", emoji: "🌁" },
  Vidro: { rotulo: "Vidro", emoji: "🪟" },
  Vulcao: { rotulo: "Vulcão", emoji: "🌋" },
  Arvore: { rotulo: "Árvore", emoji: "🌳" },
  Carvao: { rotulo: "Carvão", emoji: "🪨" },
  Seca: { rotulo: "Seca", emoji: "🏜️" },
  Espelho: { rotulo: "Espelho", emoji: "🪞" },
};

export const META_MISTUREBA = 8;
export const COMBUSTIVEL_INICIAL = 14;

export function rotuloElemento(chave: string): string {
  return NOMES_ELEMENTOS[chave]?.rotulo ?? chave;
}

export function emojiElemento(chave: string): string {
  return NOMES_ELEMENTOS[chave]?.emoji ?? "✨";
}

export function misturar(a: string, b: string): string | null {
  if (!a || !b || a === b) return null;
  const par = [a, b].sort().join("+");
  for (const receita of RECEITAS) {
    if ([receita.a, receita.b].sort().join("+") === par) return receita.resultado;
  }
  return null;
}

/** Cada descoberta nova vale 100; o melhor combo de descobertas seguidas soma 25 por acerto. */
export function pontuacaoMistureba(descobertas: number, melhorCombo: number): number {
  return descobertas * 100 + melhorCombo * 25;
}

/* ------------------------------------------------------------ Senha do Inferno */

export const REGRAS_SENHA: { texto: string; ok: (v: string) => boolean }[] = [
  { texto: "6 caracteres ou mais", ok: (v) => v.length >= 6 },
  { texto: "pelo menos um número", ok: (v) => /\d/.test(v) },
  { texto: "uma letra maiúscula", ok: (v) => /[A-Z]/.test(v) },
  { texto: "um símbolo (!@#$%)", ok: (v) => /[!@#$%]/.test(v) },
  { texto: "sem a letra A", ok: (v) => !/[aA]/.test(v) },
  { texto: "termina com número", ok: (v) => /\d$/.test(v) },
  {
    texto: "sem letras repetidas",
    ok: (v) => {
      const letras = v.replace(/[^A-Za-z]/g, "");
      return new Set(letras.toUpperCase()).size === letras.length;
    },
  },
];

export const SENHA_TENTATIVAS = 3;

export function regrasQueFalharam(senha: string, quantidade: number): number[] {
  return REGRAS_SENHA.slice(0, quantidade)
    .map((regra, indice) => (regra.ok(senha) ? -1 : indice))
    .filter((indice) => indice >= 0);
}

export function pontuacaoSenha(
  regrasVencidas: number,
  venceu: boolean,
  tentativasRestantes: number,
): number {
  return regrasVencidas * 100 + (venceu ? tentativasRestantes * 25 : 0);
}

/* ------------------------------------------------------------------- Na Mosca */

export const MOSCA_ALVOS = 10;
export const MOSCA_VIDAS = 3;

/** Distância do clique relativa ao raio do alvo (0 = centro, 1 = borda). */
export function pontuacaoNaMosca(distanciaRelativa: number): { pontos: number; rotulo: string } {
  if (distanciaRelativa <= 0.35) return { pontos: 100, rotulo: "Na mosca!" };
  if (distanciaRelativa <= 0.7) return { pontos: 70, rotulo: "Boa pontaria" };
  if (distanciaRelativa <= 1) return { pontos: 40, rotulo: "De raspão" };
  return { pontos: 0, rotulo: "Errou" };
}

/* ---------------------------------------------------------------- Torrar Tudo */

export const CATALOGO_TORRAR: Produto[] = [
  { id: "pastel", nome: "Pastel de feira", emoji: "🥟", preco: 8, felicidade: 3 },
  { id: "coxinha", nome: "Coxinha gigante", emoji: "🍗", preco: 12, felicidade: 4 },
  { id: "cafe", nome: "Café especial", emoji: "☕", preco: 16, felicidade: 5 },
  { id: "livro", nome: "Livro novo", emoji: "📚", preco: 22, felicidade: 6 },
  { id: "show", nome: "Ingresso de show", emoji: "🎫", preco: 35, felicidade: 9 },
  { id: "fone", nome: "Fone importado", emoji: "🎧", preco: 45, felicidade: 10 },
  { id: "tenis", nome: "Tênis novo", emoji: "👟", preco: 40, felicidade: 9 },
  { id: "pizza", nome: "Pizza com os amigos", emoji: "🍕", preco: 28, felicidade: 7 },
  { id: "curso", nome: "Curso online", emoji: "🧑‍🏫", preco: 30, felicidade: 7 },
  { id: "pet", nome: "Ração para o pet", emoji: "🐶", preco: 18, felicidade: 5 },
  { id: "chaveiro", nome: "Chaveiro de lembrança", emoji: "🔑", preco: 5, felicidade: 2 },
  { id: "viagem", nome: "Viagem de ônibus", emoji: "🚌", preco: 38, felicidade: 8 },
];

export const ORCAMENTO_INICIAL = 100;
export const TORRAR_RODADAS = 8;
export const CONTAS_TORRAR: Record<number, { nome: string; valor: number; emoji: string }> = {
  3: { nome: "Conta de luz", valor: 25, emoji: "💡" },
  6: { nome: "Conta de água", valor: 35, emoji: "🚿" },
};

/** Cada rodada sorteia 3 ofertas distintas; a sequência vale para a partida toda. */
export function ofertasTorrar(rng: Aleatorio = Math.random): Produto[][] {
  const rodadas: Produto[][] = [];
  for (let rodada = 1; rodada <= TORRAR_RODADAS; rodada += 1) {
    rodadas.push(embaralhar(CATALOGO_TORRAR, rng).slice(0, 3));
  }
  return rodadas;
}

/**
 * Com as contas pagas: 10 por felicidade e 1 a cada R$ 5 de sobra.
 * Sem conseguir pagar as contas no fim: metade dos pontos de felicidade.
 */
export function pontuacaoTorrada(felicidade: number, sobra: number, contasPagas: boolean): number {
  if (!contasPagas) return Math.max(0, felicidade * 5);
  return Math.max(0, felicidade * 10 + Math.floor(Math.max(0, sobra) / 5));
}

/* ----------------------------------------------------------------- Mete Marcha */

export const PALAVRAS_MARCHA = [
  "SAUDADE",
  "CARNAVAL",
  "FEIJOADA",
  "MALANDRO",
  "PASTEL",
  "GAROA",
  "SERTAO",
  "BRASIL",
  "FUTEBOL",
  "CAFE",
  "PRAIA",
  "FAROFA",
  "MOQUECA",
  "ACAI",
  "BOSSA",
  "CAPOEIRA",
  "MARMITA",
  "RODIZIO",
  "PIPOCA",
  "CERVEJA",
  "DOMINGO",
  "VARREDURA",
] as const;

export const MARCHA_TEMPO = 35;
export const MARCHA_PALAVRAS = 12;

export function palavrasDaCorrida(rng: Aleatorio = Math.random): string[] {
  return embaralhar(PALAVRAS_MARCHA, rng).slice(0, MARCHA_PALAVRAS);
}

export function pontuacaoPalavra(combo: number): number {
  return 50 + combo * 10;
}

export function bonusTempoMarcha(segundosRestantes: number): number {
  return Math.max(0, segundosRestantes) * 5;
}

/* ---------------------------------------------------------------- Tá Ligado? */

export const LIGADO_NIVEIS = 8;
export const LIGADO_VIDAS = 3;

export function tamanhoSequencia(nivel: number): number {
  return nivel + 2;
}

export function gerarSequencia(tamanho: number, rng: Aleatorio = Math.random): number[] {
  const sequencia: number[] = [];
  let anterior = -1;
  for (let i = 0; i < tamanho; i += 1) {
    let valor = Math.floor(rng() * 4);
    // Evita três repetições seguidas para a sequência não virar um bloco único.
    if (valor === anterior && i >= 2 && sequencia[i - 2] === valor) valor = (valor + 1) % 4;
    sequencia.push(valor);
    anterior = valor;
  }
  return sequencia;
}

export function pontuacaoLigado(nivel: number): number {
  return nivel * 50;
}

/* ------------------------------------------------------------------ Deu Ruim */

export const RECEITAS_COZINHA: Receita[] = [
  {
    nome: "Miojo",
    emoji: "🍜",
    passos: [
      { texto: "Ferver a água", emoji: "🫧" },
      { texto: "Colocar o macarrão", emoji: "🍝" },
      { texto: "Cozinhar 3 minutos", emoji: "⏱️" },
      { texto: "Escorrer a água", emoji: "🥣" },
      { texto: "Misturar o tempero", emoji: "🧂" },
      { texto: "Servir", emoji: "🍽️" },
    ],
  },
  {
    nome: "Pastel",
    emoji: "🥟",
    passos: [
      { texto: "Abrir a massa", emoji: "🫓" },
      { texto: "Rechear com carne", emoji: "🥩" },
      { texto: "Fechar o pastel", emoji: "🤏" },
      { texto: "Aquecer o óleo", emoji: "🔥" },
      { texto: "Fritar até dourar", emoji: "🍳" },
      { texto: "Escorrer no papel", emoji: "🧻" },
      { texto: "Servir", emoji: "🍽️" },
    ],
  },
  {
    nome: "Brigadeiro",
    emoji: "🍫",
    passos: [
      { texto: "Colocar leite condensado", emoji: "🥛" },
      { texto: "Adicionar chocolate", emoji: "🍫" },
      { texto: "Misturar no fogo", emoji: "🥄" },
      { texto: "Mexer até desgrudar", emoji: "💪" },
      { texto: "Espalhar no prato", emoji: "🍽️" },
      { texto: "Fazer as bolinhas", emoji: "🍡" },
      { texto: "Passar no granulado", emoji: "🍬" },
    ],
  },
  {
    nome: "Feijoada",
    emoji: "🫘",
    passos: [
      { texto: "Deixar o feijão de molho", emoji: "💧" },
      { texto: "Cozinhar o feijão", emoji: "🫘" },
      { texto: "Dourar a cebola", emoji: "🧅" },
      { texto: "Adicionar as carnes", emoji: "🥓" },
      { texto: "Cozinhar em fogo baixo", emoji: "🔥" },
      { texto: "Temperar", emoji: "🧂" },
      { texto: "Servir com arroz", emoji: "🍚" },
    ],
  },
];

export const DEURUIM_TEMPO = 60;
export const DEURUIM_VIDAS = 3;
export const DEURUIM_PEDIDOS = 4;

export function pedidosDeuRuim(rng: Aleatorio = Math.random): Receita[] {
  return embaralhar(RECEITAS_COZINHA, rng).slice(0, DEURUIM_PEDIDOS);
}

export function pontuacaoDeuRuim(passos: number, receitasCompletas: number): number {
  return passos * 20 + receitasCompletas * 100;
}

/* ------------------------------------------------------- Tá Quente / Tá Frio */

export const QUENTE_FAIXAS = [100, 200, 500] as const;
export const QUENTE_PALPITES = 6;
export const QUENTE_TEMPO = 25;

export function dicaTemperatura(
  distancia: number,
  maximo: number,
): { rotulo: string; nivel: NivelCalor } {
  if (distancia === 0) return { rotulo: "Acertou na mosca!", nivel: 4 };
  const proporcao = distancia / Math.max(1, maximo);
  if (proporcao <= 0.02) return { rotulo: "Fervendo!", nivel: 4 };
  if (proporcao <= 0.06) return { rotulo: "Tá quente!", nivel: 3 };
  if (proporcao <= 0.15) return { rotulo: "Tá morno.", nivel: 2 };
  if (proporcao <= 0.3) return { rotulo: "Tá frio.", nivel: 1 };
  return { rotulo: "Congelando...", nivel: 0 };
}

export function pontuacaoQuente(palpitesUsados: number): number {
  const restantes = Math.max(0, QUENTE_PALPITES - palpitesUsados);
  return 60 + restantes * 10;
}

/* --------------------------------------------------------------------- Bateria */

export const RITMO_NOTAS = 36;
const INTERVALOS_RITMO = [520, 420, 650, 380, 520, 760];

/** Tempos (ms a partir do início) das 36 batidas; a soma dos intervalos fecha ~21s. */
export const BATIDAS_RITMO: number[] = (() => {
  const tempos: number[] = [];
  let atual = 1500;
  for (let i = 0; i < RITMO_NOTAS; i += 1) {
    tempos.push(atual);
    atual += INTERVALOS_RITMO[i % INTERVALOS_RITMO.length]!;
  }
  return tempos;
})();

export const RITMO_DURACAO = BATIDAS_RITMO[RITMO_NOTAS - 1]! + 1500;

export function julgarTempo(deltaMs: number): { pontos: number; rotulo: string } {
  const absoluto = Math.abs(deltaMs);
  if (absoluto <= 90) return { pontos: 100, rotulo: "PERFEITO" };
  if (absoluto <= 180) return { pontos: 60, rotulo: "BOM" };
  if (absoluto <= 260) return { pontos: 30, rotulo: "OK" };
  return { pontos: 0, rotulo: "ERROU" };
}

/* -------------------------------------------------------------------- Pescaria */

export const PEIXES: Peixe[] = [
  { nome: "Lambari", emoji: "🐟", pontos: 50, forca: 0.8, chance: 0.3 },
  { nome: "Tilápia", emoji: "🐠", pontos: 100, forca: 1, chance: 0.28 },
  { nome: "Pintado", emoji: "🐡", pontos: 150, forca: 1.18, chance: 0.2 },
  { nome: "Dourado", emoji: "🦈", pontos: 200, forca: 1.35, chance: 0.14 },
  { nome: "Pirarucu", emoji: "🐋", pontos: 300, forca: 1.55, chance: 0.08 },
];

export const PESCA_ISCAS = 6;
export const PESCA_JANELA = 900;

export function sortearPeixe(rng: Aleatorio = Math.random): Peixe {
  let roleta = rng();
  for (const peixe of PEIXES) {
    roleta -= peixe.chance;
    if (roleta <= 0) return peixe;
  }
  return PEIXES[PEIXES.length - 1]!;
}

/** Peixe fisgado com a linha sempre abaixo de 65 de tensão rende 50% de bônus. */
export function pontuacaoPeixe(base: number, tensaoMaxima: number): number {
  return tensaoMaxima <= 65 ? Math.round(base * 1.5) : base;
}

/* -------------------------------------------------------------------- Circuito */

export const CIRCUITO_TAMANHO = 5;
export const CIRCUITO_TEMPO = 75;

export const NORTE = 1;
export const LESTE = 2;
export const SUL = 4;
export const OESTE = 8;

/** Gira uma máscara de conexões 90° no sentido horário. */
export function girarMascara(mask: number): number {
  return ((mask << 1) & 15) | ((mask >> 3) & 1);
}

function indice(x: number, y: number, n: number) {
  return y * n + x;
}

function celulasVizinhas(i: number, n: number): { indice: number; bit: number; oposto: number }[] {
  const x = i % n;
  const y = Math.floor(i / n);
  const lista: { indice: number; bit: number; oposto: number }[] = [];
  if (y > 0) lista.push({ indice: indice(x, y - 1, n), bit: NORTE, oposto: SUL });
  if (x < n - 1) lista.push({ indice: indice(x + 1, y, n), bit: LESTE, oposto: OESTE });
  if (y < n - 1) lista.push({ indice: indice(x, y + 1, n), bit: SUL, oposto: NORTE });
  if (x > 0) lista.push({ indice: indice(x - 1, y, n), bit: OESTE, oposto: LESTE });
  return lista;
}

function caminhoCircuito(n: number, rng: Aleatorio): number[] {
  const alvo = n * n - 1;
  const visitados = new Set<number>([0]);
  const caminho: number[] = [0];
  const buscar = (atual: number): boolean => {
    if (atual === alvo) return true;
    const opcoes = embaralhar(celulasVizinhas(atual, n), rng);
    for (const opcao of opcoes) {
      if (visitados.has(opcao.indice)) continue;
      visitados.add(opcao.indice);
      caminho.push(opcao.indice);
      if (buscar(opcao.indice)) return true;
      caminho.pop();
      visitados.delete(opcao.indice);
    }
    return false;
  };
  buscar(0);
  return caminho;
}

const FORMAS_CIRCUITO = [
  NORTE | SUL,
  LESTE | OESTE,
  NORTE | LESTE,
  LESTE | SUL,
  SUL | OESTE,
  OESTE | NORTE,
  NORTE | LESTE | OESTE,
  NORTE | LESTE | SUL,
  LESTE | SUL | OESTE,
  NORTE | SUL | OESTE,
];

/** Verifica se a energia da entrada (oeste da primeira célula) chega até a última célula. */
export function circuitoResolvido(celulas: readonly CelulaCircuito[], n: number): boolean {
  const alvo = n * n - 1;
  const pilha = [0];
  const vistos = new Set<number>([0]);
  while (pilha.length > 0) {
    const i = pilha.pop()!;
    if (i === alvo) return true;
    const mask = celulas[i]?.mask ?? 0;
    for (const vizinha of celulasVizinhas(i, n)) {
      if ((mask & vizinha.bit) === 0) continue;
      if ((celulas[vizinha.indice]?.mask ?? 0) & vizinha.oposto) {
        if (!vistos.has(vizinha.indice)) {
          vistos.add(vizinha.indice);
          pilha.push(vizinha.indice);
        }
      }
    }
  }
  return false;
}

/** Gera um tabuleiro sempre solucionável: um caminho da entrada até a lâmpada é traçado e girado. */
export function gerarCircuito(
  rng: Aleatorio = Math.random,
  n = CIRCUITO_TAMANHO,
): CelulaCircuito[] {
  for (let tentativa = 0; tentativa < 30; tentativa += 1) {
    const caminho = caminhoCircuito(n, rng);
    const celulas: CelulaCircuito[] = Array.from({ length: n * n }, () => ({
      mask: 0,
      travada: false,
    }));
    for (let pos = 0; pos < caminho.length; pos += 1) {
      const i = caminho[pos]!;
      let mask = 0;
      const anterior = pos > 0 ? caminho[pos - 1]! : null;
      const proximo = pos < caminho.length - 1 ? caminho[pos + 1]! : null;
      if (pos === 0) mask |= OESTE;
      if (pos === caminho.length - 1) mask |= LESTE;
      for (const vizinha of celulasVizinhas(i, n)) {
        if (vizinha.indice === anterior || vizinha.indice === proximo) mask |= vizinha.bit;
      }
      celulas[i] = { mask, travada: pos === 0 || pos === caminho.length - 1 };
    }
    for (let i = 0; i < celulas.length; i += 1) {
      if (celulas[i]!.mask !== 0) {
        if (celulas[i]!.travada) continue;
        let voltas = 1 + Math.floor(rng() * 3);
        let mask = celulas[i]!.mask;
        while (voltas > 0) {
          mask = girarMascara(mask);
          voltas -= 1;
        }
        celulas[i] = { mask, travada: false };
        continue;
      }
      const forma = FORMAS_CIRCUITO[Math.floor(rng() * FORMAS_CIRCUITO.length)]!;
      let voltas = Math.floor(rng() * 4);
      let mask = forma;
      while (voltas > 0) {
        mask = girarMascara(mask);
        voltas -= 1;
      }
      celulas[i] = { mask, travada: false };
    }
    if (!circuitoResolvido(celulas, n)) return celulas;
  }
  // Fallback determinístico: um caminho em L (direita até o fim, depois desce).
  const n2 = n * n;
  const celulas: CelulaCircuito[] = Array.from({ length: n2 }, () => ({ mask: 0, travada: false }));
  const caminhoL: number[] = [];
  for (let x = 0; x < n; x += 1) caminhoL.push(indice(x, n - 1, n));
  for (let y = n - 2; y >= 0; y -= 1) caminhoL.push(indice(n - 1, y, n));
  for (let pos = 0; pos < caminhoL.length; pos += 1) {
    const i = caminhoL[pos]!;
    let mask = 0;
    const anterior = pos > 0 ? caminhoL[pos - 1]! : null;
    const proximo = pos < caminhoL.length - 1 ? caminhoL[pos + 1]! : null;
    for (const vizinha of celulasVizinhas(i, n)) {
      if (vizinha.indice === anterior || vizinha.indice === proximo) mask |= vizinha.bit;
    }
    celulas[i] = { mask, travada: pos === 0 || pos === caminhoL.length - 1 };
  }
  return celulas;
}

export function pontuacaoCircuito(movimentos: number, segundosRestantes: number): number {
  return Math.max(
    100,
    500 + Math.max(0, segundosRestantes) * 10 - Math.max(0, movimentos - 8) * 10,
  );
}

/* --------------------------------------------------------------------- Leilão */

export const ITENS_LEILAO: ItemLeilao[] = [
  {
    nome: "Relógio de pulso antigo",
    emoji: "⌚",
    pista: "Marca antiga, funciona",
    minimo: 60,
    maximo: 140,
  },
  {
    nome: "Guitarra com cordas novas",
    emoji: "🎸",
    pista: "Pouco uso, som limpo",
    minimo: 80,
    maximo: 180,
  },
  { nome: "Bicicleta aro 29", emoji: "🚲", pista: "Freios revisados", minimo: 110, maximo: 230 },
  {
    nome: "Quadro de pintor desconhecido",
    emoji: "🖼️",
    pista: "Assinatura ilegível",
    minimo: 40,
    maximo: 220,
  },
  { nome: "Notebook usado", emoji: "💻", pista: "Bateria segura 2h", minimo: 150, maximo: 320 },
  { nome: "Violão de feira", emoji: "🪕", pista: "Corda folgada", minimo: 30, maximo: 90 },
  {
    nome: "Panela de ferro herdada",
    emoji: "🍳",
    pista: "Ferrugem de estimação",
    minimo: 25,
    maximo: 70,
  },
  { nome: "Tênis importado seminovo", emoji: "👟", pista: "Número 42", minimo: 50, maximo: 130 },
  { nome: "Kit de ferramentas", emoji: "🧰", pista: "Faltam duas chaves", minimo: 45, maximo: 110 },
  { nome: "Câmera analógica", emoji: "📷", pista: "Lente sem risco", minimo: 55, maximo: 160 },
];

export const LEILAO_ORCAMENTO = 300;
export const LEILAO_LOTES = 5;
export const LEILAO_INCREMENTO = 10;

export function criarLotesLeilao(rng: Aleatorio = Math.random): LoteLeilao[] {
  const itens = embaralhar(ITENS_LEILAO, rng).slice(0, LEILAO_LOTES);
  return itens.map((item) => {
    const valor = item.minimo + Math.floor(rng() * (item.maximo - item.minimo + 1));
    const limite = () =>
      Math.floor((valor * (0.55 + rng() * 0.4)) / LEILAO_INCREMENTO) * LEILAO_INCREMENTO;
    const lanceInicial = Math.max(
      LEILAO_INCREMENTO,
      Math.floor((item.minimo * 0.4) / LEILAO_INCREMENTO) * LEILAO_INCREMENTO,
    );
    return { item, valor, lanceInicial, limiteBot1: limite(), limiteBot2: limite() };
  });
}

/**
 * Resposta dos dois bots a um lance do jogador: se algum deles ainda cobre +R$ 10, o maior
 * limite cobre; senão o jogador arremata pelo valor ofertado.
 */
export function responderLance(
  lote: LoteLeilao,
  lanceJogador: number,
): { arrematado: boolean; lanceAtual: number; bot: 1 | 2 | null } {
  const maiorLimite = Math.max(lote.limiteBot1, lote.limiteBot2);
  if (maiorLimite >= lanceJogador + LEILAO_INCREMENTO) {
    return {
      arrematado: false,
      lanceAtual: lanceJogador + LEILAO_INCREMENTO,
      bot: lote.limiteBot2 >= lote.limiteBot1 ? 2 : 1,
    };
  }
  return { arrematado: true, lanceAtual: lanceJogador, bot: null };
}

export function proximoLance(lote: LoteLeilao, lanceAtual: number): number {
  return lanceAtual === 0 ? lote.lanceInicial : lanceAtual + LEILAO_INCREMENTO;
}
