export type ArremateLeilao = {
  nome: string;
  emoji: string;
  valor: number;
  pago: number;
  lucro: number;
  dono: "jogador" | "bot1" | "bot2" | "ninguem";
};
