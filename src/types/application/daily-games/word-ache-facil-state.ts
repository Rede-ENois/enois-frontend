import type { WordAcheFacilGuess } from "./word-ache-facil-guess";

export type WordAcheFacilState = {
  date: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "WON" | "LOST";
  guesses: WordAcheFacilGuess[];
  attempts: number;
  maxAttempts: number;
  canStart: boolean;
  answerA: string | null;
  answerB: string | null;
  answerC: string | null;
  answerD: string | null;
};
