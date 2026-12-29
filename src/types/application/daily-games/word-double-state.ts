import type { WordDoubleGuess } from "./word-double-guess";

export type WordDoubleState = {
  date: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "WON" | "LOST";
  guesses: WordDoubleGuess[];
  attempts: number;
  canStart: boolean;
  answerA: string | null;
  answerB: string | null;
};
