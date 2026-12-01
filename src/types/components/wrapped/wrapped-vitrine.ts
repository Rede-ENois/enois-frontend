/** O que a página do Wrapped precisa para desenhar cada tela, já traduzido da resposta da API. */
export type WrappedVitrine = {
  ano: number;
  dadosInsuficientes: boolean;
  metricas: {
    publicacoes: number;
    comentarios: number;
    interacoesFeitas: number;
    interacoesRecebidas: number;
    comunidades: number;
    diasAtivos: number;
    mesMaisAtivo: number | null;
  };
  assuntosPublicados: { expressao: string; ocorrencias: number }[];
  assuntosComentados: { expressao: string; ocorrencias: number }[];
  marcantes: {
    id: string;
    href: string | null;
    autor: string;
    autorHref: string | null;
    trecho: string | null;
    metrica: number;
    propria: boolean;
  }[];
  tretas: {
    publicacaoId: string;
    href: string | null;
    comentarios: number;
    diasDistintos: number;
    duracaoDias: number;
    trecho: string | null;
  }[];
  interacoes: {
    userId: string;
    href: string | null;
    nome: string;
    vezes: number;
    tipo: "INTERAGI" | "INTERAGIRAM";
  }[];
  ritmo: {
    diaSemanaMaisAtivo: number | null;
    horaMaisAtiva: number | null;
    mesMaisAtivo: number | null;
    porMes: number[];
    porDiaSemana: number[];
    porHora: number[];
    porTrimestre: number[];
    sentido: "CRESCEU" | "DESACELEROU" | "ESTAVEL" | null;
  };
  /** Um mês por vez: total e a divisão (o gráfico empilha de baixo para cima nesta ordem). */
  porMesDaConta: {
    total: number;
    publicacoes: number;
    comentarios: number;
    recebidas: number;
    feitas: number;
  }[];
  /** O mapa do ano, um valor por dia (1º de janeiro em diante). */
  anoAtivo: { diasAtivos: number; maiorDia: number; porDia: number[] };
  perfil: {
    chave: "DEBATEDOR" | "ESPECIALISTA" | "OBSERVADOR" | "CRIADOR" | "COMUNITARIO";
    motivo: string;
  }[];
  principal: "DEBATEDOR" | "ESPECIALISTA" | "OBSERVADOR" | "CRIADOR" | "COMUNITARIO" | null;
  impacto: {
    publicacoesComConversa: number;
    comentariosComReacao: number;
    interacoesRecebidas: number;
    comunidades: number;
    credibilidade: number;
  };
  comunidades: { communityId: string; nome: string; href: string | null; publicacoes: number }[];
  encerramento: {
    temaPrincipal: string | null;
    caracteristica: "DEBATEDOR" | "ESPECIALISTA" | "OBSERVADOR" | "CRIADOR" | "COMUNITARIO" | null;
    estatistica: string | null;
  };
};
