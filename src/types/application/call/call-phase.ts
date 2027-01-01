/** Em que ponto da chamada a tela está agora. */
export type CallPhase =
  /** Nada aberto. */
  | "idle"
  /** 1:1 que eu iniciei e ainda está tocando. */
  | "calling"
  /** Recebi uma chamada 1:1 e ainda não decidi. */
  | "incoming"
  /** Entrando na chamada (pedido de join P2P ao servidor). */
  | "joining"
  /** Dentro da chamada: o motor P2P está na tela. */
  | "live"
  /** Terminou (mostra o motivo e o botão de fechar). */
  | "ended"
  /** Erro explícito (sem infra, sem permissão, chamada vencida). */
  | "error";
