import type { WordMark } from "./word-mark";

export type WordState = {
  date: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "WON" | "LOST";
  guesses: { word: string; marks: WordMark[] }[];
  streak: number;
  /** Palavra certa; a API só envia quando o desafio terminou (WON ou LOST). */
  answer?: string | null;
};
