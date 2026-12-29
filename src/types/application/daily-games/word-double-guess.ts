import type { WordMark } from "./word-mark";

export type WordDoubleGuess = {
  word: string;
  marksA: WordMark[];
  marksB: WordMark[];
};
