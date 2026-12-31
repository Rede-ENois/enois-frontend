export type WordLeaderboard = {
  items: {
    username: string;
    name: string;
    attempts: number;
    completedAt: string;
    /** Venceu o "Dobrar aposta" do dia: o prêmio foi dobrado e o placar ganha o selo. */
    doubled: boolean;
    /** Tentativa em que cada palavra do "Dobrar aposta" foi resolvida (só quando dobrou). */
    doubleAttemptsA: number | null;
    doubleAttemptsB: number | null;
  }[];
};
