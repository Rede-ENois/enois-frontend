export type WordLeaderboard = {
  items: {
    username: string;
    name: string;
    attempts: number;
    completedAt: string;
    /** Venceu o "Dobrar aposta" do dia: o prêmio foi dobrado e o placar ganha o selo. */
    doubled: boolean;
  }[];
};
