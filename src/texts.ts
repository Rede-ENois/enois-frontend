import { REACTION_EMOJIS, REACTION_PICKER_EMOJIS } from "@/constants/reaction-emojis";

import { dataCurta, dataDeEvento } from "@/lib/date/format";
import { formatFaisca } from "@/lib/faisca";

const common = {
  enter: "Entrar",
  createAccount: "Criar conta",
  cancel: "Cancelar",
  save: "Salvar",
  saving: "Salvando...",
  create: "Criar",
  creating: "Criando...",
  publish: "Publicar",
  publishing: "Publicando...",
  sending: "Enviando...",
  loading: "Carregando...",
  close: "Fechar",
  remove: "Remover",
  edit: "Editar",
  tryAgain: "Tentar de novo",
} as const;

export const texts = {
  common,

  palavras: {
    seoTitle: "Palavras · Énóis",
  },

  edraw: {
    seoTitle: "Édraw · Énóis",
  },

  minigames: {
    backLink: "Todas as brincadeiras",
  },

  experiencias: {
    seoTitle: "Minigames · Énóis",
    highlights: {
      palavras: {
        id: "palavras",
        kicker: "Desafio diário",
        title: "Palavras",
        description:
          "Descubra a palavra de cinco letras em até seis tentativas. Um desafio novo por dia, com ranking e prêmio em faíscas.",
        cta: "Jogar Palavras",
        tone: "words",
      },
      edraw: {
        id: "edraw",
        kicker: "Criação coletiva",
        title: "Édraw",
        description:
          "Desenhe no mural coletivo do Énóis, gaste energia e veja sua arte aparecer para todo mundo.",
        cta: "Abrir Édraw",
        tone: "edraw",
      },
    },
    cards: {
      reward: (reward: string, goal: number) => `Prêmio: ${reward} · meta ${goal}`,
      risk: (loss: string) => `Risco: ${loss} por erro`,
      noRisk: "Sem risco de faíscas",
      tavernaReward: "Objetivos diários · até 5 faíscas/dia",
      minaReward: "Marcos de profundidade · até 10 faíscas",
      cronicasReward: "Conquistas e caçada diária · até 10 faíscas/dia",
      fortalezaReward: "Conquistas e desafio diário · até 9 faíscas/dia",
      fortalezaRisk: "Risco opcional: 1 faísca no desafio diário",
    },
    ficha: {
      credits: [
        {
          name: "Minigames do Énóis",
          author: "Énóis",
          license: "Autoria própria",
          resources:
            "Ilustrações vetoriais em SVG/CSS e sons sintetizados em WebAudio, sem assets externos.",
        },
      ],
    },
    achievements: {
      PRIMEIRA_PARTIDA: {
        title: "Primeira partida",
        description: "Jogue uma partida validada em qualquer minigame.",
      },
      PRIMEIRA_META: {
        title: "Primeira meta",
        description: "Bata a meta de pontos de um minigame.",
      },
      EXPLORADOR: {
        title: "Explorador",
        description: "Jogue 5 minigames diferentes.",
      },
      META_EM_TRES: {
        title: "Trio de metas",
        description: "Bata a meta em 3 minigames diferentes.",
      },
      DEZ_PARTIDAS: {
        title: "Dez partidas",
        description: "Jogue 10 partidas validadas.",
      },
    },
    jogos: {
      na_mosca: {
        title: "Na Mosca",
        category: "Precisão",
        tagline: "Moscas sem tempo limite",
        description:
          "Acerte moscas cada vez mais rápidas, fuja das vespas e sobreviva com três vidas. Moscas de ouro valem o triplo.",
      },
      eco: {
        title: "Eco",
        category: "Memória",
        tagline: "Repita a sequência de luzes e sons",
        description:
          "Memorize a sequência crescente nos quatro pads. Cada erro custa 2 faíscas do seu saldo, que voltam para o cofre.",
      },
      empilha: {
        title: "Empilha",
        category: "Timing",
        tagline: "Solte o bloco na hora certa",
        description:
          "Acerte o centro para manter a torre e ganhar bônus. Cada bloco que cai fora custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      ritmo: {
        title: "Ritmo",
        category: "Batida",
        tagline: "Acerte as notas na linha",
        description:
          "Aperte D, F, J ou K quando as notas cruzarem a linha. Perfeito vale mais; cada erro custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      anzol: {
        title: "Anzol",
        category: "Pesca",
        tagline: "Fisgue o peixe na hora certa",
        description:
          "Toque quando o peixe cruzar o anzol e deixe o lixo passar. Cada erro custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      desvia: {
        title: "Desvia",
        category: "Ação",
        tagline: "Desvie dos meteoros e pegue estrelas",
        description:
          "Mova a nave com o dedo, o mouse ou as setas, raspe nos meteoros para bônus e complete a rota. Cada batida custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      pares: {
        title: "Pares",
        category: "Memória",
        tagline: "Encontre os oito pares de cartas",
        description:
          "Você tem 5 segundos para memorizar as cartas antes de virarem. Ache os oito pares; pares em sequência valem mais e cada par errado custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      gatos: {
        title: "Gatos",
        category: "Quebra-cabeça",
        tagline: "Empilhe os gatos e complete linhas",
        description:
          "Cada peça é um gato com personalidade e dez falas próprias. Complete linhas para pontuar; se um gato fugir pelo topo, a torre cai e cada fuga custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      labirinto: {
        title: "Labirinto",
        category: "Habilidade",
        tagline: "Incline o tabuleiro e role até a saída",
        description:
          "Incline o tabuleiro com o dedo, o mouse ou as setas para rolar a bolinha, pegar estrelas e alcançar a saída. Cada queda em buraco custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      circuito: {
        title: "Circuito",
        category: "Lógica",
        tagline: "Gire os tubos e ligue a luz",
        description:
          "Gire os tubos do quadro para conectar a fonte às lâmpadas e aperte Ligar. Se a luz não acender, é curto-circuito e custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      cesta: {
        title: "Cesta",
        category: "Esporte",
        tagline: "Arraste e solte para encestar",
        description:
          "Arraste para trás e solte para arremessar na cesta que se move. Bola limpa vale mais; cada bola perdida custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      pula: {
        title: "Pula",
        category: "Corrida",
        tagline: "Pule os obstáculos e colete moedas",
        description:
          "Toque na pista ou aperte Espaço para pular os obstáculos do chão, fique no chão ao passar pelas aves e colete moedas no pulo. Cada tropeço custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      balanca: {
        title: "Balança",
        category: "Precisão",
        tagline: "Equilibre os pesos que caem na tábua",
        description:
          "Mova o apoio para acompanhar os pesos que caem e mantenha a tábua equilibrada: cada peso estabilizado vale 50 pontos. Se a tábua desandar, cada desequilíbrio custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      traco: {
        title: "Traço",
        category: "Criativo",
        tagline: "Desenhe a rampa e leve a bola à cesta",
        description:
          "Arraste o dedo ou o mouse para desenhar uma rampa e solte a bola até a cesta. Cada sala concluída vale 200 pontos; se a bola parar fora da cesta, cada bola perdida custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      quebra_cabeca: {
        title: "Quebra-cabeça",
        category: "Raciocínio",
        tagline: "Deslize as peças até os números ficarem em ordem",
        description:
          "Toque nas peças vizinhas do espaço vazio ou use as setas do teclado para deixar os números em ordem. Quadros 3×3 valem 200 pontos e 4×4 valem 400; se as jogadas acabarem sem resolver, cada erro custa 1 faísca do seu saldo, que volta para o cofre.",
      },
      taverna: {
        title: "Taverna Idle",
        category: "Gerenciamento",
        tagline: "Sua taverna cresce mesmo sem você",
        description:
          "Melhore mesas, cozinha e adega, contrate funcionários e cumpra objetivos diários para ganhar faíscas. A produção continua offline por até 8 horas, valendo o relógio do servidor.",
      },
      mina: {
        title: "Mina Infinita",
        category: "Clicker",
        tagline: "Minere, cave fundo e quebre chefes",
        description:
          "Clique na rocha para tirar minério, compre picaretas e mineradores automáticos e desça até 50 andares enfrentando um chefe a cada 5. A produção continua offline por até 8 horas.",
      },
      cronicas: {
        title: "Crônicas de Énóis",
        category: "RPG",
        tagline: "Explore, evolua e vença chefes em turnos",
        description:
          "Monte sua personagem entre três classes, explore quatro zonas com chefes de padrões próprios, forje equipamentos e resgate faíscas nas conquistas e na caçada diária. O risco opcional é em ouro interno do jogo, nunca em faíscas.",
      },
      fortaleza: {
        title: "Última Fortaleza",
        category: "Estratégia",
        tagline: "Construa torres e segure as ondas",
        description:
          "Monte torres com papéis distintos, melhore e especialize, segure chefes em 3 mapas e 3 dificuldades e dispute o ranking. O desafio diário tem entrada opcional de 1 faísca e prêmio de 2 faíscas, confirmada antes de começar.",
      },
    },
    loja: {
      itens: {
        taverna_balcao_carvalho: {
          name: "Balcão de Carvalho",
          description:
            "Dá um acabamento em madeira nobre ao balcão da taverna. É só cosmético: não altera produção, força nem ranking.",
        },
        mina_picareta_dourada: {
          name: "Picareta Dourada",
          description:
            "Deixa a picareta com um brilho dourado especial. É só cosmético: não altera poder, minério nem ranking.",
        },
        cronicas_estandarte_enoys: {
          name: "Estandarte das Crônicas",
          description:
            "Dá um estandarte bordado ao acampamento das Crônicas. É só cosmético: não altera atributos, combate nem ranking.",
        },
        fortaleza_muralha_rubi: {
          name: "Muralha Rubi",
          description:
            "Dá um acabamento rubi às muralhas da fortaleza. É só cosmético: não altera dano, ouro nem ranking.",
        },
      },
      success: (nome: string) => `Você adquiriu ${nome}!`,
      alreadyOwned: (nome: string) => `${nome} já está na sua coleção.`,
      errors: {
        insufficient: "Saldo de faíscas insuficiente para esse cosmético.",
        unknown: "Esse cosmético não está disponível na loja.",
        unauthorized: "Entre na sua conta para comprar cosméticos.",
        generic: "Não foi possível concluir a compra agora. Tente de novo.",
      },
    },
    fortaleza: {
      seoTitle: "Última Fortaleza · Minigames · Énóis",
      claimSuccess: (faiscas: string) => `Você ganhou ${faiscas}!`,
      errors: {
        conflict:
          "Sua fortaleza mudou em outra aba. Atualizamos o estado atual; tente a ação de novo.",
        activeMatch: "Termine ou abandone a partida atual antes de começar outra.",
        noMatch: "Não há partida em andamento.",
        unknownMap: "Esse mapa não existe.",
        unknownDifficulty: "Essa dificuldade não existe.",
        invalidPosition: "Não dá para construir nessa casa.",
        towerLimit: "Você atingiu o limite de torres da partida.",
        insufficientGold: "Ouro insuficiente para essa ação.",
        unknownTower: "Essa torre não existe.",
        towerNotFound: "Essa torre não está mais no tabuleiro.",
        towerMaxLevel: "Essa torre já está no nível máximo.",
        towerNeedsMaxLevel: "Melhore a torre até o nível máximo antes de especializar.",
        towerAlreadySpecialized: "Essa torre já tem uma especialização.",
        unknownSpec: "Essa especialização não existe para a torre.",
        invalidEntry: "Opção de entrada do desafio inválida.",
        entryNotConfirmed: "Confirme o risco da entrada antes de iniciar o desafio.",
        insufficientSparks: "Saldo de faíscas insuficiente para a entrada do desafio.",
        challengeNoEntry: "O desafio de hoje ainda não teve entrada paga.",
        challengeNotWon: "Vença o desafio de hoje para resgatar o prêmio.",
        achievementLocked: "Essa conquista ainda não foi alcançada.",
        budget: "O orçamento de faíscas da Última Fortaleza acabou por hoje. Volte amanhã.",
        unauthorized: "Entre na sua conta para defender a fortaleza.",
        generic: "Não foi possível concluir a ação agora. Tente de novo.",
      },
    },
    cronicas: {
      seoTitle: "Crônicas de Énóis · Minigames · Énóis",
      claimSuccess: (faiscas: string) => `Você ganhou ${faiscas}!`,
      claimMissionSuccess: (ouro: number) => `Missão resgatada: +${ouro} de ouro!`,
      errors: {
        conflict:
          "Suas Crônicas mudaram em outra aba. Atualizamos o estado atual; tente a ação de novo.",
        notStarted: "Escolha uma classe para começar a aventura.",
        alreadyStarted: "Sua personagem já tem uma classe.",
        noAttributePoint: "Você não tem pontos de atributo para gastar.",
        attributeMax: "Esse atributo já está no máximo.",
        zoneLocked: "Derrote o chefe anterior para abrir essa zona.",
        inExpedition: "Termine a expedição atual antes de fazer isso.",
        noExpedition: "Não há expedição em andamento.",
        riskUnconfirmed: "Confirme o risco da aposta antes de entrar.",
        invalidWager: "A aposta precisa ficar entre 10 e 100 de ouro.",
        insufficientGold: "Ouro insuficiente para essa ação.",
        insufficientMp: "Mana insuficiente para usar a habilidade.",
        invalidAction: "Essa ação de combate não está disponível.",
        fleeBlocked: "Não dá para fugir de um chefe.",
        itemMissing: "Esse item não está na mochila.",
        itemNotEquipable: "Esse item não pode ser equipado.",
        itemNotUsable: "Esse item não pode ser usado em combate.",
        itemNotSold: "Esse item não está à venda.",
        inventoryFull: "Sua mochila está cheia.",
        missingMaterials: "Faltam materiais para essa receita.",
        unknownRecipe: "Essa receita não existe.",
        missionIncomplete: "Essa missão ainda não foi concluída.",
        achievementLocked: "Derrote o chefe da conquista primeiro.",
        dailyIncomplete: "Cace 3 criaturas hoje para completar a caçada diária.",
        budget: "O orçamento de faíscas das Crônicas acabou por hoje. Volte amanhã.",
        unauthorized: "Entre na sua conta para jogar as Crônicas.",
        generic: "Não foi possível concluir a ação agora. Tente de novo.",
      },
    },
    mina: {
      seoTitle: "Mina Infinita · Minigames · Énóis",
      claimSuccess: (faiscas: string) => `Você ganhou ${faiscas}!`,
      errors: {
        conflict: "Sua mina mudou em outra aba. Atualizamos o estado atual; tente a ação de novo.",
        insufficientOre: "Minério insuficiente para essa ação.",
        insufficientCrystals: "Cristais insuficientes para melhorar a forja.",
        maxLevel: "Essa melhoria já está no nível máximo.",
        locked: "Essa melhoria ainda não está disponível.",
        bossActive: "Quebre a rocha-chefe antes de escavar mais fundo.",
        noBoss: "Não há rocha-chefe ativa para golpear.",
        maxDepth: "A mina já chegou à profundidade máxima.",
        milestoneLocked: "Esse marco ainda não foi alcançado.",
        budget: "O orçamento de faíscas dos marcos acabou por hoje. Volte amanhã.",
        unauthorized: "Entre na sua conta para explorar a mina.",
        generic: "Não foi possível concluir a ação agora. Tente de novo.",
      },
    },
    taverna: {
      seoTitle: "Taverna Idle · Minigames · Énóis",
      claimSuccess: (faiscas: string) => `Você ganhou ${faiscas}!`,
      errors: {
        conflict:
          "Sua taverna mudou em outra aba. Atualizamos o estado atual; tente a ação de novo.",
        insufficientCoins: "Moedas da taverna insuficientes para essa ação.",
        locked: "Esse funcionário ainda não está disponível.",
        alreadyHired: "Esse funcionário já foi contratado.",
        maxLevel: "Essa melhoria já está no nível máximo.",
        objectiveIncomplete: "Esse objetivo ainda não foi concluído.",
        budget: "O orçamento de faíscas dos objetivos de hoje acabou. Volte amanhã.",
        unauthorized: "Entre na sua conta para cuidar da sua taverna.",
        generic: "Não foi possível concluir a ação agora. Tente de novo.",
      },
    },
  },

  accessibility: {
    skipToContent: "Pular para o conteúdo",
    mainNavigation: "Navegação principal",
  },

  emotes: {
    title: "Figurinhas",
    button: "Figurinhas",
    searchPlaceholder: "Buscar figurinha",
    tabRecent: "Recentes",
    tabEnois: "É Nóis",
    tabThirdParty: "De terceiros",
    tabCommunity: "Da comunidade",
    loading: "Carregando figurinhas...",
    empty: "Nenhuma figurinha com esse nome.",
    error: "Não foi possível carregar as figurinhas agora.",
    botaoEnviar: "Enviar figurinha",
    hint: "As mais usadas primeiro. A figurinha entra no texto como :codigo:, e quem lê vê a imagem.",
    count: (total: number) => `${total} ${total === 1 ? "figurinha" : "figurinhas"}`,
    page: (page: number, totalPages: number) => `Página ${page} de ${totalPages}`,
    previous: "Página anterior",
    next: "Próxima página",
  },

  /** Autocomplete do `:` no campo de escrita e a página do catálogo da comunidade. */
  figurinhas: {
    composer: {
      loading: "Procurando figurinhas...",
      suggestions: "Figurinhas com esse nome",
    },
    origem: {
      ENOIS: "É Nóis",
      BTTV: "BetterTTV",
      FFZ: "FrankerFaceZ",
      COMUNIDADE: "Comunidade",
    },
    pagina: {
      seoTitle: "Figurinhas da comunidade · Énóis",
      seoDescription:
        "As figurinhas feitas pela comunidade do Énóis: procure pelo nome ou pelo código e use no texto como :codigo:.",
      title: "Figurinhas da comunidade",
      intro:
        "Figurinhas enviadas por quem usa o Énóis. Elas entram no texto como :codigo:, do jeito que quem lê alguém fala delas nos chats.",
      searchPlaceholder: "Buscar por nome, código ou id",
      loading: "Carregando figurinhas...",
      empty: "Nenhuma figurinha com essa busca.",
      error: "Não foi possível carregar as figurinhas agora.",
      count: (total: number) => `${total} ${total === 1 ? "figurinha" : "figurinhas"}`,
      page: (page: number, totalPages: number) => `Página ${page} de ${totalPages}`,
      previous: "Página anterior",
      next: "Próxima página",
      usar: (codigo: string) => `Usar ${codigo}`,
      denunciar: (codigo: string) => `Denunciar ${codigo}`,
      remover: (codigo: string) => `Remover ${codigo}`,
      removida: "Figurinha tirada do catálogo.",
      removidaErro: "Não foi possível remover a figurinha.",
      denunciaEnviada: "Denúncia registrada. A moderação vai olhar.",
      denunciaErro: "Não foi possível registrar a denúncia.",
      copiado: "Código copiado. É só colar no texto.",
      copiarErro: "Não foi possível copiar o código.",
      autorDesconhecido: "Quem enviou saiu do Énóis",
      loginParaUsar: "Para usar a figurinha no texto, entre na sua conta.",
      reportTitle: "Denunciar figurinha",
      reportHint:
        "A denúncia vai para a moderação. A figurinha só sai do catálogo se uma pessoa do time decidir.",
      filtrarMinhas: "Só as minhas",
      minhas: (total: number) => `${total} ${total === 1 ? "sua figurinha" : "suas figurinhas"}`,
      buscarMeuId: "Carregando suas figurinhas...",
      buscarMeuIdErro: "Não foi possível separar as suas figurinhas.",
    },
    envio: {
      titulo: "Enviar uma figurinha",
      intro:
        "PNG, JPG, GIF ou SVG, até 400×400 pixels e 512 KB. A imagem é conferida pelo servidor antes de entrar no catálogo, e o código fica reservado para ela.",
      arquivo: "Imagem",
      arquivoAjuda: (kb: number) =>
        `PNG, JPG, GIF ou SVG de até ${kb} KB. A imagem abre para o recorte; o que passar de 400×400 é reduzido sozinho.`,
      recorte: "Recortar figurinha",
      imagemReduzida:
        "A figurinha é o quadrado central da imagem, em 400×400. Se quiser outro pedaço, escolha de novo e ajuste o recorte.",
      imagemPronta: (largura: number, altura: number) => `Figurinha pronta: ${largura}×${altura}.`,
      envioSemReputacao: "Ainda não dá para enviar",
      reputacaoTitulo: "Para enviar figurinhas",
      reputacaoBaixa: (atual: number, minima: number) =>
        `Para enviar figurinhas a conta precisa de ${minima} de reputação. ` +
        `A sua tem ${atual} hoje: faltam ${minima - atual}.`,
      reputacaoVerificando: "Conferindo sua reputação...",
      reputacaoIndisponivel: "Não deu para conferir a sua reputação agora.",
      reputacaoRecarregar: "Tentar de novo",
      reputacaoAjuda: "A reputação cresce com a sua participação na rede.",
      codigo: "Código",
      codigoAjuda: "É o que a pessoa digita entre dois-pontos. Letras minúsculas, números, _ e -.",
      codigoExemplo: "Exemplo: :gatinho_triste:",
      codigoReservado: "Os prefixos enois_, bttv_ e ffz_ são das figurinhas oficiais.",
      nome: "Nome",
      nomeAjuda: "Como a figurinha aparece na busca (até 60 caracteres).",
      enviar: "Enviar figurinha",
      enviando: "Enviando...",
      publicado: "Figurinha enviada! Ela já está no catálogo.",
      falhou: "Não foi possível enviar a figurinha agora. Recarregue a página e tente de novo.",
      arquivoGrande: "A imagem passa de 512 KB.",
      arquivoGrandeReducao:
        "A imagem não coube nem depois de reduzida para 400×400 (o limite é 512 KB). Escolha outra, ou recorte uma parte menor dela.",
      escolherOutra: "Escolher outra imagem",
      formato: "A imagem precisa ser PNG, JPG, GIF ou SVG.",
      dimensoes: "A imagem precisa ter até 400×400 pixels.",
      imagemInvalida:
        "O servidor não aceitou a imagem. Escolha outro arquivo, de preferência um PNG ou JPG comum.",
      codigoInvalido: "Escolha um código com 2 a 32 letras minúsculas, números, _ ou -.",
      codigoReservadoErro: "Esse prefixo é das figurinhas oficiais. Escolha outro código.",
      codigoEmUso: "Esse código já é de outra figurinha.",
      codigoBanido: "Esse código foi bloqueado pela moderação. Escolha outro.",
      nomeObrigatorio: "Dê um nome para a figurinha.",
      nomeLongo: "O nome passa de 60 caracteres.",
      nomeNaoPermitido: "Esse nome não pode ser usado. Escolha outro.",
      limiteAtingido: "Você já tem 50 figurinhas na comunidade. Tire alguma para enviar outra.",
      emailNaoVerificado: "Confirme seu e-mail para enviar figurinhas.",
      envioExpirado: "O envio demorou demais e o servidor expirou. Tente enviar de novo.",
      envioIndisponivel:
        "O serviço de imagens está fora do ar agora. Tente de novo em alguns minutos.",
      imagemNaoEnviada: "O servidor não recebeu a imagem. Tente enviar de novo.",
      sessaoExpirada: "Sua sessão expirou. Entre de novo para enviar.",
      rede: "Não deu para falar com o servidor. Confira a conexão e tente de novo.",
      login: "Entre na sua conta para enviar figurinhas.",
      entrar: "Entrar",
      dica: "Imagens do cotidiano do É Nóis funcionam melhor: reações, piadas internas, referências dos murais. Não envie conteúdo sexual, de ódio ou de outra pessoa sem permissão — as figurinhas seguem as Diretrizes.",
      diretrizes: "Ler as Diretrizes",
    },
  },

  coinEconomy: {
    title: "Economia da faísca",
    hint: "A cotação é recalculada no máximo uma vez por dia, às 03:10 (America/Sao_Paulo), e anda um passo conforme a movimentação dos últimos 30 dias. O botão roda a mesma conta: se o período já fechou, publica; se não, nada muda.",
    cofre: "No cofre",
    retorno: "Voltou ao cofre (30d)",
    emissao: "Emissão (30d)",
    giro: "Giro (30d)",
    escassez: "Escassez",
    indice: "Índice",
    cotacao: "Cotação",
    periodo: "Período decorrido",
    proxima: "Próxima avaliação",
    janela: "Janela do período",
    janelaAberta: "Aberta — publica agora",
    janelaFechada: "Fechada",
    recalculate: "Recalcular agora",
    calculating: "Recalculando...",
    published: "Cotação recalculada e publicada.",
    unchanged:
      "O período diário ainda não fechou: nada foi publicado. Veja a próxima avaliação no cartão.",
    error: "Não foi possível recalcular a cotação.",
  },

  /** Contas da comunidade no painel de monitorabilidade. */
  userMetrics: {
    title: "Contas da comunidade",
    hint: 'O crescimento é a variação sobre a base do dia anterior. A projeção estende o ritmo médio dos últimos 7 dias: o mês inteiro dilui uma semana de lançamento e esconde a tendência atual. "Ativos hoje" conta quem usou a plataforma nas últimas 24 horas.',
    total: "Total de contas",
    /** Quem abriu o app nas últimas 24h — medido pelo heartbeat de presença. */
    active24h: "Ativos hoje (24h)",
    newToday: "Entraram hoje",
    new7: "Últimos 7 dias",
    new30: "Últimos 30 dias",
    growthToday: "Crescimento hoje",
    growth7: "Ritmo por dia (7d)",
    growth30: "Ritmo por dia (30d)",
    average7: "Média por dia (7d)",
    average30: "Média por dia (30d)",
    seriesTitle: "Entradas por dia (30 dias)",
    projection: "Projeção no ritmo de 7 dias",
    inDays: (days: number) => `Em ${days} dias`,
    chartLabel: (date: string, novas: string, total: string) =>
      `${date}: ${novas} novas contas, ${total} no total`,
  },

  /** Origem pública usada para montar links absolutos (miniatura de compartilhamento). */
  siteUrl: import.meta.env.VITE_SITE_URL ?? "https://enois.ia.br",

  brand: {
    name: "Énóis",
    prefix: "É",
    accent: "nóis",
  },

  navigation: {
    items: {
      feed: "Início",
      network: "Rede",
      communities: "Comunidades",
      messages: "Mensagens",
      saved: "Salvos",
      blogs: "Blogs",
      stickers: "Figurinhas",
      jobs: "Vagas",
      companies: "Empresas",
      mentoring: "Mentoria",
      events: "Eventos",
      groups: "Grupos",
      studyPairs: "Par de estudo",
      freelances: "Freelances",
      games: "Jogos",
      communityProjects: "Projetos da comunidade",
      marketplace: "Marketplace",
      services: "Contratar serviços",
      professionalProfile: "Perfil profissional",
      explore: "Explorar",
      agenda: "Agenda",
      roleplay: "Éroleplay",
    },
    context: { social: "Social", professional: "Profissional" },
    /** Section headings of the main menu; "you"/"explore" have no heading, they lead the menu. */
    sections: { community: "Comunidade", work: "Trabalho", account: "Conta" },
    favoriteCommunities: "Favoritas",
    myCommunities: "Suas comunidades",
    showCommunityList: (section: string, count: number) => `${section} (${count}): mostrar`,
    hideCommunityList: (section: string) => `${section}: recolher`,
    /** Account shortcuts at the foot of the menus (desktop rail and phone drawer). */
    account: {
      wallet: "Carteira",
      account: "Conta e segurança",
      moderation: "Painel de moderador",
      support: "Ajuda e suporte",
    },
    /** Row that opens the person's own profile straight from the menu. */
    ownProfile: "Meu perfil",
  },

  notificationsPage: {
    seoTitle: "Avisos · Énóis",
    today: "Hoje",
    yesterday: "Ontem",
    refreshing: "Atualizando avisos…",
  },

  /** The phone dock: daily destinations around the publish action. */
  dock: {
    notices: "Avisos",
    publish: "Publicar",
  },

  featureSearch: {
    menuSubtitle: "No menu",
    wallet: { label: "Carteira", description: "Faíscas, extrato e loja" },
    settings: {
      label: "Configurações",
      description: "Aparência, perfil, experiência, bem-estar, avisos, privacidade e conta",
    },
    account: {
      label: "Conta e segurança",
      description: "E-mail, senha, vínculos, segurança e encerramento da conta",
    },
    support: { label: "Ajuda e suporte", description: "Fale com a equipe" },
    appearance: {
      label: "Aparência do aplicativo",
      description: "Tema, cores e preferências visuais que só você vê",
    },
    profile: {
      label: "Personalização do perfil",
      description: "Vitrine pública: temas, identidade e itens",
    },
    notificationPreferences: {
      label: "Notificações",
      description: "Avisos neste aparelho e preferências de avisos",
    },
  },
  explore: {
    seoTitle: "Explorar · Énóis",
    sections: {
      // A ordem das chaves é a ordem das seções no Explorar: Brincar primeiro (jogos e desafios),
      // depois Comunidade, Construir e Trabalho.
      play: "Brincar",
      community: "Comunidade",
      build: "Construir",
      work: "Trabalho",
    },
    items: {
      games: { label: "Jogos da comunidade", description: "Jogos indie feitos pela comunidade" },
      minigames: {
        label: "Minigames",
        description: "Minigames rápidos: ganhe faíscas e encare o risco de perder",
      },
      projects: { label: "Projetos", description: "O que a comunidade está construindo" },
      marketplace: { label: "Loja", description: "Cosméticos e itens com faíscas" },
      developers: { label: "Developers", description: "API e integrações do Énóis" },
      badges: { label: "Selos", description: "Conquistas e reconhecimentos" },
      vitrines: { label: "Vitrines", description: "As páginas de apresentação da comunidade" },
      suggestions: { label: "Sugestões", description: "Ideias para o Énóis, votadas por todos" },
      moderation: { label: "Moderação", description: "Ajude a cuidar da comunidade" },
      jobs: { label: "Vagas", description: "Oportunidades de trabalho" },
      freelances: { label: "Freelances", description: "Projetos curtos e pagos" },
      services: { label: "Serviços", description: "Contrate quem é da comunidade" },
      companies: { label: "Empresas", description: "Quem contrata e o que faz" },
      mentoring: { label: "Mentoria", description: "Aprenda com quem já fez" },
      talentBanks: {
        label: "Banco de Talentos",
        description: "Bancas de recrutadores da comunidade",
      },
      myTalentEnrollments: {
        label: "Minhas inscrições",
        description: "Onde você se inscreveu e o que autorizou",
      },
      agenda: { label: "Agenda", description: "Seus compromissos sociais e profissionais" },
      roleplay: { label: "Éroleplay", description: "Campanhas de RPG de mesa e textual" },
      colagem: { label: "Colagem", description: "O feed fotográfico da comunidade" },
      desabafos: { label: "Desabafos", description: "Um espaço acolhedor para desabafar" },
      confessionario: { label: "Confessionário", description: "Histórias anônimas para contar" },
      desafios: { label: "Desafios", description: "Convites da comunidade com reconhecimento" },
      termometro: {
        label: "Termômetro",
        description: "O clima coletivo medido pelo que a comunidade publica",
      },
      papoReto: {
        label: "Papo Reto",
        description: "Os assuntos que a rede está conversando agora",
      },
      murais: { label: "Murais", description: "Coleções colaborativas de publicações" },
      colecoes: { label: "Coleções", description: "Pastas só suas com os posts que você salvou" },
    },
  },

  /** Textos que a rota da Colagem orquestra (avisos e cabeçalho); o desenho vive no DS. */
  colagem: {
    seoTitle: "Colagem · Énóis",
    title: "Colagem",
    subtitle: "Um mural vivo de fotografias: publique a sua e contribua na dos outros.",
    publishSuccess: "Foto colada na Colagem.",
    publishError: "Não foi possível colar a foto. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode publicar aqui.",
    captionTooLongError: "A legenda aceita no máximo 500 caracteres.",
    commentSuccess: "Contribuição enviada.",
    commentError: "Não foi possível contribuir. Tente de novo.",
    commentTooLongError: "O comentário aceita no máximo 800 caracteres.",
    commentEmptyError: "Escreva um texto ou cole uma foto.",
    replyBlocked: "Resposta a comentário fotográfico é só em texto.",
    deletePhotoDone: "Foto removida da Colagem.",
    deleteCommentDone: "Comentário removido.",
  },

  /** Textos que a rota dos Desabafos orquestra (cabeçalho, avisos e erros); o desenho vive no DS. */
  desabafos: {
    seoTitle: "Desabafos · Énóis",
    title: "Desabafos",
    subtitle:
      "Um espaço acolhedor para desabafar: só texto, sem pressa e sem julgamento. Nada daqui vai para o feed principal.",
    publishSuccess: "Desabafo publicado.",
    publishError: "Não foi possível publicar. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode publicar aqui.",
    contentTooLongError: "O desabafo aceita no máximo 5000 caracteres.",
    removeDone: "Desabafo removido.",
    commentSuccess: "Acolhida enviada.",
    commentError: "Não foi possível acolher. Tente de novo.",
    commentTooLongError: "A acolhida aceita no máximo 800 caracteres.",
    commentEmptyError: "Escreva uma acolhida antes de enviar.",
    removeCommentDone: "Acolhida removida.",
    removeError: "Não foi possível remover. Tente de novo.",
    reactionError: "Não foi possível reagir. Tente de novo.",
  },

  /** Textos que a rota do Confessionário orquestra (cabeçalho, avisos e erros); o desenho vive no DS. */
  confessionario: {
    seoTitle: "Confessionário · Énóis",
    title: "Confessionário",
    subtitle:
      "Histórias anônimas para contar: experiências, situações constrangedoras e confissões. Ninguém fica sabendo quem contou — e nada daqui vai para o feed principal.",
    publishSuccess: "História publicada.",
    publishError: "Não foi possível publicar. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode publicar aqui.",
    contentTooLongError: "A história aceita no máximo 5000 caracteres.",
    removeDone: "História removida.",
    commentSuccess: "Comentário enviado.",
    commentError: "Não foi possível comentar. Tente de novo.",
    commentTooLongError: "O comentário aceita no máximo 800 caracteres.",
    commentEmptyError: "Escreva um comentário antes de enviar.",
    removeCommentDone: "Comentário removido.",
    removeError: "Não foi possível remover. Tente de novo.",
    reactionError: "Não foi possível reagir. Tente de novo.",
  },

  /** Textos que a rota dos Desafios orquestra (cabeçalho, avisos e erros); o desenho vive no DS. */
  desafios: {
    seoTitle: "Desafios · Énóis",
    title: "Desafios",
    subtitle:
      "Convites da comunidade: alguém convoca, a galera responde no mural e quem convocou encerra reconhecendo uma participação. Autoria nominal, sem ranking e sem prêmio.",
    publishSuccess: "Desafio convocado.",
    publishError: "Não foi possível convocar. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode publicar aqui.",
    titleTooLongError: "O título aceita no máximo 120 caracteres.",
    descriptionTooLongError: "A descrição aceita no máximo 3000 caracteres.",
    deadlineInvalidError: "O prazo precisa ser uma data futura (até 31 dias).",
    removeDone: "Desafio removido.",
    removeError: "Não foi possível remover. Tente de novo.",
    closeDone: "Desafio encerrado com reconhecimento.",
    closeError: "Não foi possível encerrar. Tente de novo.",
    participateSuccess: "Participação enviada.",
    participateError: "Não foi possível participar. Tente de novo.",
    contentTooLongError: "A participação aceita no máximo 2000 caracteres.",
    contentEmptyError: "Escreva sua participação antes de enviar.",
    closedError: "Este desafio não recebe mais participação.",
    ownChallengeError: "Quem convocou não participa do próprio desafio.",
    removeParticipacaoDone: "Participação removida.",
    removeParticipacaoError: "Não foi possível remover a participação. Tente de novo.",
    cheerError: "Não foi possível torcer. Tente de novo.",
  },

  /** Textos das rotas do Banco de Talentos (vitrine, inscrição e painel do recrutador). */
  talentBanks: {
    seoTitle: "Banco de Talentos · Énóis",
    showcaseTitle: "Banco de Talentos",
    showcaseSubtitle:
      "Bancas de recrutadores da comunidade: quem procura, com que finalidade e o que pede em troca. A vitrine nunca mostra quem se inscreveu — a inscrição é uma decisão de cada pessoa.",
    showcaseError: "Não foi possível abrir o Banco de Talentos. Tente de novo.",
    showcaseEmpty: "Nenhuma banca publicada ainda.",
    loadMore: "Carregar mais bancas",
    retry: "Tentar de novo",
    bankError: "Não foi possível abrir esta banca. Tente de novo.",
    bankNotFound: "Banca não encontrada.",
    bankNotFoundDescription: "Ela pode ter sido fechada ou o link está errado.",
    enrollSuccess: "Inscrição confirmada: o recrutador vê só o que você autorizou.",
    enrollError: "Não foi possível confirmar sua inscrição. Tente de novo.",
    enrollRequestError: "Não foi possível registrar sua inscrição. Tente de novo.",
    revokeDone: "Inscrição revogada. O recrutador não vê mais os seus dados.",
    revokeError: "Não foi possível revogar a inscrição. Tente de novo.",
    eraseDone: "Dados apagados. O registro do consentimento foi mantido.",
    eraseError: "Não foi possível apagar os dados. Tente de novo.",
    myEnrollmentsTitle: "Minhas inscrições",
    myEnrollmentsSubtitle:
      "Onde você se inscreveu e o que autorizou. Dá para revogar ou pedir a exclusão a qualquer momento.",
    myEnrollmentsError: "Não foi possível carregar suas inscrições. Tente de novo.",
    recruiterTitle: "Meu banco de talentos",
    recruiterSubtitle:
      "O banco que você publica: a finalidade, as condições de tratamento e as informações que pede. Quem se inscreve vê tudo isso antes de autorizar.",
    recruiterModeOff: "Ative o modo recrutador para abrir o seu banco de talentos.",
    recruiterError: "Não foi possível carregar seu banco. Tente de novo.",
    recruiterNotFound: "Você ainda não criou o seu banco de talentos.",
    saveDone: "Banco atualizado.",
    saveError: "Não foi possível salvar o banco. Tente de novo.",
    createDone: "Banco criado.",
    visibilityDone: "Visibilidade atualizada.",
    candidatesError: "Não foi possível carregar os inscritos. Tente de novo.",
    candidateError: "Não foi possível abrir a ficha. Tente de novo.",
    closeDone: "Inscrição encerrada.",
    closeError: "Não foi possível encerrar a inscrição. Tente de novo.",
    resumeError: "Não foi possível baixar o currículo. Tente de novo.",
    openShowcase: "Ver o Banco de Talentos",
    openPanel: "Abrir meu banco de talentos",
  },

  /** Textos que a rota do Termômetro orquestra (cabeçalho e avisos); o desenho vive no DS. */
  termometro: {
    seoTitle: "Termômetro · Énóis",
    title: "Termômetro",
    subtitle:
      "O clima coletivo da rede, medido a partir do que a comunidade já publicou. Ninguém responde nada aqui: o sistema lê o que é público e conta o conjunto. Só porcentagens, nunca quem escreveu.",
    error: "Não foi possível abrir o Termômetro. Tente de novo.",
  },

  /** Textos que a rota do Papo Reto orquestra (cabeçalho e avisos); o desenho vive no DS. */
  papoReto: {
    seoTitle: "Papo Reto · Énóis",
    title: "Papo Reto",
    subtitle:
      "O que a rede está conversando, medido a partir do que já é público no feed. Ninguém responde nada aqui: o sistema lê os textos públicos e conta as expressões que nomeiam a conversa. Só assunto e contagem, nunca quem falou.",
    error: "Não foi possível abrir o Papo Reto. Tente de novo.",
  },

  /** Textos que as rotas dos Murais orquestram (cabeçalho, avisos e erros); o desenho vive no DS. */
  murais: {
    seoTitle: "Murais · Énóis",
    title: "Murais",
    subtitle:
      "Coleções colaborativas: qualquer pessoa cola publicações que já estão no feed — e elas continuam sendo elas mesmas.",
    criar: "Criar mural",
    criado: "Mural criado.",
    editado: "Mural atualizado.",
    removido: "Mural removido.",
    erro: "Não foi possível carregar os murais. Tente de novo.",
    erroCriar: "Não foi possível criar o mural. Tente de novo.",
    erroEditar: "Não foi possível salvar as mudanças. Tente de novo.",
    erroRemover: "Não foi possível remover o mural. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode fazer isso aqui.",
    titleTooLongError: "O título aceita no máximo 120 caracteres.",
    descriptionTooLongError: "A descrição aceita no máximo 500 caracteres.",
    tituloObrigatorio: "Dê um título ao mural.",
    colado: "Publicação colada no mural.",
    erroColar: "Não foi possível colar a publicação. Tente de novo.",
    jaNoMural: "Essa publicação já está neste mural.",
    postNaoEncontrado: "Publicação não encontrada ou invisível para você.",
    erroTirar: "Não foi possível tirar a publicação do mural. Tente de novo.",
    tirado: "Publicação tirada do mural.",
    naoAutorizado: "Só quem colou ou o dono do mural pode tirar a publicação.",
    naoEncontrado: "Esse mural não existe mais.",
    erroLeitura: "Não foi possível abrir o mural. Tente de novo.",
    erroLeituraHint: "O mural não sumiu: a resposta do servidor não chegou.",
    tentarDeNovo: "Tentar de novo",
    compartilharLinkCopiado: "Link do mural copiado.",
    compartilharErroCopiar: "Não foi possível copiar o link. Tente de novo.",
    compartilharMenuCopiar: "Copiar link",
    compartilharMenuEnviar: "Enviar via chat",
    compartilharMenuAparelho: "Compartilhar via...",
  },

  /** Seletor "para onde vai este post", no menu do card (murais e coleções). */
  postDestinos: {
    acao: "Adicionar ao mural ou coleção",
    colado: "Publicação colada no mural.",
    guardado: "Publicação guardada na coleção.",
    erro: "Não foi possível abrir os destinos. Tente de novo.",
  },

  /** Textos que a rota das Coleções orquestra (avisos e cabeçalho); o desenho vive no DS. */
  colecoes: {
    seoTitle: "Coleções · Énóis",
    title: "Coleções",
    subtitle:
      "Pastas só suas, com os posts que você salvou: guarde, organize e releia quando quiser.",
    criar: "Criar coleção",
    criado: "Coleção criada.",
    editado: "Coleção atualizada.",
    removido: "Coleção removida.",
    erro: "Não foi possível abrir suas coleções. Tente de novo.",
    erroCriar: "Não foi possível criar a coleção. Tente de novo.",
    erroEditar: "Não foi possível salvar as mudanças. Tente de novo.",
    erroRemover: "Não foi possível remover a coleção. Tente de novo.",
    rateLimitError: "Calma lá! Aguarde um minuto e tente de novo.",
    restrictedError: "Sua conta está restrita e não pode fazer isso aqui.",
    titleTooLongError: "O título aceita no máximo 120 caracteres.",
    descriptionTooLongError: "A descrição aceita no máximo 500 caracteres.",
    tituloObrigatorio: "Dê um título à coleção.",
    guardado: "Publicação guardada na coleção.",
    erroGuardar: "Não foi possível guardar a publicação. Tente de novo.",
    naoSalvo: "Salve a publicação no perfil antes de guardá-la numa coleção.",
    jaNaColecao: "Essa publicação já está nesta coleção.",
    postNaoEncontrado: "Publicação não encontrada ou invisível para você.",
    erroTirar: "Não foi possível tirar a publicação da coleção. Tente de novo.",
    tirado: "Publicação tirada da coleção.",
    naoEncontrado: "Essa coleção não existe mais.",
    erroLeitura: "Não foi possível abrir a coleção. Tente de novo.",
    erroLeituraHint: "A coleção não sumiu: a resposta do servidor não chegou.",
    tentarDeNovo: "Tentar de novo",
  },

  /**
   * A tela da agenda. O calendário desenha; aqui ficam só as frases do app: título da página, o
   * que cada escopo significa e o erro que a API devolve sem tradução.
   */
  agenda: {
    seoTitle: "Agenda · Énóis",
    title: "Agenda",
    subtitle: "Seus compromissos sociais e profissionais, juntos ou separados.",
    scopeAll: "Tudo",
    scopeSocial: "Social",
    scopeProfessional: "Profissional",
    scopeLabel: "Agenda mostrada",
    errorSave: "Não foi possível salvar o compromisso. Tente de novo.",
    errorRespond: "Não foi possível responder ao convite. Tente de novo.",
    respondDone: "Resposta registrada.",
    /** A tela de um compromisso só acrescenta o que o calendário não desenha. */
    errorInvite: "Não foi possível convidar. Tente de novo.",
    errorCancel: "Não foi possível cancelar o compromisso. Tente de novo.",
    errorReminder: "Não foi possível salvar o lembrete. Tente de novo.",
    errorSeries: "Não foi possível repetir o compromisso. Tente de novo.",
    seriesStarted: "Compromisso repetido.",
    seriesStopped: "Repetição encerrada. As datas seguintes foram canceladas.",
    seriesError: "Não foi possível mudar a repetição. Tente de novo.",
    detailNotFound: "Compromisso não encontrado",
    detailNotFoundHint: "Ele pode ter sido cancelado ou o link está errado.",
    errorLoad: "Não foi possível abrir o compromisso. Tente de novo.",
    errorLoadHint: "O compromisso não sumiu: a resposta do servidor não chegou.",
    exportIcs: "Baixar .ics",
    exportIcsHint: "Baixa o período que está na tela para abrir em outra agenda.",
    exportIcsError: "Não foi possível baixar o arquivo. Tente de novo.",
    exportIcsDone: "Arquivo da agenda baixado.",
    availabilityLink: "Disponibilidade",
    retry: "Tentar de novo",
    availability: {
      seoTitle: "Disponibilidade · Énóis",
      title: "Sua disponibilidade",
      subtitle: "A semana em que sua agenda admite compromissos. Ela se repete toda semana.",
      errorSave: "Não foi possível salvar a disponibilidade. Tente de novo.",
      errorLoad: "Não foi possível carregar sua disponibilidade.",
      errorLoadHint:
        "Sem ler a semana salva, salvar apagaria o que você já tinha. Tente carregar de novo.",
    },
    importIcs: "Importar .ics",
    importIcsHint: "Traz os compromissos de outra agenda para esta.",
    importIcsError: "Não foi possível importar o arquivo. Tente de novo.",
    subscription: {
      seoTitle: "Assinatura da agenda · Énóis",
      title: "Assinatura da agenda",
      subtitle:
        "Um endereço privado que o Google Calendar, o Apple Calendar ou qualquer leitor de `.ics` acompanha sozinho.",
      errorLoad: "Não foi possível carregar a assinatura. Tente de novo.",
      errorCreate: "Não foi possível criar o link. Tente de novo.",
      errorRegenerate: "Não foi possível gerar outro link. Tente de novo.",
      errorRevoke: "Não foi possível revogar o link. Tente de novo.",
      copied: "Link copiado.",
      copyError: "Não foi possível copiar. Selecione o endereço e copie à mão.",
    },
  },

  groups: {
    seoTitle: "Grupos · Énóis",
    title: "Grupos",
    subtitle:
      "Espaços privados por interesse, projeto ou equipe — a conversa fica entre quem participa.",
    searchPlaceholder: "Buscar grupo...",
    empty: "Nenhum grupo encontrado.",
    members: (count: number) => `${count} ${count === 1 ? "membro" : "membros"}`,
    joinModeOpen: "Entrada aberta",
    hasNews: "Novidade no grupo",
    joinModeApproval: "Entrada por aprovação",
    join: "Entrar no grupo",
    requestJoin: "Pedir para entrar",
    pending: "Pedido pendente",
    leave: "Sair do grupo",
    joined: "Você participa",
    myGroups: "Seus grupos",
    myGroupsEmpty: "Você ainda não participa de nenhum grupo.",
    myGroupsEmptyHint: "Explore os grupos sugeridos ao lado para começar a participar.",
    myGroupsSearchEmpty: "Nenhum dos seus grupos corresponde à busca.",
    discover: "Descobrir",
    discoverSubtitle: "Grupos recomendados para você conhecer e participar.",
    discoverEmpty: "Você já participa de todos os grupos disponíveis!",
    discoverSearchEmpty: "Nenhum novo grupo encontrado para essa busca.",
    create: "Criar grupo",
    createTitle: "Criar grupo",
    createDescription: "Escolha o nome e como as pessoas entram. Dá para mudar depois.",
    name: "Nome do grupo",
    namePlaceholder: "Ex.: Turma do café",
    description: "Descrição",
    descriptionPlaceholder: "Do que o grupo trata?",
    logo: "Logo do grupo",
    logoHint: "Uma imagem quadrada (JPG ou PNG).",
    bannerLabel: "Banner do grupo",
    bannerHint: "Uma foto de capa ou um cabeçalho em HTML.",
    bannerPhoto: "Foto",
    bannerHtml: "HTML",
    bannerHtmlHint: "Dá para trocar por um cabeçalho em HTML depois, na edição do grupo.",
    addLogo: "Escolher logo",
    changeImage: "Trocar",
    removeImage: "Remover",
    addBanner: "Escolher banner",
    uploadError: "Não foi possível enviar a imagem. Tente novamente.",
    joinModeLabel: "Como as pessoas entram",
    openLabel: "Aberto — entra na hora",
    approvalLabel: "Por aprovação — você decide",
    createAction: "Criar",
    creating: "Criando...",
    createError: "Não foi possível criar o grupo.",
    joinError: "Não foi possível entrar no grupo.",
    leaveError: "Não foi possível sair do grupo.",
    share: "Compartilhar",
    shareCopied: "Link do grupo copiado!",
    shareError: "Não foi possível compartilhar o grupo.",
    notFound: "Grupo não encontrado.",
    loadError: "Não foi possível carregar os grupos.",
    topics: "Tópicos",
    allTopics: "Tudo",
    noTopics: "Nenhum tópico ainda.",
    noTopicsHint: "Quem administra o grupo cria os tópicos.",
    newTopic: "Novo tópico",
    topicName: "Nome do tópico",
    topicNamePlaceholder: "Ex.: Avisos",
    topicCreateError: "Não foi possível criar o tópico.",
    renameTopic: "Renomear tópico",
    topicRenameSuccess: "Nome do tópico atualizado.",
    topicRenameError: "Não foi possível renomear o tópico.",
    feedEmpty: "Nenhuma publicação ainda.",
    composerPlaceholder: "Escreva para o grupo...",
    publish: "Publicar",
    publishing: "Publicando...",
    publishError: "Não foi possível publicar.",
    membersOnly: "Entre no grupo para ver o feed privado.",
    edit: "Editar",
    editTitle: "Editar grupo",
    save: "Salvar",
    saving: "Salvando...",
    saveError: "Não foi possível salvar.",
    react: "Reagir",
    reactError: "Não foi possível reagir.",
    commentsTitle: "Comentários",
    commentPlaceholder: "Comente...",
    commentAction: "Comentar",
    commenting: "Enviando...",
    commentError: "Não foi possível comentar.",
    noComments: "Nenhum comentário ainda.",
    adminTitle: "Administração",
    requestsTitle: "Solicitações de ingresso",
    noRequests: "Nenhuma solicitação pendente.",
    approve: "Aprovar",
    reject: "Recusar",
    requestError: "Não foi possível decidir a solicitação.",
    membersTitle: "Membros",
    removeMember: "Remover",
    removeMemberTitle: (name: string) => `Remover ${name}?`,
    removeMemberDescription:
      "A pessoa deixa de ver o conteúdo do grupo e precisa pedir entrada de novo para voltar.",
    removeError: "Não foi possível remover o membro.",
    transfer: "Transferir propriedade",
    transferTitle: (name: string) => `Passar a propriedade para ${name}?`,
    transferDescription:
      "Você continua como administrador; a partir daqui é essa pessoa quem responde pelo grupo.",
    transferError: "Não foi possível transferir a propriedade.",
    roleOwner: "Dono",
    roleAdmin: "Administrador",
    roleModerator: "Moderador",
    roleMember: "Membro",
    removeAction: "Remover",
    removePostTitle: "Remover publicação?",
    removePostDescription: "Ela some do feed do grupo; a ação fica registrada na auditoria.",
    removePostError: "Não foi possível remover a publicação.",
    editCommentLabel: "Editar comentário",
    editCommentError: "Não foi possível editar o comentário.",
    removeCommentTitle: "Remover comentário?",
    removeCommentDescription: "Ele some da publicação; a ação fica registrada na auditoria.",
    admin: {
      title: "Administração da plataforma",
      description:
        "Decisões da administração da plataforma sobre este grupo. Excluir apaga o conteúdo junto; encerrar preserva o histórico.",
      open: "Gerenciar membros",
      delete: "Excluir grupo",
      deleteTitle: "Excluir grupo?",
      deleteBody: (name: string) =>
        `Esta é uma ação administrativa da plataforma e não pode ser desfeita: excluir “${name}” com todo o conteúdo dele?`,
      closeTitle: "Encerrar grupo?",
      closeBody: (name: string) =>
        `Encerrar “${name}”? O grupo sai da descoberta e não recebe novos membros; o conteúdo continua guardado.`,
      deleted: (name: string) => `Grupo “${name}” excluído.`,
      closed: (name: string) => `Grupo “${name}” encerrado. O conteúdo foi preservado.`,
      deleteError: "Não foi possível excluir o grupo.",
      closeError: "Não foi possível encerrar o grupo.",
      removed: "Membro removido do grupo.",
      removeError: "Não foi possível remover o membro.",
      removedOwner: "Dono removido; o grupo passou para o membro mais antigo que ficou.",
      transfer: {
        action: "Passar administração",
        hint: "O dono atual está sem login há mais de 7 dias. Escolha um membro que entrou recentemente para administrar o grupo.",
        title: "Passar administração do grupo",
        description: (name: string) =>
          `Escolha o membro ativo que passa a administrar “${name}”. O dono atual continua no grupo como administrador.`,
        reasonLabel: "Motivo (mínimo 10 caracteres)",
        reasonPlaceholder: "Explique por que a administração está sendo passada",
        reasonTooShort: "O motivo precisa de pelo menos 10 caracteres.",
        confirm: "Passar administração",
        empty: "Nenhum outro membro ativo para receber a administração.",
        inactive: "Sem login recente",
        lastLogin: "Último login",
        neverLoggedIn: "Nunca entrou",
        done: (name: string) => `Grupo “${name}” passou para a nova administração.`,
        error: "Não foi possível passar a administração do grupo.",
      },
      roles: {
        OWNER: "Dono",
        ADMIN: "Administrador",
        MODERATOR: "Moderador",
        MEMBER: "Membro",
      },
      loadError: "Não foi possível carregar os membros.",
    },
    removeCommentError: "Não foi possível remover o comentário.",
  },

  appearance: {
    action: "Aparência",
    description:
      "Escolha o tema e as cores do app. O tema acompanha a sua conta entre dispositivos; as cores finas valem neste aparelho.",
    purchasedThemeApplied: "Tema aplicado.",
    purchasedThemeError: "Não foi possível aplicar o tema agora.",
    // Separadores que o design system ainda não traz no vocabulário padrão da "Aparência do
    // perfil" (#1356); o resto dos textos vem de `defaultMessages` do DS.
    profileLookTabIdentity: "Identidade",
    profileLookTabItems: "Itens",
  },

  errors: {
    unexpected: "Erro inesperado. Tente novamente.",
    details: {
      http: (status: number) => `HTTP ${status}`,
      postPath: (path: string) => `POST ${path}`,
    },
    /** Replaces the API message for codes whose raw text is not fit for the screen. */
    apiMessages: {
      /** Escrita com cookie de sessão sem o header anti-CSRF: só acontece com página desatualizada. */
      CSRF_REQUIRED:
        "Não foi possível confirmar que o pedido veio do Énóis. Recarregue a página e tente de novo.",
      UNSAFE_LINK:
        "Um dos links não é permitido. Use endereços que comecem com http://, https:// ou mailto:.",
      /** A capacidade do ciclo do provedor acabou: nao e falha da pessoa, e o que o §3 do projeto pede. */
      IDENTITY_CAPACITY_EXHAUSTED:
        "As vagas desta etapa já foram usadas. Continue participando: avisamos aqui quando abrir de novo.",
      /** Tentar verificar sem convite da rodada: a tela mostra "esta chegando" e nada quebra. */
      IDENTITY_NOT_RELEASED:
        "Sua verificação ainda não foi liberada. Sua vez chega conforme sua participação na comunidade.",
      IDENTITY_IN_USE: "Você já tem uma verificação em andamento.",
      /** Provedor sem credenciais ou fora do ar: indisponibilidade, nunca culpa do usuario. */
      IDENTITY_PROVIDER_UNAVAILABLE:
        "A verificação de identidade não está disponível no momento. Tente novamente mais tarde.",
      IDENTITY_PROVIDER_ERROR:
        "O provedor de identidade não respondeu. Tente novamente em instantes.",
      /** Trava financeira: a integracao nao pode cobrar sem supervisao humana. */
      IDENTITY_BILLING_LOCKED:
        "A verificação está pausada enquanto confirmamos a capacidade. Voltamos assim que possível.",
      /** Recusas do voto do moderador: o painel usa o código para explicar na própria linha. */
      REPORT_IS_YOURS: "Você denunciou este conteúdo; outro moderador decide.",
      AUTHOR_CANNOT_VOTE: "Você é o autor do conteúdo denunciado; outro moderador decide.",
      ALREADY_REVIEWED: "Esta denúncia já foi revisada.",
      INVALID_VOTE: "Escolha punir ou descartar.",
      /** O mesmo código de verificação chegou duas vezes (ex.: clique duplo); só o primeiro vale. */
      TWO_FACTOR_CHALLENGE_ALREADY_USED:
        "Este código já foi usado. Se você já entrou, recarregue a página; senão, comece o login de novo.",
    } as Record<string, string>,
    knownCodes: {
      NETWORK_ERROR:
        "O navegador não conseguiu falar com a API. Se você estiver rodando localmente, verifique se o backend está em execução (ex.: `docker compose up` ou o servidor Java na porta 8081) e se a variável VITE_API_BACKEND no arquivo .env aponta para ele.",
      INVALID_CREDENTIALS:
        "E-mail ou senha incorretos. Confira os dados ou use 'Esqueci minha senha'.",
      SESSION_EXPIRED: "Sua sessão expirou. Entre novamente.",
      MEDIA_TYPE_NOT_ALLOWED:
        "Esse tipo de arquivo não é aceito aqui. Foto de perfil, capa, banner e ícones só aceitam imagem; currículo só aceita PDF.",
      IMAGE_CONTENT_NOT_ALLOWED:
        "Esta imagem parece conter conteúdo pornográfico e não pode ser enviada. Se acredita que houve um engano, tente outra imagem.",
      IMAGE_CANNOT_BE_VERIFIED:
        "Não foi possível verificar esta imagem. Tente outro arquivo ou converta para JPG ou PNG.",
      IMAGE_MODERATION_UNAVAILABLE:
        "A verificação de imagens está indisponível no momento. Tente novamente mais tarde.",
      IMAGE_TOO_LARGE_TO_VERIFY:
        "Essa imagem tem quadros demais ou é grande demais para verificar. Envie uma versão menor ou com menos quadros.",
      MEDIA_PROCESSING_FAILED:
        "Não conseguimos processar esse arquivo. Confira se ele não está corrompido e se o formato bate com o conteúdo, e tente de novo.",
      MEDIA_PROCESSING_UNAVAILABLE:
        "O processamento de arquivos está ocupado ou indisponível agora. Tente novamente em alguns instantes.",
      IMPORT_TOO_LARGE:
        "Esse arquivo do LinkedIn é grande demais para importar. Baixe de novo só os dados do perfil (sem mensagens e conexões) e tente outra vez.",
      IDEMPOTENCY_KEY_REQUIRED:
        "O backend rejeitou a requisição por falta de Idempotency-Key. Recarregue a página; se o problema persistir, há um bug no front-end (src/lib/api-client.ts).",
      /**
       * Foto/PDF acima do teto da limpeza de metadados (40 MB), não do upload (500 MB): o arquivo
       * cabe no envio, mas não dá para processar. A mensagem não pode prometer um limite que o
       * envio não tem.
       */
      MEDIA_TOO_LARGE:
        "Não conseguimos processar esse arquivo: ele é grande demais para este tipo de envio. Diminua o tamanho e tente de novo.",
      MEDIA_SIZE_MISMATCH:
        "O upload não bateu com o arquivo escolhido. Escolha o arquivo de novo e envie outra vez.",
      MEDIA_UPLOAD_FAILED: "O envio não terminou. Verifique sua conexão e tente novamente.",
      /** Falha ao gravar o arquivo no armazenamento ou ao preparar o temporário no servidor. */
      MEDIA_UPLOAD_UNAVAILABLE:
        "Não conseguimos guardar o arquivo agora. Tente novamente em alguns instantes.",
      MEDIA_STORAGE_WRITE_FAILED:
        "Não conseguimos guardar o arquivo agora. Tente novamente em alguns instantes.",
      /** O armazenamento de mídia está desligado no servidor: não é o arquivo, é a infraestrutura. */
      MEDIA_STORAGE_DISABLED:
        "O envio de arquivos está indisponível no momento. Tente novamente mais tarde.",
    },
  },

  auth: {
    signupClosed: {
      title: "Cadastros fechados no momento",
      description:
        "A criação de contas está pausada. Quem já tem conta entra normalmente; se você ainda não participa, acompanhe as novidades por aqui.",
    },
    fields: {
      fullName: "Nome completo",
      birthDate: "Data de nascimento",
      email: "E-mail",
      password: "Senha",
      newPassword: "Nova senha",
    },
    placeholders: {
      name: "Maria da Silva",
      email: "voce@exemplo.com",
      newPassword: "Mínimo de 8 caracteres",
      password: "Sua senha",
    },
    validation: {
      invalidEmail: "E-mail inválido",
      loginPasswordMin: "A senha precisa ter ao menos 6 caracteres",
      signupNameMin: "Como podemos te chamar?",
      passwordMin: "Use ao menos 8 caracteres",
      birthDateRequired: "Informe a data de nascimento.",
      birthDateFuture: "A data de nascimento não pode estar no futuro.",
      birthDateMinAge: "A idade mínima para criar conta é 16 anos.",
      termsRequired:
        "É preciso confirmar que você tem 16 anos ou mais e aceitar os termos. Menores de 18 anos precisam da autorização de um responsável.",
    },
    password: {
      forgot: "Esqueci minha senha",
    },
    seo: {
      authTitle: "Entrar ou criar conta · Énóis",
      authDescription: "Acesse sua conta ou entre para o Énóis, uma rede humana feita por gente.",
      resetTitle: "Redefinir senha · Énóis",
      resetDescription: "Defina uma nova senha para sua conta no Énóis.",
    },
    captcha: {
      label: "Verificação de segurança",
      loading: "Carregando a pergunta...",
      placeholder: "Resposta",
      refresh: "Trocar pergunta",
      required: "Resolva a verificação de segurança para criar a conta.",
    },
    signup: {
      title: "Vamos começar.",
      subtitle: "Crie sua conta em menos de um minuto.",
      termsPrefix: "Confirmo que tenho 16 anos ou mais e aceito os ",
      termsLink: "Termos de Uso",
      termsAnd: " e a ",
      privacyLink: "Política de Privacidade",
      termsSuffix: ".",
    },
    login: {
      title: "Bem-vindo de volta.",
      subtitle: "Continue de onde parou.",
      /** `sessao=encerrada`: a sessão caiu de propósito (troca de senha ou de e-mail), não por tempo. */
      sessionEnded: {
        title: "Sua sessão foi encerrada",
        description:
          "Por segurança, a conta sai de todos os aparelhos quando a senha ou o e-mail muda. Entre com os dados de agora.",
      },
    },
    social: {
      google: "Continuar com Google",
      googleSignup: "Criar conta com Google",
      linkedin: "Entrar com LinkedIn",
      linkedinSignup: "Criar conta com LinkedIn",
      divider: "ou com e-mail",
      /** Aplicativo OAuth ainda em aprovação/verificação, então a entrada por ele falha. */
      pendingApproval: (provider: string) =>
        `O login com ${provider} está aguardando aprovação do OAuth e ainda não foi liberado. Entre com e-mail e senha por enquanto.`,
      /** O ambiente desligou o provedor: a API recusa o start com 403 `OAUTH_PROVIDER_DISABLED`. */
      providerDisabled: (provider: string) =>
        `O login com ${provider} não está disponível neste ambiente. Entre com e-mail e senha por enquanto.`,
      callbackError: "Não foi possível concluir o login social. Tente novamente.",
      /** O convite de login social expira em 15 min e é de uso único (voltar/reusar cai aqui). */
      stateExpired:
        "Esta tentativa de login expirou ou já foi usada. Feche este aviso, volte para a tela de entrada e clique no botão de novo — funciona na primeira tentativa.",
      /** O LinkedIn recusou publicar em nome da pessoa: produto "Share on LinkedIn" pendente no app. */
      linkedinScope:
        "O LinkedIn ainda não liberou a publicação por este aplicativo. Nada mudou na sua conta — você pode reconectar mais tarde; o time já está vendo isso.",
      callbackLoading: "Concluindo o login...",
      callbackTitle: "Entrando · Énóis",
      cancelled: "Você cancelou o login. Nada foi alterado na sua conta.",
      accountExists:
        "Essa conta já existe. Você não pode criar outra com o mesmo e-mail — entre com a senha que você já usa; depois, se quiser, vincule o Google pelo seu perfil.",
      emailRequired:
        "O provedor não informou um e-mail. Entre com e-mail e senha e vincule a conta depois.",
    },
    /** Estado do cadastro/login com a conta pendente de confirmação de e-mail. */
    pending: {
      title: "Confirme seu e-mail",
      description: (email: string) =>
        `Se este e-mail puder ser usado, você vai receber uma mensagem em ${email} com o próximo passo. A conta só é criada depois que você abrir o link.`,
      step1: "O link vale por 24 horas e só pode ser usado uma vez.",
      step2: "Confira a caixa de spam se não encontrar em alguns minutos.",
      step3: "A conta nasce (e o acesso libera) assim que o e-mail for confirmado.",
      resend: "Reenviar o link",
      sending: "Enviando...",
      sent: "Link reenviado. Confira seu e-mail.",
      failed: "Não foi possível enviar agora. Tente de novo em instantes.",
      limited: "Muitos reenvios seguidos. Aguarde cerca de uma hora antes de tentar de novo.",
      wrongEmail: "E-mail errado? Você pode criar outra conta ou falar com o suporte.",
    },
    /** Segundo fator: passo extra no login e tela de segurança. */
    twoFactor: {
      title: "Confirmação em duas etapas",
      totpHint: "Abra seu aplicativo authenticator e informe o código de 6 dígitos.",
      emailHint: "Enviamos um código de 6 dígitos para o seu e-mail. Ele vale por 10 minutos.",
      code: "Código",
      codePlaceholder: "000000 ou código de recuperação",
      confirm: "Confirmar e entrar",
      resend: "Reenviar o código por e-mail",
      resent: "Código reenviado. Confira seu e-mail.",
      recoveryHint:
        "Perdeu o acesso ao app ou ao e-mail? Use um código de recuperação no lugar do código.",
      pageTitle: "Segurança da conta · Énóis",
      pageHeading: "Segurança e verificação",
      pageDescription:
        "Conta verificada sustenta a sua credibilidade na rede. Confirme o e-mail ou ative a verificação em duas etapas.",
      statusVerified: "Conta verificada",
      statusPending: "Conta não verificada",
      reputationZero:
        "Enquanto a conta não estiver verificada, a sua reputação fica multiplicada por zero.",
      emailSection: "E-mail",
      emailConfirmed: (email: string) => `E-mail confirmado: ${email}`,
      emailPending: "E-mail ainda não confirmado.",
      emailResend: "Reenviar o link de confirmação",
      emailResent: "Link reenviado. Confira seu e-mail.",
      totpSection: "Aplicativo authenticator",
      totpActive: "Ativo neste momento.",
      totpInactive: "Adicione uma camada a mais exigindo um código do app a cada login.",
      totpStart: "Configurar aplicativo",
      totpSetupTitle: "Adicione no seu aplicativo",
      totpSetupDescription:
        "Abra o Google Authenticator, 1Password ou outro app compatível e adicione a chave abaixo (ou cole a URI otpauth).",
      totpSecretLabel: "Chave para digitar no app",
      totpSecretCopied: "Chave copiada.",
      totpUriLabel: "URI otpauth (para colar no app)",
      totpCodeLabel: "Código mostrado no aplicativo",
      totpEnable: "Ativar verificação em duas etapas",
      totpDisable: "Desativar",
      totpBackupTitle: "Guarde os códigos de recuperação",
      totpBackupDescription:
        "Use um deles se perder o acesso ao aplicativo. Cada código vale uma vez e não serão mostrados de novo.",
      totpDone: "Entendi, guardei meus códigos",
      providerSection: "Segundo fator pelo provedor",
      providerActive:
        "Sua conta entra por Google/Apple, que confirma o e-mail e responde pela segunda etapa. É por isso que a conta já consta como verificada.",
      email2faSection: "Código por e-mail",
      email2faActive: "Ativo: a cada login enviamos um código para o seu e-mail.",
      email2faInactive: "Receba um código de 6 dígitos por e-mail em cada login.",
      email2faEnable: "Ativar por e-mail",
      email2faConfirmHint: "Enviamos um código para o seu e-mail. Informe-o para confirmar.",
      email2faConfirm: "Confirmar código",
      email2faDisable: "Desativar",
      passwordRequired: "Senha atual",
      passwordHelp: "Confirme sua senha atual.",
      /** Ligar ou desligar o segundo fator encerra a sessão nos outros aparelhos. */
      otherDevicesNotice: "Ativar ou desativar encerra sua sessão nos outros aparelhos.",
      /** Depois de 5 códigos errados o desafio é invalidado, mesmo para o código certo. */
      tooManyAttempts:
        "Muitas tentativas com código errado. Por segurança, comece o login de novo com e-mail e senha.",
      /** No código por e-mail, reenviar gera um código novo e zera as tentativas. */
      tooManyAttemptsEmail:
        "Muitas tentativas com código errado. Peça um novo código por e-mail e tente de novo.",
      backupLeft: (count: number) =>
        `${count} código${count === 1 ? "" : "s"} de recuperação ainda válido${count === 1 ? "" : "s"}.`,
      error: "Não foi possível concluir agora. Tente novamente.",
      wrongPassword: "Senha incorreta.",
      unavailable:
        "A verificação por aplicativo ainda não está disponível nesta instalação. Use o código por e-mail.",
      notConfigured:
        "Falta configurar a chave de segurança no servidor (REDE_SECURITY_ENCRYPTION_KEY).",
      verifyIdentity: "Verificar identidade",
    },
    verify: {
      title: "Confirmando e-mail · Énóis",
      confirmTitle: "Confirme seu e-mail",
      confirmDescription:
        "Clique no botão para ativar sua conta. O link vale por 24 horas e só funciona uma vez.",
      confirmButton: "Confirmar meu e-mail",
      verifying: "Confirmando seu e-mail...",
      doneTitle: "E-mail confirmado!",
      doneDescription: "Sua conta está ativa. Vamos te levar para o app.",
      goToApp: "Ir para o app",
      invalidTitle: "Link inválido",
      invalidDescription:
        "Este link de confirmação não é válido. Entre com seu e-mail e senha para receber um novo.",
      usedTitle: "Link já usado",
      usedDescription:
        "Este link já foi utilizado para confirmar a conta. Se ainda não conseguiu entrar, peça um novo link.",
      expiredTitle: "Link expirado",
      expiredDescription:
        "O link de confirmação vale por 24 horas. Entre com seu e-mail e senha para receber outro.",
      resend: "Pedir um novo link",
    },
    /** Vínculo de provedores na conta (só Google; Apple aparece apenas para desvincular). */
    links: {
      lastMethod:
        "Este é o único jeito de entrar na sua conta. Defina uma senha (em “Trocar senha”) antes de desvincular.",
      unlinkError: "Não foi possível desvincular agora. Tente novamente.",
      linkError: "Não foi possível iniciar a vinculação. Tente novamente.",
      /**
       * O backend responde OAUTH_NOT_CONFIGURED quando falta credencial do provedor (ver
       * `SocialLoginService.buildAuthorizationUrl`) — dizer isso é melhor que "tente novamente",
       * que manda a pessoa repetir um clique que nunca vai funcionar.
       */
      notConfigured: (provider: string) =>
        `O ${provider} ainda não está configurado no Énóis. Tente novamente mais tarde.`,
      /** Nome do provedor quando a tela não sabe qual foi (o rótulo vem de OAUTH_PROVIDER_LABELS). */
      providerFallback: "provedor",
      /** Publicação automática no LinkedIn (produto "Share on LinkedIn"). */
      linkedinSync: {
        saved: "Preferência de sincronização salva.",
        unavailable: "Não foi possível ligar a sincronização agora.",
      },
    },
    terms: {
      prefix: "Ao continuar, você concorda com os ",
      terms: "Termos",
      conjunction: " e com a ",
      privacy: "Política de Privacidade",
      end: ".",
    },
    forgot: {
      title: "Recuperar senha",
      checkEmail: "Verifique seu e-mail",
      sentDescription:
        "Se existir uma conta com esse e-mail, enviaremos um link para redefinir sua senha.",
      understood: "Entendi",
      description: "Informe o e-mail da sua conta e enviaremos um link de redefinição.",
      sendLink: "Enviar link",
    },
    reset: {
      invalidLink: "Link inválido ou expirado. Solicite uma nova redefinição de senha.",
      usedLink: "Este link já foi usado. Solicite uma nova redefinição de senha.",
      successTitle: "Senha redefinida!",
      successDescription:
        "Sua senha foi atualizada com sucesso. Já pode entrar na sua conta, e suas conversas " +
        "continuam disponíveis com a senha nova.",
      keysNotRewrapped:
        "Suas conversas continuam aqui, mas o aparelho que guarda as chaves não estava disponível " +
        "agora para protegê-las com a senha nova. Entre no aparelho onde você usava o Énóis com " +
        "esta conta para concluir — de um aparelho novo, sem as chaves, as conversas antigas não " +
        "abrem com a senha nova.",
      enterNow: "Entrar agora ",
      title: "Definir nova senha",
      description: "Escolha uma nova senha para acessar sua conta.",
      action: "Redefinir senha ",
      remembered: "Já lembrou sua senha? ",
    },
  },

  moderacaoReview: {
    title: "Revisão de denúncia",
    type: "Tipo",
    reporter: "Denunciante",
    reported: "Denunciado",
    noAuthor: "Autor não identificado para este alvo",
    content: "Conteúdo do post denunciado",
    confirmHint: "Confirme com a sua sessão de admin — cada ação é registrada.",
    penalize: "Penalizar o autor",
    warn: "Avisar o autor",
    deletePost: "Excluir o post",
    ban: "Banir o autor",
    removeCompany: "Remover a página empresarial",
    applied: "Ação aplicada.",
    actionError: "Não foi possível aplicar a ação.",
    alreadyReviewed: "Esta denúncia já foi revisada.",
    forbidden: "Sessão sem acesso de admin para esta fila.",
    notFound: "Denúncia não encontrada.",
    notFoundDescription: "Ela pode ter sido removida ou o link está errado.",
    capture: "Captura da chamada no momento da denúncia",
    captureMissing: "Esta denúncia de chamada veio sem captura de tela.",
    participants: "Na sala quando a denúncia foi feita",
    reportedAt: (when: string) => `Denúncia feita em ${when}`,
  },
  onboarding: {
    seoTitle: "Boas-vindas · Énóis",
    /** Sugestões de habilidade no primeiro passo: amplas, porque a rede não é só de tecnologia. */
    skillSuggestions: [
      "Comunicação",
      "Design",
      "Programação",
      "Fotografia",
      "Escrita",
      "Gestão de projetos",
      "Marketing",
      "Dados",
      "Música",
      "Ensino",
    ],
    errors: {
      INVALID_ASSUNTO:
        "Um dos assuntos escolhidos não existe mais. Revise a lista e tente de novo.",
      TOO_MANY_SKILLS: "Escolha até 20 habilidades.",
      TOO_MANY_ITEMS: "Você marcou mais itens do que o limite. Desmarque alguns e tente de novo.",
      SKILL_TOO_LONG: "Uma das habilidades ficou longa demais. Encurte e tente de novo.",
      CONFLICTING_PREFERENCE:
        "Um dos assuntos está na sua lista de assuntos que você não quer ver. Ajuste em Personalização.",
      generic: "Não deu pra salvar agora. Tente de novo em instantes.",
    } as Record<string, string>,
  },

  personalization: {
    saved: "Preferências salvas.",
    saveError: "Não foi possível salvar as preferências. Tente novamente.",
    // O BATATA liga no clique (sem esperar o "Salvar"); se a gravação falhar, a tela volta e
    // a pessoa precisa saber por quê.
    batataError: "Não foi possível aplicar o Modo BATATA. Tente novamente.",
  },
  corporate: {
    seoTitle: "Perfil profissional · Énóis",
    title: "Perfil profissional",
    subtitle:
      "Uma versão profissional da mesma conta: a sua apresentação de trabalho, com @ próprio. Faixas, reputação e seguidores continuam sendo os da sua conta.",
    notCreatedTitle: "Você ainda não tem um perfil profissional",
    notCreatedBody:
      "Crie para publicar no feed corporativo, se candidatar a vagas com a sua identidade de trabalho e ter um @ profissional próprio.",
    username: "@ profissional",
    usernameHint: "3 a 30 caracteres: letras, números, ponto, hífen ou underline.",
    nametag: "Nametag (@ e fim da URL)",
    nametagHint:
      "É o @ do perfil e o endereço público dele. Não precisa ser igual ao do seu perfil social.",
    nametagChange: "Alterar nametag",
    nametagChanged: "Nametag alterado.",
    nametagWarning:
      "Ao alterar, o endereço antigo deixa de funcionar — quem salvou o link anterior não chega mais.",
    nametagInvalid: "Use 3 a 30 caracteres, começando e terminando em letra ou número.",
    name: "Nome profissional",
    headline: "Headline",
    bio: "Sobre (profissional)",
    bannerHtml: "Capa em HTML/CSS (opcional)",
    bannerHtmlHint:
      "Se preenchida, esta capa substitui a imagem. Roda isolada, como a capa do perfil social.",
    bannerHtmlPlaceholder: '<div style="...">...</div>',
    location: "Localização",
    industry: "Indústria / área",
    externalLinks: "Links (separados por vírgula)",
    create: "Criar perfil profissional",
    save: "Salvar",
    saved: "Perfil profissional salvo.",
    saveError: "Não foi possível salvar. Tente novamente.",
    activate: "Ativar perfil",
    activated: "Perfil profissional ativo.",
    deactivate: "Desativar",
    deactivated: "Perfil profissional desativado. Nada foi apagado.",
    statusLabel: "Estado",
    status: {
      DRAFT: "Rascunho (só você vê)",
      ACTIVE: "Ativo (aparece para todos)",
      DISABLED: "Desativado (só você vê)",
    },
    activateHint: "Para ativar, preencha a headline.",
    importTitle: "Trazer do perfil social",
    importBody:
      "Escolha o que quer trazer. Nada é copiado sem a sua escolha: marque só o que fizer sentido publicar profissionalmente.",
    importEmpty: "O seu perfil social não tem nada que possa ser trazido.",
    importConfirm: "Trazer selecionados",
    imported: "Campos trazidos do perfil social.",
    importField: {
      name: "Nome",
      headline: "Headline",
      bio: "Sobre",
      avatar: "Foto de perfil",
      banner: "Capa",
      bannerHtml: "Capa em HTML/CSS",
      location: "Localização",
    },
    changeAvatar: "Trocar foto",
    changeBanner: "Trocar capa",
    uploading: "Enviando...",
    uploadError: "Não foi possível enviar a imagem. Tente novamente.",
    publicProfile: {
      notFoundTitle: "Perfil profissional não encontrado",
      notFoundBody: "Este perfil pode não existir ou estar desativado.",
      loadErrorTitle: "Não foi possível carregar este perfil",
      loadErrorBody: "Pode ser a conexão. Tente abrir de novo daqui a pouco.",
      postsTitle: "Publicações",
      empty: "Nenhuma publicação por aqui ainda.",
      editMine: "Editar o meu perfil profissional",
      backToFeed: "Voltar ao feed",
    },
  },
  presence: {
    title: "Estado de presença",
    change: "Mudar presença",
    unavailable: "O estado de presença ainda não está disponível neste servidor.",
    updateError: "Não foi possível atualizar sua presença. Tente novamente.",
    options: {
      AVAILABLE: { label: "Disponível", hint: "Você aparece online." },
      AWAY: { label: "Ausente", hint: "Você aparece como ausente." },
      DO_NOT_DISTURB: {
        label: "Não perturbar",
        hint: "Silencia os avisos no dispositivo, menos segurança e moderação.",
      },
      INVISIBLE: { label: "Invisível", hint: "Você aparece offline para outras pessoas." },
    },
    publicStatus: {
      AVAILABLE: "Disponível",
      AWAY: "Ausente",
      DO_NOT_DISTURB: "Não perturbar",
      INVISIBLE: "Offline",
      OFFLINE: "Offline",
    },
  },
  account: {
    /** Link de volta das subpáginas de conta (o mesmo rótulo do item do hub). */
    back: "Conta e segurança",
    linkedGames: {
      seoTitle: "Jogos vinculados · Énóis",
      back: "Conta e segurança",
      title: "Jogos vinculados",
      description:
        "Jogos que guardam o seu progresso na sua conta do Énóis. Desvincular apaga o progresso guardado aqui e o jogo deixa de reconhecer você.",
      empty: "Você ainda não vinculou o progresso de nenhum jogo.",
      loadError: "Não foi possível carregar os jogos vinculados agora.",
      retry: "Tentar de novo",
      open: (title: string) => `Abrir ${title}`,
      unlinkConfirm: (title: string) =>
        `Desvincular ${title}? O progresso guardado na sua conta será apagado.`,
    },
    identity: {
      saved: "Identidade salva.",
      badgesFull: "Você já tem 5 emblemas.",
      error: "Não foi possível salvar. Tente novamente.",
    },
    linkedinImport: {
      done: (created: number, updated: number) => {
        const partes: string[] = [];
        if (created > 0) partes.push(`${created} ${created === 1 ? "item novo" : "itens novos"}`);
        if (updated > 0)
          partes.push(`${updated} ${updated === 1 ? "item atualizado" : "itens atualizados"}`);
        return `LinkedIn sincronizado: ${partes.join(" e ")}.`;
      },
      /** Reimportar SINCRONIZA: o que já existe é atualizado, não duplicado. */
      nothingNew: "Nada mudou: o que você marcou já está igual no seu perfil.",
      /** O perfil tem teto por seção; o que não coube fica claro em vez de falhar pela metade. */
      capReached:
        "Alguns itens não couberam: o perfil aceita até 10 experiências, 10 formações e 10 certificações.",
    },
    linkedinContacts: {
      autoOn: "Convite automático ligado: a fila está sendo enviada.",
      autoOff: "Convite automático desligado. Os contatos já importados ficam na fila.",
      imported: (invited: number, queued: number) => {
        const partes: string[] = [];
        if (invited > 0)
          partes.push(`${invited} ${invited === 1 ? "convite enviado" : "convites enviados"}`);
        if (queued > 0) partes.push(`${queued} na fila`);
        return partes.length > 0
          ? `Contatos importados: ${partes.join(" e ")}.`
          : "Contatos importados do LinkedIn.";
      },
    },
    settingsSeoTitle: "Conta e segurança",
    /** Página única de "Aparência e personalização" (`/conta/aparencia`). */
    appearance: {
      seoTitle: "Aparência e personalização · Énóis",
    },
    menu: {
      blockedUsers: "Usuários bloqueados",
      /** Recebe os milésimos crus da carteira: o saldo do menu também é faísca e fagulha. */
      walletBalance: (balance: number) => formatFaisca(balance),
      /** O backend não confirmou: os cookies da sessão continuariam valendo. */
      logoutFailed: "Não foi possível sair agora. Sua sessão continua ativa neste aparelho.",
      logoutRetry: "Tentar de novo",
      identityLoadError: "Não deu para carregar sua identidade profissional.",
      identityRetry: "Tentar de novo",
      /**
       * O menu muda por inteiro ao trocar de identidade; sem este aviso, quem acabou de conhecer a
       * alternância lê a mudança como bug (issue #560). A segunda frase diz que as opções mudam
       * junto, que é o que a troca faz de fato.
       */
      activeIdentity: {
        SOCIAL: "Você está no perfil Social. As opções abaixo mudam com ele.",
        PROFESSIONAL: "Você está no perfil Profissional. As opções abaixo mudam com ele.",
      },
      /** After switching: the side menu now shows the other interface's items (#560). */
      switchedTo: {
        SOCIAL: "Perfil Social ativo. O menu agora mostra comunidades, grupos e eventos.",
        PROFESSIONAL: "Perfil Profissional ativo. O menu agora mostra vagas, serviços e mentoria.",
      },
      /** Escolheu Profissional sem perfil ativo: o menu leva ao cadastro em vez de dizer "ativo" (#1411). */
      professionalNotReady:
        "Você escolheu a interface Profissional. Crie ou ative seu perfil profissional para usá-la por inteiro.",
      pushDenied: "Permissão de notificação negada. Libere nas configurações do navegador.",
      /** Pedido fechado sem escolha: não é negado, dá para tentar de novo. */
      pushDismissed: "O pedido de permissão ficou sem resposta. Toque em ligar de novo.",
      pushUnavailable: "Este dispositivo não suporta notificações no celular.",
      pushServerOff: "As notificações no celular ainda não estão disponíveis.",
      pushError: "Não foi possível ativar as notificações. Tente novamente.",
    },
    changeEmail: {
      error: "Não foi possível alterar o e-mail. Tente novamente.",
    },
    changePassword: {
      error: "Não foi possível trocar a senha. Confira a senha atual.",
      errorCreate: "Não foi possível criar a senha. Tente novamente.",
      // Quem troca a senha está no aparelho que tem as chaves, e é ele que conclui: entrar com a
      // senha nova AQUI retoma o envio pendente na primeira tela. Avisar "num aparelho novo,
      // configure" seria mandar a pessoa justo para o lugar onde as gerações presas não abrem mais.
      // A promessa é condicional ("se o envio falhar de novo"): a conclusão depende de entrar com a
      // senha nova nesta aba — redefinir por e-mail não entrega a senha, e a pendência espera.
      keysNotRewrapped:
        "Sua senha foi alterada, mas as chaves das mensagens ainda não foram atualizadas no servidor. Entre NESTE aparelho com a senha nova (é preciso ser a que você acabou de definir) para tentar de novo — não reconfigure as mensagens em outro aparelho antes disso.",
      // A ativa foi recifrada; as antigas que faltaram só abrem por aparelho com a chave privada.
      keysAlreadyMoved:
        "Sua senha foi alterada e as mensagens de agora já abrem com ela. Algumas conversas mais antigas ainda não — entre NESTE aparelho com a senha nova (a que você acabou de definir) para concluir.",
    },
    deleteAccount: {
      error: "Não foi possível excluir a conta. Confira a senha.",
    },
  },

  /** Central de configurações (`/configuracoes`): uma categoria por página, com navegação própria. */
  settings: {
    seoTitle: "Configurações · Énóis",
    title: "Configurações",
    description:
      "Aparência, perfil, experiência, bem-estar, notificações, privacidade, rede cooperativa e conta num só lugar.",
    navLabel: "Seções das configurações",
    back: "Configurações",
    nav: {
      overview: "Visão geral",
      appearance: "Aparência",
      profile: "Perfil",
      experience: "Experiência",
      wellbeing: "Bem-estar",
      notifications: "Notificações",
      privacy: "Privacidade",
      cooperative: "Rede cooperativa",
      account: "Conta",
    },
    overview: {
      sectionsLabel: "Categorias das configurações",
      intro:
        "Escolha uma categoria para abrir a página dela. Cada seção cuida de um assunto e tem navegação própria.",
      support: {
        title: "Apoie o Énóis",
        description:
          "Uma rede independente também precisa de pessoas que acreditam nela. Sua contribuição ajuda a manter o Énóis funcionando, evoluindo e construindo novas possibilidades para toda a comunidade.",
        cta: "Quero apoiar",
      },
    },
    categories: {
      appearance: {
        title: "Aparência do aplicativo",
        description: "Tema, cores e preferências visuais que só você vê.",
        items: "Tema do aplicativo · Cores e personalização · Preferências visuais",
      },
      profile: {
        title: "Personalização do perfil",
        description: "Como outras pessoas veem a sua vitrine: temas, identidade e itens.",
        items: "Perfil social · Perfil profissional · Identidade · Itens",
      },
      experience: {
        title: "Experiência",
        description: "O que você quer ver, assuntos que prefere evitar e áreas que não quer ver.",
        items: "O que quero ver · Assuntos que não gosto · O que não quero ver · Novidades",
      },
      wellbeing: {
        title: "Bem-estar",
        description: "Lembretes de pausa e de descanso para usar o Énóis com equilíbrio.",
        items: "Lembrete de pausa · Lembrete de descanso",
      },
      notifications: {
        title: "Notificações",
        description: "Avisos neste aparelho e preferências de avisos da conta.",
        items: "Avisos neste aparelho · Preferências de avisos",
      },
      privacy: {
        title: "Privacidade",
        description: "Mídia sensível, pessoas bloqueadas ou silenciadas e suas denúncias.",
        items: "Exibição · Bloqueios · Silenciados · Denúncias",
      },
      cooperative: {
        title: "Rede cooperativa",
        description:
          "Escolha se este navegador participa da rede com identidade própria, limites e consentimento explícito.",
        items: "Participação voluntária · Limites · Dispositivos",
      },
      account: {
        title: "Conta",
        description: "E-mail, senha, segurança, vínculos, suporte e encerramento da conta.",
        items: "Acesso · Segurança · Vínculos · Encerrar conta",
      },
    },
    appearance: {
      seoTitle: "Aparência do aplicativo · Configurações · Énóis",
      title: "Aparência do aplicativo",
      description:
        "Personalize como você visualiza o Énóis. Estas escolhas valem para você e este aparelho — não mudam o que outras pessoas veem no seu perfil.",
      themeTitle: "Tema e cores do aplicativo",
      themeHint:
        "Coleções, modo claro ou escuro, paletas, cor de destaque, fundos, prévia e arquivo do tema. As mudanças valem na hora.",
      visualTitle: "Preferências visuais",
      visualHint:
        "Desempenho, movimento e efeitos deste aparelho. Não mudam o tema nem o perfil público.",
      performanceTitle: "Desempenho e dados",
      motionTitle: "Movimento e efeitos",
      saved: "Preferências visuais salvas.",
      saveError: "Não foi possível salvar as preferências visuais. Tente novamente.",
      loadError: "Não foi possível carregar as preferências visuais.",
      profileTitle: "Personalização do perfil",
      profileHint:
        "O tema e a identidade que outras pessoas veem no seu perfil ficam em outra seção.",
      profileLink: "Abrir Personalização do perfil",
    },
    profile: {
      seoTitle: "Personalização do perfil · Configurações · Énóis",
      title: "Personalização do perfil",
      description:
        "Personalize como outras pessoas visualizam a sua presença no Énóis. O que você mudar aqui aparece na sua vitrine pública.",
      publicNotice:
        "Você está editando a vitrine pública do seu perfil. O tema do aplicativo — que só você vê — fica em Aparência do aplicativo.",
      appThemeLink: "Abrir Aparência do aplicativo",
      previewTitle: "Prévia do perfil público",
      previewHint:
        "É assim que a sua vitrine aparece para quem visita. A prévia acompanha o que você escolhe antes de salvar.",
      previewSocial: "Perfil social",
      previewProfessional: "Perfil profissional",
      loadError: "Não foi possível carregar o seu perfil agora.",
    },
    experience: {
      seoTitle: "Experiência · Configurações · Énóis",
      title: "Experiência",
      description:
        "Escolha o que você quer ver, os assuntos que prefere evitar, as áreas que não quer ver e se quer receber o resumo de novidades.",
      loadError: "Não foi possível carregar suas preferências de conteúdo.",
      retry: "Tentar de novo",
      save: "Salvar preferências",
      recommendationGroup: "Recomendação",
      recommendationHint:
        "Escolha assuntos para priorizar ou evitar nos feeds personalizados. O mesmo assunto não pode ficar nos dois lados: marcar num tira do outro.",
      whatsNewTitle: "Novidades",
      whatsNewHint: "O resumo do que mudou no Énóis é opcional e fica desligado por padrão.",
      whatsNewToggle: "Mostrar o que há de novo",
      whatsNewToggleHint:
        "Quando ligado, abre um aviso com as novidades da versão uma vez a cada atualização publicada.",
      summary: (liked: number, blocked: number, hidden: number) =>
        `${liked} ${liked === 1 ? "assunto preferido" : "assuntos preferidos"} · ${blocked} ${blocked === 1 ? "evitado" : "evitados"} · ${hidden} ${hidden === 1 ? "área oculta" : "áreas ocultas"}`,
      topics: {
        add: "Adicionar assuntos",
        addFor: (section: string) => `Adicionar assuntos em ${section}`,
        remove: (topic: string, section: string) => `Remover ${topic} de ${section}`,
        searchLabel: "Buscar assuntos",
        searchPlaceholder: "Buscar assunto...",
        noResults: "Nenhum assunto encontrado.",
        optionsLabel: (section: string) => `Assuntos disponíveis para ${section}`,
      },
    },
    wellbeing: {
      seoTitle: "Bem-estar · Configurações · Énóis",
      title: "Bem-estar",
      description: "Defina lembretes gentis de pausa e descanso para usar o Énóis com equilíbrio.",
      pauseTitle: "Lembrete de pausa",
      restTitle: "Lembrete de descanso",
      pauseOn: (minutes: number) =>
        `Estado atual: ativado — o lembrete aparece a cada ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`,
      pauseOff: "Estado atual: desativado — nenhum lembrete de pausa será mostrado.",
      restOn: "Estado atual: ligado — o lembrete aparece entre meia-noite e cinco da manhã.",
      restOff: "Estado atual: desligado — nenhum lembrete de descanso será mostrado.",
      loadError: "Não foi possível carregar suas preferências de bem-estar.",
      retry: "Tentar de novo",
    },
    notifications: {
      seoTitle: "Notificações · Configurações · Énóis",
      title: "Notificações",
      description:
        "Escolha o que chega até você e por onde: avisos neste aparelho e preferências de avisos da conta.",
      deviceHint:
        "A permissão é do navegador e vale só neste aparelho; ligar ou desligar aqui não muda as preferências da conta.",
      deviceUnavailable: "Este navegador não oferece avisos neste aparelho.",
      preferencesTitle: "Preferências de avisos",
      preferencesHint:
        "O que gera aviso, o resumo semanal por e-mail, o silêncio e as categorias de avisos da conta.",
    },
    privacy: {
      seoTitle: "Privacidade · Configurações · Énóis",
      title: "Privacidade",
      description:
        "Controle o que aparece revelado para você e quem fica de fora da sua experiência.",
      displayTitle: "Exibição",
      displayHint: "O que aparece revelado para você no feed, no perfil e na colagem.",
      peopleTitle: "Pessoas e moderação",
      peopleHint: "Listas e registros ligados à sua conta.",
    },
    cooperative: {
      seoTitle: "Rede cooperativa · Configurações · Énóis",
      title: "Rede cooperativa",
      description:
        "Decida se este navegador participa da rede cooperativa do Énóis. Nada é ativado escondido: a chave e o registro só nascem quando você ativar.",
      optInNote:
        "A participação é opcional e fica ligada a este navegador. Você pode desativar quando quiser; a chave privada fica guardada só aqui e nunca sai do navegador.",
      loading: "Carregando o estado deste dispositivo…",
      unsupportedTitle: "Participação indisponível neste navegador",
      unsupportedBody:
        "Este navegador não oferece WebCrypto e IndexedDB juntos, então não dá para criar nem guardar a chave do dispositivo. Nada foi gerado nem enviado.",
      stateTitle: "Estado deste dispositivo",
      stateHint: "O que o Control Plane sabe sobre este navegador e o que foi detectado aqui.",
      phaseLabel: "Participação",
      phase: {
        initializing: "Verificando…",
        unsupported: "Sem suporte",
        inactive: "Desativado",
        activating: "Ativando…",
        active: "Ativo",
        revoked: "Revogado",
        error: "Falha",
      },
      serverStatusLabel: "Situação no servidor",
      serverStatus: {
        ACTIVE: "Ativo",
        PENDING_APPROVAL: "Aguardando aprovação",
        SUSPENDED: "Suspenso",
        QUARANTINED: "Em quarentena",
        REVOKED: "Revogado",
      },
      nodeIdLabel: "Identificador do nó",
      thumbprintLabel: "Impressão da chave",
      credentialLabel: "Credencial válida até",
      lastHeartbeatLabel: "Último contato",
      none: "Ainda não registrado",
      notRegistered: "Este navegador ainda não participa da rede.",
      revokedNotice:
        "Este dispositivo foi revogado e não pode mais falar com o Control Plane. Limpe os dados locais para registrar uma chave nova.",
      discardLocal: "Limpar dados deste dispositivo",
      discardLocalHint: "Apaga a chave e a credencial guardadas neste navegador.",
      errorNotice: (code: string) => `Não foi possível concluir a última operação (${code}).`,
      capabilitiesTitle: "Recursos detectados",
      capabilities: {
        webCrypto: "WebCrypto",
        indexedDb: "IndexedDB",
        opfs: "OPFS",
        webRtc: "WebRTC",
        webWorker: "Web Worker",
        wasm: "WASM",
      },
      available: "disponível",
      unavailable: "indisponível",
      participationTitle: "Participação neste navegador",
      participationHint:
        "Defina os limites e o que este navegador pode fazer. Armazenamento e processamento começam desligados; o processamento local roda em worker isolado só com seu consentimento e, nesta etapa, ainda não há tráfego P2P.",
      displayNameLabel: "Nome deste dispositivo",
      displayNamePlaceholder: "Ex.: Notebook de casa",
      displayNameHint: "Aparece só para você na lista de dispositivos da sua conta.",
      storageLabel: "Armazenamento máximo (MB)",
      storageLimitHint:
        "Espaço em disco que este navegador aceita ceder para fragmentos cooperativos. Zero desliga o limite.",
      bandwidthLabel: "Banda máxima (Mbps)",
      bandwidthLimitHint: "Teto de tráfego para as transferências P2P. Zero desliga o limite.",
      processingToggle: "Permitir processamento",
      processingHint:
        "Consente executar tarefas locais tipadas em worker isolado, incluindo tarefas remotas assinadas de pares autorizados.",
      storageToggle: "Permitir armazenamento",
      storageHint:
        "Consente guardar fragmentos criptografados próprios e de pares enquanto a aba estiver visível; o servidor nunca recebe os dados.",
      activate: "Ativar neste navegador",
      activating: "Ativando…",
      saveLimits: "Salvar limites",
      savingLimits: "Salvando…",
      deactivate: "Desativar neste navegador",
      deactivating: "Desativando…",
      deactivateHint:
        "Pausa o heartbeat e retira os consentimentos. O dispositivo continua registrado e pode ser reativado ou revogado abaixo.",
      activationSuccess: "Participação ativada neste navegador.",
      limitsSaved: "Limites salvos.",
      deactivated: "Participação desativada neste navegador.",
      discardSuccess: "Dados locais deste dispositivo apagados.",
      revokedSuccess: "Dispositivo revogado. Novas operações ficaram bloqueadas.",
      genericError: "Não foi possível concluir a operação. Tente novamente.",
      saveError: "Não foi possível salvar os limites.",
      activateError: "Não foi possível ativar a participação.",
      deactivateError: "Não foi possível desativar a participação.",
      revokeError: "Não foi possível revogar o dispositivo.",
      discardError: "Não foi possível apagar os dados locais.",
      contributionTitle: "Contribuição neste dispositivo",
      contributionHint: "O que este navegador já fez pela rede e o estado do executor local.",
      tasksDoneLabel: "Tarefas executadas",
      tasksFailedLabel: "Tarefas com falha",
      queuedLabel: "Na fila local",
      executionTitle: "Executor local",
      executionHint:
        "O worker isolado só aceita o contrato tipado desta etapa; nenhum código recebido é avaliado.",
      executionState: {
        unavailable: "Indisponível",
        paused: "Pausado",
        idle: "Ocioso",
        running: "Executando",
        error: "Falha",
      },
      workerAvailable: "Web Worker disponível neste navegador.",
      workerUnavailable: "Web Worker indisponível neste navegador.",
      executionError: (code: string) => `Último erro do executor local (${code}).`,
      networkTitle: "Rede P2P entre navegadores",
      networkHint:
        "O Data Channel só abre com a aba visível e a participação ativa; os dados de aplicação não passam pelo servidor.",
      networkState: {
        unsupported: "Sem WebRTC",
        inactive: "Pausada",
        idle: "Disponível",
        discovering: "Descobrindo pares",
        connecting: "Conectando",
        error: "Falha",
      },
      networkSupported: "WebRTC disponível neste navegador.",
      networkUnsupported: "Este navegador não oferece RTCPeerConnection.",
      networkDirectLabel: "Mensagens diretas",
      networkRelayLabel: "Mensagens por relay",
      networkPeersLabel: "Pares conectados",
      networkDiscoveredLabel: "Pares descobertos",
      networkError: (code: string) => `Último erro da rede P2P (${code}).`,
      storageTitle: "Armazenamento cooperativo",
      storageSectionHint:
        "Fragmentos são cifrados com AES-GCM no navegador; o servidor nunca recebe os dados. O armazenamento só opera com a aba visível, participação ativa e pares conectados que aceitaram guardar réplicas.",
      storageAvailable: "Backend local disponível neste navegador.",
      storageUnavailable: "Nenhum backend de armazenamento disponível neste navegador.",
      storageBackend: {
        memory: "Memória",
        opfs: "OPFS",
        indexeddb: "IndexedDB",
        unavailable: "Indisponível",
      },
      storageFragmentsLabel: "Fragmentos guardados",
      storageUploadsLabel: "Réplicas enviadas",
      storageDownloadsLabel: "Recuperações remotas",
      storageReleasesLabel: "Liberações",
      storageExpiredLabel: "Expirados",
      storageCorruptedLabel: "Corrompidos",
      storageReconciledLabel: "Reconciliados",
      storageLimitLabel: "Cota local",
      storageLimitValue: (limitMb: number) => `${limitMb} MB`,
      storageUsedValue: (usedMb: string) => `${usedMb} MB`,
      storageUsedOfLimit: (usedMb: string, limitMb: number) => `${usedMb} de ${limitMb} MB usados`,
      storageError: (code: string) => `Último erro do armazenamento cooperativo (${code}).`,
      storageUsedLabel: "Espaço usado",
      zeroTasks: "Nenhuma tarefa executada",
      zeroStorage: "0 MB usados",
      countersNote:
        "Os contadores vêm do runtime local desta aba: processamento, rede P2P e armazenamento cooperativo só operam com participação ativa e aba visível.",
      devicesTitle: "Dispositivos da sua conta",
      devicesHint:
        "Cada navegador registrado tem uma chave própria. Revogar bloqueia novas operações e invalida a credencial.",
      devicesLoading: "Carregando dispositivos…",
      devicesError: "Não foi possível carregar seus dispositivos.",
      devicesRetry: "Tentar de novo",
      devicesEmpty: "Nenhum dispositivo participando ainda.",
      thisDevice: "Este dispositivo",
      deviceLimits: (
        storageMb: number,
        bandwidthMbps: number,
        storage: boolean,
        processing: boolean,
      ) =>
        `${storageMb} MB · ${bandwidthMbps} Mbps · armazenamento ${storage ? "permitido" : "desligado"} · processamento ${processing ? "permitido" : "desligado"}`,
      deviceLastSeen: (date: string) => `Último contato: ${date}`,
      deviceRegistered: (date: string) => `Registrado em ${date}`,
      revoke: "Revogar",
      revokeTitle: (name: string) => `Revogar ${name}?`,
      revokeBody:
        "A credencial deste navegador é invalidada na hora e ele não pode mais enviar heartbeat nem receber operações. Esta ação não pode ser desfeita.",
      revokeLocalBody:
        "Este é o dispositivo atual: além de invalidar a credencial no servidor, a chave e a credencial guardadas neste navegador serão apagadas.",
      revokeConfirm: "Revogar dispositivo",
      cancel: "Cancelar",
      permissionsTitle: "Permissões temporárias",
      permissionsHint:
        "O dono da conta concede permissões com prazo curto para este navegador executar tarefas ou armazenar fragmentos. Capacidade e consentimento são pré-requisitos, nunca permissão sozinha.",
      noPermissions: "Nenhuma permissão temporária concedida neste dispositivo.",
      permissionRequired: "Permissão temporária exigida.",
      consentRequired: "Consentimento do dono necessário para este escopo.",
      capabilityMissing: "Este navegador não declara a capacidade necessária.",
      generationLabel: "Geração",
      expiresAtLabel: "Expira em",
      statusLabel: "Situação",
      scopeLabel: "Escopo",
      scopeTaskExecute: "Executar tarefas locais",
      scopeStorageStore: "Armazenar fragmentos",
      statusActive: "Ativa",
      statusRevoked: "Revogada",
      statusExpired: "Expirada",
      statusSuperseded: "Superada",
      grantTitle: "Conceder permissão",
      grantHint:
        "Escolha o escopo e a validade. A permissão expira automaticamente e pode ser revogada a qualquer momento.",
      ttlLabel: "Validade (segundos)",
      ttlHint: "Mínimo 30 e máximo 900 segundos. O padrão é 300 segundos (5 minutos).",
      grantButton: "Conceder",
      granting: "Concedendo…",
      grantSuccess: "Permissão concedida com sucesso.",
      grantError: "Não foi possível conceder a permissão.",
      revokePermissionButton: "Revogar permissão",
      revokingPermission: "Revogando…",
      revokePermissionSuccess: "Permissão revogada.",
      revokePermissionError: "Não foi possível revogar a permissão.",
      consumeHint:
        "Cada uso da permissão consome um nonce único; repetir o mesmo uso é bloqueado (replay).",
    },
    account: {
      seoTitle: "Conta · Configurações · Énóis",
      title: "Conta",
      description: "E-mail, senha, segurança, vínculos e tudo o que é da sua conta.",
      accessTitle: "Acesso e segurança",
      accessHint: "Entre com segurança e mantenha seus vínculos em dia.",
      statusTitle: "Situação da conta",
      statusHint: "Moderação e supervisão parental.",
      dangerTitle: "Encerrar conta",
      dangerHint: "Ações permanentes.",
    },
  },

  landing: {
    seo: {
      title: "Énóis, rede social gratuita, sem anúncios e com feed que termina",
      description:
        "Rede social gratuita com conversas, comunidades, vagas, mentoria e jogos. Sem anúncios, sem plano pago, e o feed termina quando o conteúdo acaba.",
      ogDescription:
        "Sem anúncio, sem paywall e sem rolagem infinita. Rede social em construção com quem usa, de código aberto.",
      ogImageAlt: "Identidade visual do Énóis com seu símbolo e slogan.",
    },
    /**
     * Números da comunidade. A janela vai escrita por extenso de propósito: é o número de quem
     * USOU a plataforma no período (sessão viva ou publicação), não o de contas criadas, sem a
     * frase inteira, o visitante lê "usuários" e entende "cadastros". Vem de cache do servidor
     * (~10 min), é público e agregado, e some sozinho da página se a consulta falhar.
     */
    community: {
      eyebrow: "Quem já está aqui",
      activeLabel: (days: number) => `pessoas usaram o énóis nos últimos ${days} dias`,
      totalLabel: "contas na plataforma",
      note: "Números públicos e agregados, sem identificar ninguém. O servidor recalcula a cada poucos minutos.",
    },
    nav: {
      proposal: "A proposta",
      practice: "Na prática",
      exists: "O que existe",
      community: "Comunidade",
      contribute: "Contribuir",
    },
    hero: {
      badge: "Rede social gratuita",
      title: "Uma rede social que não vive da sua atenção.",
      description:
        "No énóis você publica, entra em comunidades, procura vaga, faz mentoria e joga. Não tem anúncio nem plano pago, e o feed avisa quando acaba.",
      join: "Entrar no énóis",
      proposal: "Ver a proposta",
      facts: {
        free: "Gratuita, sem plano pago",
        noAds: "Sem anúncio",
        feedEnds: "O feed acaba e avisa",
      },
    },
    problem: {
      eyebrow: "O problema",
      title: "Você entra para conversar. A plataforma quer que você fique.",
      paragraphs: [
        "Quando a receita vem da sua atenção, o produto é desenhado para render mais tempo de tela, mais reação e mais retorno.",
        "O énóis parte de outra conta: sem anúncio, a plataforma não ganha quando você perde tempo. Isso decide o que a gente constrói e o que recusa construir.",
      ],
      standardTitle: "Como costuma ser",
      standardPoints: [
        "Tempo de tela é a métrica principal.",
        "Notificação feita para trazer você de volta.",
        "Alcance decidido em leilão de anúncio.",
        "Pessoa vira inventário de publicidade.",
      ],
      oursTitle: "Como é no énóis",
      oursPoints: [
        "Não há anúncio.",
        "Todo mundo usa os mesmos recursos, sem plano pago.",
        "O feed termina quando o conteúdo acaba, e mostra o aviso.",
        "Pessoas moderam, com regras escritas antes de qualquer punição.",
        "A foto do almoço e a vaga da empresa cabem no mesmo perfil.",
      ],
    },
    principles: {
      eyebrow: "Na prática",
      title: "O que dá para conferir no produto",
      description: "Seis compromissos que já valem hoje.",
      items: [
        {
          title: "Gratuito",
          text: "Sem anúncio, sem plano pago e sem versão premium. Todo mundo tem os mesmos recursos.",
        },
        {
          title: "O feed acaba",
          text: "Quando as publicações terminam, aparece o aviso “Você viu tudo por enquanto.” Não há rolagem sem fim.",
        },
        {
          title: "Vídeo sem som automático",
          text: "O vídeo toca sem som e só enquanto está à vista. Ao rolar para longe, ele para.",
        },
        {
          title: "Perfil do seu jeito",
          text: "Bio, capa e páginas aceitam HTML e CSS escritos por você. A cor do tema é você quem escolhe.",
        },
        {
          title: "Regras escritas, moderação por pessoas",
          text: "As diretrizes são públicas e valem para todo mundo, inclusive para quem denuncia. Você acompanha a denúncia, e uma pessoa a revisa.",
        },
        {
          title: "Desenvolvimento aberto",
          text: "API pública documentada, canal de suporte com registro e resposta, e um produto que muda conforme a comunidade aponta.",
        },
      ],
    },
    product: {
      eyebrow: "Já funciona",
      title: "O que existe hoje",
      description: "Parte abre sem conta. O resto pede só um cadastro gratuito.",
      capture: {
        alt: "Captura da página pública de vagas do énóis, com filtros por nível, local e tipo e cartões de vagas abertas",
        caption: "Página de vagas, enois.ia.br/vagas, aberta sem login.",
      },
      groups: [
        {
          label: "Conversas",
          items: [
            "Publicações em vários tipos: pergunta, artigo, projeto, página, notícia, tutorial, oportunidade, avaliação e divertimento",
            "Mais de trinta assuntos para marcar do que cada post é",
            "Comentários com imagem, GIF e áudio, com reações, edição e respostas aninhadas",
            "Menções, salvos e a opção de ver só o que você ainda não tocou",
            "Páginas em HTML e CSS publicadas como post, com player de vídeo e áudio",
          ],
        },
        {
          label: "Comunidades e grupos",
          items: [
            "Comunidades com capa própria, feita de foto ou de HTML e CSS",
            "Canais privados por assunto, fora de todos os feeds",
            "Grupos com feed, tópicos e moderação em camadas",
            "Post fixado, denúncia e regras públicas em toda parte",
          ],
        },
        {
          label: "Trabalho e estudo",
          items: [
            "Vagas publicadas aqui e vindas de fontes públicas (Remotive, Jobicy, RemoteOK, Himalayas)",
            "Candidatura com triagem de quem publicou a vaga",
            "Empresas com perfil próprio e projetos de comunidade",
            "Mentoria com agenda de sessões",
            "Eventos online, presenciais ou híbridos, com confirmação",
            "Currículo em PDF no perfil, que viaja com a candidatura",
          ],
        },
        {
          label: "Brincadeira e criação",
          items: [
            "Jogos da comunidade, jogáveis no navegador, com avaliações e comentários",
            "Minigames com Palavras e Édraw em destaque, além de jogos rápidos com faíscas",
            "Loja de aparências, com molduras animadas de avatar",
            "Marketplace de temas e conteúdos, com o autor no catálogo",
            "Projetos de comunidade, com página própria e ciclo de revisão",
          ],
        },
        {
          label: "Gente e conta",
          items: [
            "Perfil e publicações com link público, que abrem sem login",
            "Bio, capa e páginas em HTML e CSS escritos por você",
            "Busca por pessoas, comunidades, vagas, eventos e jogos",
            "Conexões, pedidos, salvos, bloqueios e denúncias que você acompanha",
            "Mensagens diretas e de comunidade, com imagem, GIF e áudio",
            "Notificações no app e no celular",
          ],
        },
        {
          label: "Moeda interna",
          items: [
            "Faíscas: a moeda circula entre as pessoas, sem dinheiro real",
            "Carteira com extrato, transferências instantâneas e resgate em bens",
          ],
        },
      ],
      links: {
        jobs: "Abrir as vagas",
        blogs: "Ler os blogs",
        guidelines: "Ler as diretrizes",
        api: "Ver a API pública",
      },
    },
    build: {
      eyebrow: "Em construção",
      title: "Ainda está em construção.",
      paragraphs: [
        "O énóis muda com o que a comunidade aponta: o que confunde, o que trava, o que falta.",
        "O que ainda não está resolvido a gente diz, inclusive o que esta página não conta.",
      ],
      channels: {
        contact: {
          label: "Falar com a equipe",
          description: "Suporte com registro e resposta.",
        },
        guidelines: {
          label: "Ler as diretrizes",
          description: "As regras da comunidade, públicas e iguais para todos.",
        },
        api: {
          label: "Integrar pela API",
          description: "API pública e documentada, para integrar e automatizar.",
        },
      },
    },
    contribute: {
      eyebrow: "Código aberto",
      title: "Como contribuir com o código",
      description:
        "O código do Énóis é aberto e segue um processo. Antes de abrir um PR, conte quem você é, o que quer resolver e confirme que leu as regras.",
      rulesTitle: "Passo a passo",
      rules: [
        "Leia o guia de contribuição e o código de conduta antes de escrever código.",
        "Abra ou assuma uma issue: mudanças grandes precisam de conversa antes do PR.",
        "Mande mudanças pequenas, com teste e a descrição do problema que resolvem.",
        "A revisão é uma conversa técnica. Quem mantém o projeto decide o merge.",
      ],
      guide: "Ler o guia de contribuição",
      guideUrl: "https://github.com/Rede-ENois/enois-backend/blob/main/CONTRIBUTING.md",
      formTitle: "Quero contribuir",
      formDescription:
        "Informe seus dados. O trabalho acontece no GitHub; o e-mail é só para falar sobre a contribuição.",
      fields: {
        name: "Nome",
        namePlaceholder: "Como devemos chamar você",
        github: "GitHub",
        githubPlaceholder: "@usuario ou https://github.com/usuario",
        email: "E-mail",
        emailPlaceholder: "voce@exemplo.com",
        area: "Área",
        areaPlaceholder: "Escolha uma área",
        experience: "Experiência",
        experiencePlaceholder: "Escolha uma faixa",
        message: "O que você quer contribuir?",
        messagePlaceholder:
          "O que você já fez, o que quer aprender ou qual problema quer resolver.",
      },
      areas: {
        engineering: "Engenharia",
        design: "Design",
        product: "Produto",
        data: "Dados",
        infra: "Infraestrutura",
        docs: "Documentação",
        community: "Comunidade",
        other: "Outro",
      },
      experiences: {
        beginner: "Iniciante",
        intermediate: "Intermediário",
        advanced: "Avançado",
        maintainer: "Mantenedor(a)",
      },
      termsPrefix: "Li e aceito as ",
      termsLink: "regras de contribuição e os termos de uso",
      termsSuffix: ".",
      submit: "Enviar candidatura",
      confirm: "Confirmar meus dados",
      sending: "Enviando...",
      successTitle: "Recebemos sua candidatura",
      successDescription:
        "Seu registro entrou na fila do projeto. Se houver uma issue ou um próximo passo para a sua área, entramos em contato pelo GitHub ou pelo e-mail informado.",
      verifiedGithubHint:
        "O GitHub vem do seu vínculo verificado; ele não pode ser alterado por aqui.",
      verifiedSuccessTitle: "Dados confirmados",
      verifiedSuccessDescription:
        "Você já aparece no painel de contribuintes. A verificação é o próprio GitHub, sem aprovação manual.",
      again: "Enviar outra",
      error: "Não foi possível enviar agora. Tente de novo em alguns minutos.",
      validationName: "Informe seu nome (pelo menos 2 caracteres).",
      validationGithub: "Informe seu usuário do GitHub.",
      validationEmail: "Informe um e-mail válido.",
      validationTerms: "Para enviar, aceite as regras e os termos.",
    },
    finalCta: {
      eyebrow: "Crie sua conta",
      title: "Entre agora e ajude a definir o que o énóis vai ser.",
      description: "Criar conta é gratuito, leva um minuto e não pede cartão.",
      free: "Gratuito é regra do projeto, não promoção.",
      createAccount: "Criar minha conta",
      existingAccount: "Já tenho conta",
      finePrint: "Sem cartão de crédito · Sem anúncios · Sem plano premium",
    },
    securityNote: {
      eyebrow: "Aviso a quem testa segurança",
      title: "Testem na sandbox, não contra a nossa API.",
      body: "Faça testes de segurança só no ambiente de sandbox, nunca contra a nossa API. Os repositórios são abertos, e só autorizamos testes em ambiente simulado. Teste executado contra a nossa API será tratado como crime cibernético e denunciado.",
      closing: "Somos uma rede social sem fins lucrativos, construída junto com a comunidade.",
      repoLink: "Ver os repositórios abertos",
    },
    footer: {
      copyright: (year: number) => `© ${year} Énóis · Rede social gratuita e em construção.`,
      tagline: "Rede social gratuita, sem anúncios e sem paywall, em construção com quem usa.",
      sectionsLabel: "Nesta página",
      projectLabel: "O projeto",
      privacy: "Privacidade",
      terms: "Termos",
      contact: "Contato",
      api: "API pública",
      seals: "Selos",
      about: "Sobre o énóis",
      home: "Início",
      emotesTitle: "De onde vêm as figurinhas",
      emotes:
        "As figurinhas das conversas não são nossas nem foram feitas por nós: vêm do BetterTTV e do FrankerFaceZ, e cada uma continua pertencendo a quem a criou. O énóis não vende, não licencia e não usa essas imagens fora do site — mantém só uma cópia em cache, para elas abrirem na hora nas conversas. Se você é autor de uma figurinha e quer que ela saia do ar aqui, escreva pela página de contato e ela sai.",
      emotesRemoval: "Pedir a remoção de uma figurinha",
      kenneyTitle: "Arte de cena dos looks",
      kenney:
        "Os cenários dos looks prontos da loja são feitos com sprites de Kenney (kenney.nl), doados ao domínio público sob a licença Creative Commons Zero (CC0 1.0). O crédito não é exigido pela licença — a arte pode ser copiada, modificada e usada à vontade —, mas fica aqui porque o desenho é de outra pessoa.",
      kenneyCredit: "Kenney.nl · licença CC0 1.0",
    },
  },

  /**
   * Página "Sobre o énóis" e o aviso de independência que também aparece no rodapé.
   *
   * O texto do `disclaimer` é o pedido da Mel, palavra por palavra: ele existe para afastar
   * confusão com organizações homônimas (por exemplo, a ONG de jornalismo de mesmo nome). Não é
   * uma promessa de proteção de marca — é uma declaração de identidade do projeto.
   */
  about: {
    seoTitle: "Sobre o énóis · Projeto independente e sem fins lucrativos",
    seoDescription:
      "O énóis é um projeto independente, comunitário e sem fins lucrativos. Leia o aviso de independência em relação a outras organizações e marcas de nome semelhante.",
    title: "Sobre o énóis",
    intro:
      "Uma rede social gratuita feita por gente, sem anúncios, sem paywall, em construção com quem usa.",
    independenceTitle: "Projeto independente",
    disclaimer:
      "O énóis é um projeto independente, comunitário e sem fins lucrativos, desenvolvido com o objetivo de promover conexões e interações entre pessoas. Não possuímos vínculo, afiliação ou associação com outras organizações ou marcas de nome semelhante, salvo quando expressamente informado.",
    contact: "Dúvidas sobre a identidade do projeto podem ser enviadas pela página de contato.",
    back: "Voltar para a página inicial",
  },

  feed: {
    seo: {
      title: "Énóis · Início",
      description: "Publicações, perguntas e projetos da sua rede.",
    },
    you: "Você",
    refreshing: "Atualizando publicações…",
    loadingMore: "Carregando mais publicações…",
    endOfFeed: "Você viu tudo por enquanto.",
    loadError: "Não foi possível carregar as publicações. A conexão falhou, não o feed.",
    retry: "Tentar de novo",
    loadMore: "Carregar mais",
    scrollToTop: "Voltar ao topo",
    newPosts: "Novos posts",
    newPostsCount: (count: number) => (count === 1 ? "1 novo post" : `${count} novos posts`),
    empty: "Sem publicações por enquanto. As da sua rede aparecem aqui.",
    emptyInteracted:
      "Você ainda não interagiu com nada. O que você comentar, reagir ou guardar aparece aqui.",
    composer: {
      removeMedia: "Remover mídia",
      topic: "Assunto",
      topicRequired: "Escolha o assunto",
      topicHint: "Obrigatório. Coloca o post nos filtros certos do feed.",
      schedule: "Agendar",
      scheduleDate: "Data e hora",
      scheduleConfirm: "Agendar publicação",
      scheduleHint: "A publicação aparece no feed na hora marcada.",
      scheduleDone: (date: string) => `Post agendado para ${date}.`,
      scheduleCancelled: "Agendamento cancelado.",
      scheduledTitle: (count: number) =>
        `${count} ${count === 1 ? "post agendado" : "posts agendados"}`,
      scheduledFor: (date: string) => `Vai ao ar em ${date}`,
      scheduledPage: "Página agendada",
      scheduleCancel: "Cancelar agendamento",
      scheduledDetails: "Detalhes",
      scheduledHide: "Fechar detalhes",
      scheduledPreview: "Prévia",
      scheduledPreviewNote: "É o texto que vai ao ar na hora marcada.",
      scheduledPreviewError: "Corrija antes de agendar:",
      scheduledRecheck: "Conferência do agendado",
      scheduledReady: "Pronto para ir ao ar.",
      scheduledEdit: "Trazer para o compositor",
      scheduledEditNote:
        "Editar é trazer o agendado de volta ao compositor; o original sai da fila e você agenda de novo quando terminar.",
      scheduledBack: "Voltar ao compositor",
      scheduledInCommunity: "Em comunidade",
      agendadoSemAssunto: "O agendado voltou sem assunto: escolha um antes de agendar de novo.",
      agendadoComAnexos: "Os anexos do agendado não voltam para o compositor: anexe de novo.",
      tipoIndisponivel: "Esse tipo de post não está disponível para a sua identidade agora.",
      publishedOffer: "Publicado. Quer compartilhar no LinkedIn?",
      linkedinShare: "Compartilhar no LinkedIn",
      placeholder: "Escreva sua publicação",
      types: {
        insight: "Insight",
        article: "Artigo",
        business: "Corporativo",
        question: "Pergunta",
        project: "Projeto",
        opportunity: "Oportunidade",
        news: "Notícia",
        tutorial: "Tutorial",
        review: "Avaliação",
        divertido: "Divertido",
        complaint: "Reclamação",
        moment: "Momento",
        momentHint: "O momento some em 24 horas.",
        instante: "Instante",
        instanteHint: "O instante some em 1 hora.",
        poll: "Enquete",
        pollHint: "O campo de cima é a pergunta. Abaixo, de 2 a 6 alternativas.",
      },
      typePicker: {
        label: "Tipo",
        change: "Trocar o tipo da publicação",
      },
      article: {
        bodyLabel: "Texto do artigo",
        bodyPlaceholder: "Escreva o artigo. O campo de cima é o título.",
        bodyHint: "Até 10.000 caracteres. Publicação comum aceita até 1.200.",
      },
      media: "Mídia",
      video: "Vídeo",
      mediaCount: (count: number) => `${count} ${count === 1 ? "mídia" : "mídias"}`,
      mediaSpoiler: "Marcar mídias como spoiler",
      mediaSpoilerActive: "Mídias marcadas como spoiler",
      captionRequired: "Escreva uma legenda para publicar",
      uploadProgress: (progress: number) => `Enviando… ${progress}%`,
      imageChecking: "Verificando imagem…",
      imageCheckError: "Não foi possível verificar a imagem. Remova e tente de novo.",
      imageUploadNetworkError: "A conexão caiu no envio da imagem. Remova e anexe de novo.",
      imageProhibitedTitle: "Imagem ocultada",
      imageProhibitedMessage:
        "Este arquivo foi identificado como conteúdo sexual e não pode ser publicado. Se houve engano, fale com a moderação.",
      /** Réplica no feed profissional (#723): a mesma publicação, assinada pelo perfil profissional. */
      crossPost: {
        byType:
          "Para ir também ao feed profissional, use um tipo profissional: insight, projeto, oportunidade, tutorial ou artigo.",
        noProfile: "Sem perfil profissional ativo, a publicação não vai ao feed profissional.",
      },
      /** Limites de vídeo (issue #656): a checagem local avisa antes de o upload sair. */
      videoLimitTitle: "Vídeo grande demais",
      videoLimitSize: (mb: number, minutes: number) =>
        `A rede aceita vídeos de até ${mb}MB e ${minutes} minutos. Encurte o vídeo ou reduza a qualidade e tente de novo.`,
      videoLimitDuration: (minutes: number) =>
        `A rede aceita até ${minutes} minutos de vídeo apenas. Encurte o vídeo e tente de novo.`,
      videoLimitClose: "Entendi",
      publishError: "Não foi possível publicar. Tente de novo.",
      publishErrorTitle: "Não foi possível publicar:",
      page: "Página",
      pagePlaceholder: "Cole o HTML da página",
      pageLabel: "HTML da página",
      pageDescription:
        "O HTML é o conteúdo da publicação, sem texto separado. Imagem, vídeo e áudio por link https tocam na página. Scripts, formulários e requisições externas não rodam. Links de YouTube, Vimeo, Twitch, Dailymotion e Spotify viram player abaixo da página. PDF vira link.",
      pageEmpty: "Cole o HTML para ver a pré-visualização.",
      professionalSetupTitle: "Publique como profissional",
      professionalSetupBody:
        "No modo profissional, você publica pelo perfil profissional. Crie ou ative o seu para começar.",
      professionalSetupCta: "Configurar perfil profissional",
      professionalLoadErrorTitle: "Não foi possível carregar seu perfil profissional",
      professionalLoadErrorBody:
        "Sem ele, não dá para saber como a publicação sairia. Confira a conexão e tente de novo.",
      professionalLoadErrorRetry: "Tentar de novo",
      corporateDestination: (name: string) => `Publicando como ${name}, no feed profissional.`,
      alsoProfessional: "Publicar também no feed profissional",
    },
    personalizeFeed: "Personalizar feed",
    tabs: {
      forYou: "Para você",
      news: "Notícias",
      tutorials: "Tutoriais",
      opportunities: "Oportunidades",
      reviews: "Avaliações",
      fun: "Diversão",
      all: "Tudo",
      following: "Seguindo",
      discussions: "Discussões",
      unseen: "Ainda não vi",
      trending: "Em Alta",
      interacted: "Interações",
      projects: "Projetos",
      corporate: "Corporativo",
      corporateHint: "Corporativo (feed profissional)",
      type: "Tipo de feed",
      openList: "Escolher o tipo de feed",
      allTypes: "Todos os tipos",
    },
    sidebar: {
      connections: "Conexões",
      followers: "Seguidores",
      suggestions: "Sugestões para você",
      refreshSuggestions: "Ver outras sugestões",
      suggestionsDescription: "Interesses e objetivos em comum.",
      connect: "Conectar",
      happeningNow: "Acontecendo agora",
      seeAllEvents: "Ver todos os eventos",
      confirmed: (count: number) => `${count} ${count === 1 ? "confirmado" : "confirmados"}`,
      /** The day is on the ticket: the line carries time, format and who is going. */
      eventMeta: (time: string, format: string, confirmed: string) =>
        `${time} · ${format} · ${confirmed}`,
    },
    companyPrompt: {
      title: "Sua empresa no Énóis",
      description: "Publique vagas, projetos e serviços na página da sua empresa.",
      cta: "Criar página",
      dismiss: "Fechar",
      contextSwitch: "Modo profissional: empresas, vagas e serviços.",
    },
  },

  /**
   * Controles da administração da plataforma (`users.is_admin`). Só aparecem para quem
   * `/moderation/me` diz que é admin; o backend recusa qualquer outro papel em `/admin/moderation/**`.
   */
  platformAdmin: {
    /** Não é "moderador": moderador decide pela fila e pela votação; o admin age direto. */
    title: "Painel administrativo",
    open: "Ações administrativas",
    post: {
      remove: "Excluir postagem",
      title: "Excluir postagem?",
      description:
        "A postagem sai do ar para todo mundo, com o conteúdo preservado para a auditoria. O motivo fica registrado com o seu nome.",
      confirm: "Excluir postagem",
      placeholder: "Por que esta postagem está sendo excluída? (mínimo 10 caracteres)",
      tooShort: "Escreva pelo menos 10 caracteres.",
      removed: "Postagem excluída.",
      alreadyOffline: "Esta postagem já não estava no ar.",
      notFound: "Postagem não encontrada.",
      error: "Não foi possível excluir a postagem.",
    },
    profile: {
      open: "Ações administrativas",
      title: "Ações administrativas",
      description:
        "Advertências e sanções desta conta, aplicadas diretamente pela administração — sem votação. O motivo é obrigatório e fica no histórico.",
      error: "Não foi possível carregar o histórico desta conta.",
      warning: "Advertência registrada.",
      sanction: "Sanção aplicada. A pessoa perde a sessão na hora.",
      warningRevoked: "Advertência revogada.",
      accountDeleted: "Conta excluída e anonimizada.",
      accountDeleteError: "Não foi possível excluir a conta.",
      actionError: "Não foi possível concluir a ação.",
      historyEmpty: "Nenhuma advertência ou sanção nesta conta.",
      /**
       * O selo de apoiador registrado à mão, no painel do perfil. Para quando o Pix chegou e o
       * comprovante não foi reconhecido — sem isto a pessoa paga e fica sem o selo.
       */
      seal: {
        button: "Adicionar tag de apoiador",
        buttonDone: "Selo de apoiador registrado",
        hint: "Para quando a doação chegou e o comprovante não foi reconhecido. Registra o selo à mão, com o seu nome e o motivo.",
        title: "Adicionar tag de apoiador?",
        description: (target: string) =>
          `${target} passa a aparecer como apoiador no perfil e nas publicações. Um selo por conta: a próxima tentativa só confirma que já foi registrado.`,
        placeholder: "Por que o selo está sendo registrado à mão? (mínimo 10 caracteres)",
        tooShort: "Escreva pelo menos 10 caracteres.",
        confirm: "Registrar selo",
        cancel: "Cancelar",
        done: "Selo de apoiador registrado.",
        already: "Esta conta já tem o selo registrado.",
        error: "Não foi possível registrar o selo.",
      },
      reason: "Advertência",
      sanctionReason: "Sanção",
    },
  },

  posts: {
    /** Cartão do link publicado no post: miniatura, título e o botão que abre a página inteira. */
    linkPreview: {
      open: "Abrir página completa",
      /** Página do próprio Énóis: o botão leva para dentro do app, não para fora. */
      openInternal: "Abrir no Énóis",
      /** O site não respondeu: o cartão continua lá, só sem miniatura. */
      failed: "Não foi possível carregar a miniatura deste link.",
      imageAlt: (title: string) => `Prévia de ${title}`,
    },
    mediaSpoiler: {
      badge: "SPOILER",
    },
    /** Enquete: os rótulos e estados são do design system; o app só trata os erros da escrita. */
    poll: {
      error: "Não foi possível registrar o voto.",
      closedError: "O prazo desta enquete terminou.",
    },
    /** Fixar UM post no topo do feed da comunidade/grupo (a administração faz isso). */
    pin: {
      pin: "Fixar no topo",
      unpin: "Desafixar",
      pinned: "Fixado",
      error: "Não foi possível atualizar o fixado.",
    },
    page: {
      frameTitle: "Página publicada no post",
      loading: "Carregando a página…",
    },
    owner: {
      editDescription: "Edite o texto. Tags, mídias e comunidade não mudam.",
      deleteTitle: "Excluir publicação?",
      deleteDescription:
        "A publicação sai do feed e o link deixa de funcionar. Tags e mídias também somem.",
      confirmDelete: "Excluir",
      edited: "Publicação atualizada.",
      deleted: "Publicação excluída.",
      undo: "Desfazer",
      error: "Não foi possível concluir. Tente de novo.",
    },
    /**
     * Selos de post: a sinalizacao ao lado da reacao. Nove selos em grade 3x3 no seletor; um por
     * pessoa por post (clicar de novo tira, clicar em outro troca).
     */
    seals: {
      error: "Não foi possível salvar o selo. Tente de novo.",
    },
    reactions: {
      error: "Não foi possível reagir. Tente de novo.",
      restrictedError: "Sua conta está restrita e não pode reagir. Veja em Penalidades.",
      sessionError: "Sua sessão expirou. Entre de novo para reagir.",
      rateLimitError: "Muitas ações em pouco tempo. Aguarde um minuto e tente de novo.",
      /** Sem resposta do servidor (rede, bloqueio do proxy): não é recusa da reação. */
      networkError: "Sem conexão com o servidor. Tente de novo em instantes.",
      emojis: REACTION_PICKER_EMOJIS,
    },
    report: {
      title: "Denunciar post",
      action: "Denunciar",
      success: "Denúncia enviada. Você acompanha em Minhas denúncias.",
      error: "Não foi possível enviar a denúncia. Tente de novo.",
    },
    reposted: "Republicado no seu perfil.",
    repostedCommunity: "Republicado na comunidade.",
    alreadyReposted: "Você já republicou este post.",
    repostRemoved: "Republicação removida.",
    repostError: "Não foi possível republicar.",
    shareCopied: "Link copiado.",
    editPhoto: "Editar foto",
    comments: {
      placeholder: "Escreva um comentário",
      replyPlaceholder: (name: string) => `Responder ${name}…`,
      pinError: "Não foi possível fixar o comentário.",
      editError: "Não foi possível salvar a edição. Tente de novo.",
      acceptError: "Não foi possível atualizar a resposta aceita. Tente de novo.",
    },
    notes: {
      sent: "Nota enviada para moderação.",
      error: "Não foi possível enviar a nota.",
    },
  },

  time: {
    now: "agora",
    minutesAgo: (minutes: number) => `há ${minutes} min`,
    hoursAgo: (hours: number) => `há ${hours} h`,
    daysAgo: (days: number) => `há ${days} ${days === 1 ? "dia" : "dias"}`,
  },

  profile: {
    seoFallbackTitle: "Perfil",
    seoFallbackDescription: "Perfil profissional",
    seoTitle: (name: string) => `${name} · Énóis`,
    notFound: "Pessoa não encontrada",
    backHome: "Voltar para o início",
    loadError: "Não foi possível carregar este perfil.",
    retry: "Tentar de novo",
    editProfile: "Editar perfil",
    /** Own profile: the way to the professional side, which the social interface does not list. */
    professionalProfile: "Perfil profissional",
    professionalSetup: "Ativar perfil profissional",
    message: "Mensagem",
    city: {
      add: "Informar cidade",
      edit: (place: string) => `Editar cidade: ${place}`,
      title: "Sua cidade",
      description:
        "Usamos sua cidade para sugerir comunidades e encontros por perto. Ela é separada do campo de localização livre.",
      saved: "Cidade atualizada.",
    },
    resume: {
      removed: "Currículo removido.",
      saved: "Currículo atualizado.",
      error: "Não foi possível salvar o currículo. Tente novamente.",
    },
    /** Modo recrutador: ligado na conta, abre a central de recrutamento e o banco de talentos. */
    recruiterMode: {
      label: "Sou recrutador",
      hint: "Ligado, você ganha a central de recrutamento (vagas) e o seu banco de talentos.",
      on: "Modo recrutador ligado.",
      off: "Modo recrutador desligado.",
      error: "Não foi possível salvar o modo recrutador. Tente de novo.",
    },
    /** Etiqueta ao lado do nome: "vulgo Java". */
    aka: (value: string) => `vulgo ${value}`,
    connect: "Conectar",
    removeConnection: "Remover conexão",
    cancelRequest: "Cancelar solicitação",
    unblockUser: "Desbloquear",
    blockedBadge: "Você bloqueou esta pessoa. O conteúdo dela está escondido.",
    blockedTitle: "Usuários bloqueados",
    blockedSeoTitle: "Usuários bloqueados · Énóis",
    blockedDescription:
      "Estas pessoas estão escondidas para você: os posts, comentários e notificações delas não aparecem em lugar nenhum do app.",
    blockedEmpty: "Você não bloqueou ninguém.",
    blockedHint:
      "O bloqueio vale para sempre e os dois lados deixam de se ver. Desbloqueie aqui quando quiser.",
    blockedSince: (date: string | null) => (date ? `Bloqueado em ${dataCurta(date)}` : "Bloqueado"),
    mute: "Silenciar",
    unmute: "Remover silêncio",
    muteTitle: (name: string) => `Silenciar ${name}?`,
    unmuteTitle: (name: string) => `Remover silêncio de ${name}?`,
    muteDescription:
      "A pessoa some do seu feed, dos comentários e das notificações, mas continua vendo você normalmente — e não é avisada. A conexão continua. Escolha por quanto tempo:",
    muteDurationLabel: "Por quanto tempo",
    muteDurations: {
      "24h": "24 horas",
      "72h": "72 horas",
      "7d": "1 semana",
      forever: "Sempre (até remover)",
    },
    muteActiveDescription: (expiresAt: string | null) =>
      expiresAt
        ? `Você silenciou esta pessoa até ${dataCurta(expiresAt)}. O conteúdo dela volta a aparecer sozinho nessa data.`
        : "Você silenciou esta pessoa até remover. O conteúdo dela continua escondido até você desfazer.",
    muteError: "Não foi possível concluir. Tente novamente.",
    mutedBadge: "Você silenciou esta pessoa. O conteúdo dela está escondido para você.",
    mutedTitle: "Usuários silenciados",
    mutedSeoTitle: "Usuários silenciados · Énóis",
    mutedDescription:
      "Estas pessoas estão silenciadas: os posts, mensagens e notificações delas não aparecem para você, mas elas não sabem.",
    mutedEmpty: "Você não silenciou ninguém.",
    mutedHint:
      "O silêncio esconde o conteúdo da pessoa sem que ela saiba. Diferente do bloqueio, a pessoa ainda pode ver você. Com prazo, ele vence sozinho; remova o silêncio aqui quando quiser.",
    mutedSince: (date: string | null) => (date ? `Silenciado em ${dataCurta(date)}` : "Silenciado"),
    mutedUntil: (expiresAt: string | null) =>
      expiresAt ? `Volta em ${dataCurta(expiresAt)}` : "Até remover",
    openToWork: "Aberto a oportunidades",
    mentorAvailable: "Mentor disponível",
    connectionsMeta: (count: number) => `· ${count} ${count === 1 ? "conexão" : "conexões"}`,
    reputationMeta: (value: number) => `★ ${value} reputação`,
    /** A lista é de chegada: cada linha mostra há quanto tempo a pessoa entrou. */
    joinedToday: "chegou hoje",
    joinedDaysAgo: (days: number) => `há ${days} ${days === 1 ? "dia" : "dias"}`,
    recommendationQuote: (comment: string) => `"${comment}"`,
    imageUploadError: "Não foi possível enviar a imagem. Tente novamente.",
    avatarUnknown: "?",
    /** Botão que abre a aparência da vitrine (o visual que quem visita vê). */
    lookAction: "Aparência do perfil",
    /** Textos do menu "Editar perfil" (todos os ajustes do perfil atrás de um botão só). */
    editMenu: {
      infoHint: "Nome, bio, foto, capa, status, experiências e formação",
      appearance: "Cores e tema do app",
      appearanceHint: "Cores finas valem só neste aparelho",
      lookHint: "Tema, nome e o cartão em 3D (este aparelho)",
    },
    /** Efeito 3D do cartão de perfil (desligado por padrão; escolha do aparelho). */
    cardTilt: {
      title: "Efeito 3D no cartão de perfil",
      description:
        "O cartão se inclina e ganha um brilho conforme o mouse passa por cima. Desligado por padrão; ligue se quiser o cartão em 3D.",
    },
    bannerHtml: {
      action: "Mudar capa",
      frameTitle: "Capa em HTML do perfil",
      saved: "Capa atualizada.",
      error: "Não foi possível salvar a capa. Tente novamente.",
    },
    bioHtml: {
      frameTitle: "Bio em HTML do perfil",
      saved: "Bio atualizada.",
      error: "Não foi possível salvar a bio. Tente novamente.",
    },
    projects: {
      title: "Projetos",
      saved: "Projeto salvo.",
      error: "Não foi possível salvar o projeto.",
    },
    githubImport: {
      imported: (created: number, skipped: number, invalid: number) => {
        const parts = [`${created} ${created === 1 ? "projeto importado" : "projetos importados"}`];
        if (skipped > 0) parts.push(`${skipped} já estava${skipped === 1 ? "" : "m"}`);
        if (invalid > 0) parts.push(`${invalid} inválido${invalid === 1 ? "" : "s"}`);
        return parts.join(" · ");
      },
      error: "Não foi possível importar agora. Tente de novo.",
      readmeSaved: "Bio atualizada com o README.",
      readmeError: "Não foi possível ler o README agora.",
      orgs: {
        title: "Organizações",
        hint: "Transforme uma organização do GitHub em empresa da comunidade, com os repositórios escolhidos como projetos dela.",
        choose: "Escolha a organização",
        /** O botão do aviso de sucesso leva à empresa importada. */
        open: "Abrir empresa",
      },
      orgImported: (name: string, created: number) =>
        created === 0
          ? `Organização ${name} pronta, sem projetos novos.`
          : `${name}: ${created === 1 ? "1 projeto importado" : `${created} projetos importados`}.`,
      orgError: "Não foi possível importar a organização agora.",
    },
    sections: {
      about: "Sobre",
      skills: "Habilidades",
      goals: "Objetivos profissionais",
      recentPosts: "Publicações recentes",
      photos: "Fotos",
      availability: "Status atual",
      recommend: "Recomendar",
      recommendations: "Depoimentos",
      ranking: "Ranking",
      links: "Links",
    },
    dashboard: {
      progressTitle: "Presença no Énóis",
      reputationLabel: "reputação",
      postsLabel: "publicações",
      connectionsLabel: "conexões",
      followersLabel: "seguidores",
    },
    /** O título continua "Ranking"; a linha abaixo dele diz QUEM está ali (chegada, não disputa). */
    newMembersHint: "Quem está chegando agora — os mais recentes primeiro.",
    noPosts: "Ainda não há publicações.",
    noReplies: "Ainda não há respostas.",
    replyContext: (authorName: string) => `Em resposta a ${authorName}`,
    availabilityUnknown: "Não informada",
    recommendDescription: "Recomende este perfil para ajudar a comunidade.",
    recommendAction: "Recomendar",
    recommendTitle: (name: string) => `Recomendar ${name}`,
    recommendPlaceholder: "Descreva como conhece este profissional...",
    sendRecommendation: "Enviar recomendação",
    userFallback: "Usuário",
    cropAvatar: "Ajustar foto de perfil",
    cropCover: "Ajustar foto de capa",
    avatarFallback: "Avatar",
    edit: {
      usernameTaken: "Este username já está em uso",
      birthDateInvalid: "Informe uma data de nascimento válida — é preciso ter 16 anos ou mais.",
    },
  },

  portfolio: {
    seoTitle: (name: string) => `Portfólio de ${name} · Énóis`,
    seoFallbackTitle: "Portfólio",
    seoDescription: (name: string) =>
      `A vitrine profissional de ${name} no Énóis: projetos, textos, imagens e documentos publicados pela própria pessoa.`,
    notFound: "Esta vitrine não existe ou não está no ar.",
    publicLoadError: "Não foi possível abrir a vitrine agora.",
    blockMissing: "Esta peça não está mais no portfólio.",
    backToProfile: "Ir para o perfil",
    editorTitle: "Publicar no portfólio",
    savePageError: "Não foi possível salvar a página.",
    saveBlockError: "Não foi possível salvar a peça.",
    removeError: "Não foi possível remover a peça.",
    reorderError: "Não foi possível mudar a ordem das peças.",
    publishError: "Não foi possível publicar. Tente de novo.",
    pageSaved: "Página salva. O público continua vendo a versão publicada.",
    blockSaved: "Peça salva.",
    blockRemoved: "Peça removida.",
    published: "Portfólio publicado.",
    linkInvalid: "O link da peça precisa começar com https://.",
    blockContentRequired: "A peça precisa de texto ou de link.",
    blockTypeRequired: "Escolha o tipo da peça.",
    projectInvalid: "Escolha um dos seus projetos do perfil.",
    blockLimit: "O portfólio chegou ao limite de 30 peças.",
    titleTooLong: "O título da peça passa de 160 caracteres.",
    textTooLong: "O texto da peça passa de 4.000 caracteres.",
    invalidPage: "A página precisa de HTML válido.",
    cssTooLong: (limit: number) =>
      `O CSS da página passa de ${limit.toLocaleString("pt-BR")} caracteres e não pode ser salvo. Enxugue o CSS (ou tire os style repetidos de cada elemento) e salve de novo.`,
    loadError: "Não foi possível carregar sua vitrine.",
    showcasesLoadError: "Não foi possível carregar as outras vitrines.",
    loadMore: "Carregar mais vitrines",
    retry: "Tentar de novo",
    directoryTitle: "Vitrines",
    directoryDescription: "As páginas de apresentação que a comunidade publicou.",
    searchPlaceholder: "Buscar vitrines por título ou por quem publicou...",
    searchEmpty: "Nenhuma vitrine carregada bate com essa busca.",
    emptyDirectory: "Ainda não há vitrines publicadas.",
    editMine: "Editar minha vitrine",
    visitorCta: "Crie a sua vitrine",
  },
  blog: {
    readingTime: (minutes: number) => `${minutes} min de leitura estimada`,
    seoFallbackTitle: "Blog",
    seoTitle: (name: string) => `${name} · Blog · Énóis`,
    seoDescription: (name: string) =>
      `O cantinho de ${name} no Énóis: textos, imagens e páginas do jeito que a pessoa escreveu.`,
    title: "Blogs",
    description:
      "Cantinhos de quem escreve por aqui: portfólio, diário, receitas, o que a pessoa quiser — sem passar pelo feed.",
    myBlog: "Meu blog",
    create: "Criar meu blog",
    edit: "Editar blog",
    newPost: "Novo post",
    subscribe: "Inscrever-se",
    subscribed: "Inscrito",
    unsubscribe: "Sair da inscrição",
    subscribeHint: "As novidades deste blog aparecem no seu Para você — e só lá.",
    empty: "Nenhum post ainda.",
    emptyDirectory: "Ainda não há blogs por aqui. Crie o seu.",
    searchPlaceholder: "Buscar blogs por título ou descrição...",
    searchEmpty: "Nenhum blog encontrado para esta busca.",
    postsCount: (count: number) => `${count} ${count === 1 ? "post" : "posts"}`,
    notFound: "Blog não encontrado.",
    backToBlogs: "Ver todos os blogs",
    /** Post escrito no editor livre: na lista não há resumo em texto, então o card diz o que é. */
    pagePost: "Página em HTML/CSS",
    editor: {
      postTitle: "Título do post",
      modeText: "Texto",
      modeHtml: "HTML/CSS",
      write: "Editar",
      preview: "Pré-visualizar",
      textHint: "Use Markdown para formatar o texto.",
      htmlHint: "Cole o HTML que quiser — ele é sanitizado antes de publicar.",
      publish: "Publicar",
      savePost: "Salvar",
      published: "Post publicado. Quem segue seu blog foi avisado.",
      draftSaved: "Rascunho salvo na sua conta.",
      draftDiscarded: "Rascunho excluído.",
      draftDiscardError: "Não foi possível excluir agora.",
      draftSaveError:
        "Não foi possível salvar o rascunho neste navegador. Mantenha esta página aberta.",
      mediaTitle: "Fotos e vídeos",
      mediaHint: "As fotos e vídeos escolhidos aqui sobem na hora e aparecem na leitura do texto.",
      mediaAdd: "Anexar foto ou vídeo",
      mediaPhoto: "Foto",
      mediaVideo: "Vídeo",
      mediaUploading: "Anexo de {{name}} enviando…",
      mediaRemove: "Remover anexo {{index}}",
      mediaRetry: "Tentar de novo",
      mediaLimit: "Um post do blog aceita até 8 fotos e vídeos.",
      mediaError: "O anexo não subiu. Tente de novo.",
      mediaPending: "Espere os anexos em envio terminarem para salvar.",
      notifySubscribers: "Avisar os assinantes por e-mail",
      notifySubscribersHint:
        "Avisar os assinantes: quem assina o seu blog recebe um e-mail com este post (além da notificação no app).",
      notifySubscribersNo: "Avisar os assinantes: não, só publicar no app.",
      schedule: "Agendar",
      scheduleAction: "Agendar post",
      scheduling: "Agendando...",
      scheduleDate: "Publicar em",
      scheduleHint:
        "O post fica fora do blog até a hora marcada; aí ele entra e quem segue é avisado (ou não, conforme a opção acima).",
      scheduleBack: "Publicar agora",
      scheduled: "Post agendado. Ele entra no blog na hora marcada.",
      scheduleCancel: "Cancelar agendamento",
      scheduleCancelled: "Agendamento cancelado. O post não vai ao ar.",
      scheduleBroughtBack: "O agendado saiu da fila e o texto está no editor.",
      scheduleInvalid: "Escolha uma data pelo menos 1 minuto à frente.",
      updated: "Post atualizado.",
      editPost: "Editar post",
      postNotFound: "Post não encontrado.",
      postNotFoundDescription: "Ele pode ter sido excluído ou não pertence à sua conta.",
      deletePost: "Excluir post",
      deleteHint: "O post sai do seu blog e do feed de quem segue. Não dá para desfazer.",
      deleted: "Post excluído.",
      error: "Não foi possível salvar. Tente novamente.",
    },
  },

  /**
   * Énóis Games: o catálogo, a página do criador e o player.
   *
   * O texto diz o que é verdade: o Énóis NÃO hospeda o jogo — ele roda onde o criador publicou, e
   * aqui é o convite. Quando o site de origem proíbe quadro, a tela explica em vez de fingir falha.
   */
  marketplace: {
    purchaseConfirmed: "Compra confirmada",
    purchaseHeld:
      "As faíscas ficam retidas com segurança até você confirmar que recebeu o conteúdo. Se algo der errado, o reembolso devolve tudo.",
    keepShopping: "Continuar comprando",
    details: "Ver detalhes",
    previewHint:
      "Amostra com as cores do pacote. O item pode incluir outros ajustes além da paleta.",
    soldBy: "Vendido por",
    noDescription: "Quem vende não escreveu uma descrição para este item.",
    escrowHint: "As faíscas ficam retidas até você confirmar que recebeu (ou por 7 dias).",
    buy: "Comprar",
    buying: "Retendo faíscas…",
    buyError: "Não foi possível comprar agora. Confira seu saldo e tente de novo.",
    ownItem: "Não dá para comprar o seu próprio item.",
    insufficientFunds: "Faíscas insuficientes para esta compra.",
    useMine: "Usar meu tema",
    usingMine: "Aplicando…",
    useMineError: "Não foi possível aplicar o seu tema agora. Tente de novo.",
    mineHint: "Este tema é seu: aplicar não cobra faíscas nem abre compra.",
    publishContent: "Vender conteúdo",
    publishTheme: "Publicar tema",
    title: "Marketplace",
    description:
      "Temas e conteúdos feitos pela comunidade, em faíscas. O valor fica retido até você confirmar (ou em 7 dias) e o reembolso devolve tudo.",
    preview: {
      initials: "MR",
      name: "Marina Rocha",
      role: "Contribuinte",
      post: "Esse detalhe do cache mudou minha semana.",
      publish: "Publicar",
      cancel: "Cancelar",
    },
    themeApplied: "Tema aplicado!",
    themeApplyError: "Não foi possível aplicar o tema agora.",
    purchaseFallbackTitle: "Compra no marketplace",
    stateLabels: {
      HELD: "em escrow",
      RELEASED: "liberada",
      REFUNDED: "reembolsada",
    } as Record<string, string>,
    purchaseStateText: {
      HELD: "retidas no escrow",
      RELEASED: "concluída",
      REFUNDED: "reembolsada",
    } as Record<string, string>,
    categoriesLabel: "Categorias do marketplace",
    allCategories: "Todas",
    searchLabel: "Buscar no marketplace",
    searchPlaceholder: "Buscar por título ou descrição...",
    results: (count: number) =>
      `${count} ${count === 1 ? "anúncio encontrado" : "anúncios encontrados"}`,
    card: {
      previewThemeUnavailable: "Prévia do tema indisponível.",
      contentPreview: "Prévia do conteúdo",
      previewNote:
        "Este anúncio não tem prévia visual pública. O conteúdo é liberado depois da compra.",
    },
    detail: {
      preview: "Descrição",
      included: "O que você recebe",
      includedTheme: "Pacote de tema instalável na sua conta.",
      includedContent: (kind: string) =>
        `Conteúdo textual de ${kind.toLowerCase()} entregue após a compra.`,
      conditions: "Condições de aquisição",
      conditionEscrow:
        "O valor fica retido em escrow até você confirmar o recebimento ou por 7 dias.",
      conditionRefund:
        "Reembolso de 100% dentro do prazo se o conteúdo não corresponder ao anúncio.",
      licensing: "Licença e uso",
      licensingText: "Uso pessoal após a compra. A revenda do conteúdo não é permitida.",
    },
    loadError: "Não foi possível carregar o marketplace agora.",
    emptyTitle: "Nada à venda ainda.",
    emptyHint:
      "Toque em “Publicar tema” ou “Vender conteúdo” acima: a sua oferta aparece aqui por no mínimo 50 faíscas.",
    myPurchases: "Minhas compras",
    mySales: "Minhas vendas",
    saleOf: (price: string) => `Venda de ${price}`,
    applyTheme: "Aplicar tema",
    openContent: "Abrir conteúdo",
    confirmReceipt: "Confirmar",
    refundAction: "Reembolso",
  },
  projects: {
    seoTitle: "Projetos da comunidade · Énóis",
    seoDescription:
      "Projetos criados por quem está aqui: apps, sites, pesquisas, arte e experimentos.",
    title: "Projetos da comunidade",
    description:
      "Espaço separado dos jogos para mostrar o que você construiu: link do projeto, repositório, categoria e tags. Envio passa pela moderação.",
    searchPlaceholder: "Buscar projeto, criador ou tag",
    orderRecent: "Recentes",
    orderTitle: "A-Z",
    submit: "Enviar projeto",
    loadMore: "Carregar mais",
    empty: "Nenhum projeto encontrado.",
    emptyHint: "Você fez algo? Envie o link e ele aparece aqui depois da revisão.",
    error: "Não foi possível carregar os projetos agora.",
    openProject: "Abrir projeto",
    openRepo: "Ver repositório",
    notFound: "Projeto não encontrado.",
    creatorNotFound: "Criador não encontrado.",
    back: "Voltar",
    submittedBy: (name: string) => `por ${name}`,
    status: {
      SUBMITTED: "Em revisão",
      PUBLISHED: "Publicado",
      REJECTED: "Recusado",
      SUSPENDED: "Suspenso",
    },
    editor: {
      editTitle: "Editar projeto",
      saving: "Salvando…",
      cancel: "Cancelar",
      sent: "Projeto enviado para revisão.",
      updated: "Projeto atualizado.",
      error: "Não foi possível salvar o projeto.",
      uploadError: "Não foi possível enviar a capa agora.",
    },
    panel: {
      title: "Meus projetos",
      description: "Envie, edite, reenvie recusados e apague seus projetos.",
      resubmit: "Reenviar",
      remove: "Excluir",
      removed: "Projeto excluído.",
      removeError: "Não foi possível excluir o projeto.",
      reviewNote: (note: string) => `Recusado: ${note}`,
    },
  },
  games: {
    title: "Jogos",
    searchPlaceholder: "Buscar jogo, criador ou tag",
    /** Categorias de jogo: a comunidade e os jogos diários (que eram uma página à parte). */
    allGamesTitle: "Todos os jogos",
    allGamesHint: "O catálogo inteiro da comunidade, para ir direto no que você procura.",
    allGamesShow: "Ver o catálogo",
    allGamesHide: "Esconder o catálogo",
    dailyNeedsAccount: "Palavras e Labirinto são para quem tem conta",
    dailyNeedsAccountHint:
      "Entre para jogar palavras e labirinto — e concluir os dois rende faíscas.",
    dailyEnter: "Entrar para jogar",
    mostPlayed: "Mais jogados",
    alphabetical: "A-Z",
    /** Nome acessível das duas faixas de filtro do catálogo (o leitor de tela anuncia o grupo). */
    stageFilterLabel: "Filtrar por estágio",
    genreFilterLabel: "Filtrar por gênero",
    loadMore: "Carregar mais",
    empty: "Nenhum jogo encontrado com esses filtros.",
    loading: "Carregando…",
    /** Página do criador. */
    developer: {
      notFound: "Criador não encontrado.",
      games: (count: number) => `${count} ${count === 1 ? "jogo" : "jogos"}`,
      followers: (count: number) => `${count} ${count === 1 ? "seguidor" : "seguidores"}`,
      follow: "Acompanhar",
      following: "Acompanhando",
      devChip: "Dev de jogos",
      editPage: "Editar minha página",
      noGames: "Nenhum jogo publicado ainda.",
    },
    /** Painel de quem publica. */
    panel: {
      title: "Painel do criador",
      description:
        "Aqui você edita a sua página de criador e acompanha a moderação dos seus jogos. Enviar um jogo novo é pelo botão da aba Jogos.",
      profileTitle: "Minha página de criador",
      displayName: "Nome de estúdio ou criador (opcional)",
      headline: "Uma linha sobre o que você faz",
      bio: "Sobre você ou o estúdio",
      links: "Links separados por vírgula (site, GitHub, itch.io)",
      gamesTitle: "Meus jogos",
      noGames: "Você ainda não enviou nenhum jogo.",
      view: "Ver página",
      saved: "Página salva.",
      error: "Não foi possível salvar agora.",
      /** Upload de imagem do jogo/criador (a mensagem real do backend manda quando existe). */
      uploadError: "Não foi possível enviar a imagem agora.",
      uploadAvatar: "Trocar foto",
      uploadCover: "Trocar capa",
      removeAvatar: "Remover foto",
      removeCover: "Remover capa",
      avatarHint: "Sua foto na página de criador (o Énóis usa a do perfil se não houver).",
      coverHint: "Capa do topo da sua página de criador.",
      edit: "Editar",
      analytics: "Números",
      newUpdate: "Publicar novidade",
      updatePublished: "Novidade publicada.",
      updateError: "Não foi possível publicar a novidade agora.",
      status: {
        SUBMITTED: "Na fila de revisão",
        PUBLISHED: "Publicado",
        REJECTED: "Recusado",
        SUSPENDED: "Fora do ar",
      },
    },
    /** Edição do jogo pelo dono (ficha, endereço, identidade visual e exclusão). */
    editor: {
      deleted: "Jogo excluído da loja.",
    },
    /** Página do jogo e player. */
    game: {
      notFound: "Jogo não encontrado.",
      play: "Jogar",
      playAgain: "Jogar de novo",
      fullscreen: "Tela cheia",
      mobileHint: "No celular, use Tela cheia (ou gire o aparelho) para jogar com mais espaço.",
      openAtOrigin: "Abrir no site do criador",
      loading: "Carregando o jogo…",
      /** O quadro não avisa quando o site recusa incorporação: a pessoa decide tentar de novo. */
      blocked:
        "O jogo não abriu aqui. O site do criador pode não permitir ser exibido dentro de outra página — abra na origem para jogar.",
      retry: "Tentar de novo",
      player: {
        loadingProgress: (progress: number) => `Carregando o jogo… ${progress}%`,
        progressLabel: "Progresso do carregamento do jogo",
        slow: "Está demorando mais que o normal. Jogos WebGL grandes podem levar alguns minutos, principalmente no celular — o jogo continua carregando.",
        ready: "Jogo pronto.",
        unverified:
          "Se o jogo não aparecer, o site do criador pode não permitir ser exibido dentro do Énóis — use “Abrir no site do criador”.",
        error: "O jogo avisou que não conseguiu iniciar.",
        errorDetail: (message: string) => `O jogo avisou que não conseguiu iniciar: ${message}`,
        fullscreenUnavailable:
          "Tela cheia não está disponível neste navegador. Gire o aparelho ou abra no site do criador.",
        unsupportedUrl: "Este endereço não pode ser aberto dentro do Énóis.",
      },
      favorite: "Guardar na biblioteca",
      unfavorite: "Tirar da biblioteca",
      favoriteError: "Não foi possível atualizar a biblioteca agora.",
      accountChanged:
        "Você trocou de conta. Use “Tentar de novo” para o jogo reconhecer a conta atual.",
      favorites: (count: number) => `${count} na biblioteca`,
      share: "Compartilhar",
      shareCopied: "Link do jogo copiado!",
      stats: (plays: number, players: number) =>
        plays === 1
          ? "1 sessão"
          : `${plays} sessões · ${players} ${players === 1 ? "pessoa jogou" : "pessoas jogaram"}`,
      plays: (count: number) =>
        `${count} ${count === 1 ? "partida iniciada" : "partidas iniciadas"}`,
      players: (count: number) => `${count} ${count === 1 ? "jogador" : "jogadores"}`,
      statsHint:
        "Partida iniciada conta cada vez que alguém aperta Jogar — não prova que o jogo terminou de carregar. Jogador conta cada conta uma vez; quem joga sem entrar conta a cada partida.",
      spend: {
        title: "O jogo quer gastar faíscas",
        amount: (value: string) => value,
        notice:
          "O gasto só acontece com a sua confirmação. O jogo nunca acessa a sua conta nem a sua sessão — ele apenas pediu.",
        refuse: "Recusar",
        confirm: "Confirmar gasto",
        confirming: "Confirmando…",
        done: "Gasto confirmado — as faíscas saíram da sua carteira.",
        error: "Não foi possível confirmar o gasto agora.",
        insufficient: "Você não tem faíscas suficientes para este gasto.",
      },
      achievement: {
        title: "Compartilhar conquista",
        notice: (title: string) =>
          `Publica no seu feed com a tag do jogo ${title}. A imagem e o texto vêm do jogo — confira antes de publicar.`,
        imageAlt: "Imagem enviada pelo jogo",
        cancel: "Cancelar",
        publish: "Publicar no feed",
        publishing: "Publicando…",
        done: "Conquista publicada no seu feed!",
        error: "Não foi possível publicar a conquista agora.",
        uploadsDisabled:
          "O envio de mídia está temporariamente desativado enquanto o armazenamento é migrado.",
      },
      about: "Sobre o jogo",
      details: "Ficha",
      genres: "Gêneros",
      languages: "Idiomas",
      controls: "Controles",
      requirements: "Requisitos",
      warnings: "Avisos de conteúdo",
      version: (value: string) => `Versão ${value}`,
      /** A compra ainda não existe: dizer "em breve" é melhor que esconder o preço. */
      priceSoon: (coins: number) => `${coins} faíscas · compra em breve`,
      free: "Grátis",
      updates: "Novidades do criador",
      noUpdates: "O criador ainda não publicou novidades.",
      by: "por",
      suspended: "Este jogo está fora do ar por decisão da moderação.",
      notPublished: "Este jogo ainda não está publicado — só você vê esta página.",
      external: "Jogo externo",
      reviewsTitle: "Avaliações",
      reviewsEmpty: "Ainda não há avaliações. Seja a primeira pessoa a avaliar.",
      reviewsAverage: (average: number, count: number) =>
        `${average.toFixed(1)} de 5 · ${count} avaliação${count === 1 ? "" : "ões"}`,
      reviewYour: "Sua avaliação",
      reviewRating: "Sua nota",
      reviewBody: "Conte o que achou do jogo (opcional)",
      reviewSubmit: "Publicar avaliação",
      reviewUpdate: "Atualizar avaliação",
      reviewRemove: "Remover minha avaliação",
      reviewSaved: "Avaliação salva.",
      reviewRemoved: "Avaliação removida.",
      reviewError: "Não foi possível salvar a avaliação.",
      reviewOwner: "Você não pode avaliar o próprio jogo.",
      reviewLogin: "Entre para avaliar este jogo.",
      commentsTitle: "Comentários",
      commentsEmpty: "Nenhum comentário ainda. Comece a conversa.",
      commentPlaceholder: "O que você quer dizer sobre o jogo?",
      commentSubmit: "Comentar",
      commentSaved: "Comentário publicado.",
      commentRemoved: "Comentário removido.",
      commentError: "Não foi possível publicar o comentário.",
      commentLogin: "Entre para comentar.",
      commentDelete: "Apagar",
      link: {
        done: "Progresso vinculado à sua conta.",
        error: "Não foi possível vincular o progresso agora. O jogo continua sem o vínculo.",
      },
      linkedGames: {
        unlinking: "Desvinculando…",
        unlink: (title: string) => `Desvincular ${title}`,
        unlinked: "Jogo desvinculado. O progresso guardado aqui foi apagado.",
        unlinkError: "Não foi possível desvincular agora. Tente de novo.",
      },
    },
  },

  communities: {
    seoTitle: "Comunidades · Énóis",
    title: "Comunidades",
    description: "Encontre comunidades de gente, fóruns temáticos e círculos de mentoria.",
    topicsLabel: "Categorias",
    searchPlaceholder: "Pesquisar comunidades",
    empty: "Nenhuma comunidade encontrada.",
    loadError: "Não foi possível carregar as comunidades.",
    retry: "Tentar de novo",
    createCommunity: "Criar comunidade",
    created: "Comunidade criada.",
    joined: "Você entrou na comunidade.",
    left: "Você saiu da comunidade.",
    actionError: "Não foi possível concluir. Tente novamente.",
    mineTitle: "Minhas comunidades",
    favoritesTitle: "Favoritas",
    emptyFiltered: "Nenhuma comunidade neste local.",
    topics: {
      all: "Todas",
      TECNOLOGIA: "Tecnologia",
      ENGENHARIA: "Engenharia",
      DESIGN: "Design",
      PRODUTO: "Produto",
      LIDERANCA: "Liderança",
      CARREIRA: "Carreira",
      FREELANCE: "Freelance",
      OUTROS: "Outros",
      GAMES: "Jogos",
      ART: "Arte",
      MUSIC: "Música",
      EDUCACAO: "Educação",
      CIENCIA: "Ciência",
      EMPREENDER: "Empreendedorismo",
      FINANCAS: "Finanças",
      MARKETING: "Marketing",
      RH: "Recursos humanos",
      DADOS: "Dados e IA",
      FUN: "Engraçado",
      QUALIDADE_VIDA: "Qualidade de vida",
      SAUDE: "Saúde",
      VIAGEM: "Viagem",
      COMIDA: "Comida e bebida",
      ESPORTES: "Esportes",
      CINEMA: "Cinema e séries",
      LIVROS: "Livros",
      FOTOGRAFIA: "Fotografia",
      CASA: "Casa e decoração",
      PETS: "Pets",
      PARENTALIDADE: "Parentalidade",
      RELACIONAMENTOS: "Relacionamentos",
      MODA: "Moda e estilo",
      POLITICA: "Política",
      RELIGIAO: "Religião",
      DESABAFO: "Desabafo",
      MEIO_AMBIENTE: "Meio ambiente",
      ANIMAIS: "Animais",
      CULINARIA: "Culinária",
      JARDINAGEM: "Jardinagem",
      ARTESANATO: "Artesanato",
      HISTORIA: "História",
      FILOSOFIA: "Filosofia",
      IDIOMAS: "Idiomas",
      CIBERSEGURANCA: "Cibersegurança",
    },
    memberCount: (count: number) => `${count} membro${count === 1 ? "" : "s"}`,
    participating: "Participando",
    enter: "Entrar",
    leave: {
      title: "Sair da comunidade?",
      description: (name: string) =>
        `Você deixa de participar de "${name}". Os posts dela deixam de aparecer para você até entrar de novo.`,
      confirm: "Sair",
    },
    ownerLeaveBlocked:
      "Você administra esta comunidade. Transfira a administração para outro membro antes de sair.",
    transfer: {
      action: "Transferir administração",
      title: "Transferir administração",
      description:
        "Escolha quem passa a administrar a comunidade. Você continua participando como membro.",
      empty: "Não há outros membros para receber a administração.",
    },
    delete: {
      action: "Excluir comunidade",
      title: "Excluir comunidade?",
      description:
        "A comunidade deixa de existir para todo mundo e os membros são desvinculados. Isso não pode ser desfeito.",
      confirm: "Excluir",
    },
    admin: {
      title: "Administração da plataforma",
      description:
        "Decisões da administração da plataforma sobre esta comunidade. Só admin vê esta área, e o backend recusa qualquer outro papel.",
      open: "Gerenciar membros",
      delete: "Excluir comunidade",
      deleteTitle: "Excluir comunidade?",
      deleteBody: (name: string) =>
        `Esta é uma ação administrativa da plataforma e não pode ser desfeita: excluir “${name}”?`,
      deleted: (name: string) => `Comunidade “${name}” excluída.`,
      deleteError: "Não foi possível excluir a comunidade.",
      removed: "Membro removido da comunidade.",
      removeError: "Não foi possível remover o membro.",
      transfer: {
        action: "Passar administração",
        hint: "O dono atual está sem login há mais de 7 dias. Escolha um membro que entrou recentemente para administrar a comunidade.",
        title: "Passar administração da comunidade",
        description: (name: string) =>
          `Escolha o membro ativo que passa a administrar “${name}”. O dono atual continua na comunidade como membro.`,
        reasonLabel: "Motivo (mínimo 10 caracteres)",
        reasonPlaceholder: "Explique por que a administração está sendo passada",
        reasonTooShort: "O motivo precisa de pelo menos 10 caracteres.",
        confirm: "Passar administração",
        empty: "Nenhum outro membro ativo para receber a administração.",
        inactive: "Sem login recente",
        lastLogin: "Último login",
        neverLoggedIn: "Nunca entrou",
        done: (name: string) => `Comunidade “${name}” passou para a nova administração.`,
        error: "Não foi possível passar a administração da comunidade.",
      },
      roles: { ADMIN: "Administrador", MEMBER: "Membro" },
      loadError: "Não foi possível carregar os membros.",
    },
    loadMore: "Carregar mais",
    create: {
      title: "Criar comunidade",
      name: "Nome",
      description: "Descrição",
      topic: "Tópico",
    },
    detail: {
      seoFallback: "Comunidade",
      createdBy: "Criada por ",
      edit: "Editar",
      editTitle: "Editar comunidade",
      composerPlaceholder: "Compartilhe algo com a comunidade...",
      feed: "Feed",
      emptyMember: "Nenhum post ainda. Seja o primeiro!",
      emptyGuest: "Entre na comunidade para ver o feed.",
      loadingMoreFeed: "Carregando mais posts...",
      membersTitle: (count: number) => `Membros (${count})`,
      admin: "ADMIN",
      cover: "Capa",
      avatar: "Avatar",
      change: "Alterar",
      remove: "Remover",
      addCover: "Adicionar capa",
      addAvatar: "Adicionar avatar",
      cropCover: "Ajustar capa",
      cropAvatar: "Ajustar avatar",
      bannerHtml: {
        title: "Capa da comunidade",
        photoTab: "Foto",
        htmlTab: "HTML/CSS",
        label: "Capa em HTML/CSS",
        description: "Mesma coisa da capa do perfil: HTML+CSS com animação, sem script.",
        placeholder: '<style>\n  @keyframes brilho { ... }\n</style>\n<div class="capa">...</div>',
        empty: "A pré-visualização aparece aqui quando houver código.",
        frameTitle: "Pré-visualização da capa da comunidade",
      },
    },
  },

  studyPairs: {
    seoTitle: "Par de estudo · Énóis",
    seoDescription:
      "Encontre alguém com o mesmo objetivo e façam um check-in curto por semana sobre os estudos.",
    /** "Semana de 26 de out." */
    weekLabel: (monday: string) => `Semana de ${monday}`,
    matched: "Encontramos um par para você.",
    cancelError: "Não foi possível cancelar o pedido. Tente de novo.",
    endError: "Não foi possível encerrar o par. Tente de novo.",
    reenable: "Ligar par de estudo",
    reenableError: "Não foi possível ligar o par de estudo. Tente de novo.",
    search: {
      title: "Procurar por assunto",
      placeholder: "Ex.: Rust, inglês, entrevista",
      hint: "Digite pelo menos 2 letras para ver quem procura par com o mesmo assunto.",
      empty: "Ninguém procurando par com esse termo agora.",
      error: "Não foi possível buscar agora. Tente de novo em instantes.",
      results: (count: number) =>
        count === 1 ? "1 objetivo aberto encontrado" : `${count} objetivos abertos encontrados`,
      action: "Pedir par com esse objetivo",
      noTopic: "Sem tema",
    },
    proposals: {
      title: "Propostas de par",
      hint: "Encontramos alguém com o mesmo objetivo. Vejam se combinam: só viram par quando os dois aceitarem.",
      deadline: (label: string) => `Até ${label} para responder`,
      partnerAccepted: "já aceitou e escreveu o quebra-gelo dela",
      partnerWaiting: "ainda não aceitou",
      accept: "Aceitar",
      accepting: "Aceitando…",
      decline: "Recusar",
      declined: "Proposta recusada. Você volta para a fila no mesmo lugar.",
      acceptError: "Não foi possível aceitar agora. Tente de novo.",
      declineError: "Não foi possível recusar agora. Tente de novo.",
      active: "Os dois aceitaram: o par está de pé.",
      icebreakerTitle: "Antes de fechar, conte por que esse objetivo agora",
      icebreakerHint: "A outra pessoa só vê as suas respostas depois que aceitar também.",
      required: "Obrigatória",
      optional: "Opcional",
      requiredError: "Responda a pergunta obrigatória para aceitar.",
      partnerIcebreaker: "O quebra-gelo de",
      myAccepted: "Você aceitou. Falta o aceite da outra pessoa para o par começar.",
      noAnswer: "Sem resposta.",
      fields: {
        ice_why_now: {
          question: "Por que esse objetivo agora?",
          placeholder: "Ex.: quero trocar de área até o fim do ano.",
        },
        ice_weekly_time: {
          question: "Quanto tempo por semana você pretende dedicar?",
          options: ["Até 1 hora", "2 a 3 horas", "4 a 5 horas", "Mais de 5 horas"],
        },
        ice_follow_up: {
          question: "Como prefere que a gente se acompanhe?",
          options: ["Só pelo check-in daqui", "Também por mensagem", "Chamada de vez em quando"],
        },
        ice_more: {
          question: "Algo mais?",
          placeholder: "Um recado livre, se quiser.",
        },
      },
    },
    message: "Mandar mensagem",
  },

  events: {
    seoTitle: "Eventos · Énóis",
    title: "Eventos da comunidade",
    description: "Webinars, meetups, workshops e encontros — online e presenciais.",
    createEvent: "Criar evento",
    formats: {
      ONLINE: "Online",
      IN_PERSON: "Presencial",
      HYBRID: "Híbrido",
    },
    /** "23 out · 08:00"; o ano só aparece quando não é o atual ("31 dez 2029 · 23:59"). */
    dateTime: (date: string, time: string) => `${dataDeEvento(date)} · ${time}`,
    loading: "Carregando eventos...",
    empty: "Nenhum evento por aqui ainda.",
    emptyRituals: "Nenhum ritual por aqui ainda.",
    createError: "Não foi possível criar o evento. Confira os dados e tente de novo.",
    edit: "Editar evento",
    editTitle: "Editar evento",
    saveEdit: "Salvar alterações",
    editSuccess: "Evento atualizado.",
    editError: "Não foi possível salvar o evento. Confira os dados e tente de novo.",
    editNotOwner: "Só quem criou o evento pode editar ou excluir.",
    remove: "Excluir",
    deleteTitle: "Excluir este evento?",
    deleteDescription:
      "O evento some da lista e quem confirmou presença perde a confirmação. Não dá para desfazer.",
    deleteSuccess: "Evento excluído.",
    deleteError: "Não foi possível excluir o evento.",
    recurrence: {
      timeRequired: "Eventos que se repetem precisam de horário.",
      notOwner: "Só quem criou o evento muda a repetição.",
      updateError: "Não foi possível mudar a repetição. Tente de novo.",
    },
    conflictTitle: "Outro compromisso nesse horário",
    conflictDescription: (when: string, what: string) =>
      `No mesmo horário (${when}) já está na sua agenda: ${what}. Dá para confirmar mesmo assim — é só um aviso.`,
    conflictsMany: (count: number, first: string) => `${first} e mais ${count - 1}`,
    conflictConfirm: "Vou mesmo assim",
    conflictCancel: "Deixa para depois",
    attendSuccess: "Presença confirmada.",
    attendError: "Não foi possível confirmar a presença.",
    cancelAttendanceSuccess: "Presença cancelada.",
    cancelAttendanceError: "Não foi possível cancelar a presença.",
    form: {
      title: "Título",
      date: "Data",
      time: "Horário",
      host: "Realizador",
      hostPlaceholder: "Comunidade X",
      format: "Formato",
      cover: "Capa",
      coverAction: "Enviar capa",
      coverUploading: "Enviando...",
      removeCover: "Remover capa",
      streamUrl: "Link da transmissão ao vivo",
      streamUrlPlaceholder: "https://...",
      location: "Localização",
      locationPlaceholder: "Rua, número, cidade",
      tamoJunto: "Tamo junto",
      tamoJuntoHint:
        "Cria a sala de chamada do evento: quem quiser aparece por ela, sem precisar ser convidado.",
    },
  },

  jobs: {
    visit: "Visitar vaga",
    /** Régua contínua de cargos e salários (#1402): questionário aberto + relatório do mês. */
    salarySurvey: {
      tab: "Cargos e salários",
      title: "Régua de cargos e salários",
      description:
        "Quem trabalha informa o cargo, a senioridade, o salário mensal e a data de referência desse salário. A régua fica aberta sempre, e o relatório do mês mostra como os valores se distribuem por cargo e senioridade.",
      formTitle: "Sua resposta",
      formHint:
        "Uma resposta por pessoa: responder de novo atualiza a anterior. Só aparece no relatório por faixas.",
      role: "Cargo",
      rolePlaceholder: "Ex.: Pessoa desenvolvedora backend",
      level: "Senioridade",
      salary: "Salário mensal (faíscas)",
      salaryHint:
        "O valor bruto do mês, em faíscas. O relatório mostra o mínimo, a mediana e o máximo.",
      referenceAt: "Data de referência do salário",
      referenceHint: "O dia em que esse salário valia — hoje, se é o salário atual.",
      submit: "Enviar resposta",
      update: "Atualizar resposta",
      saved: "Resposta registrada.",
      saveError: "Não foi possível registrar a resposta agora.",
      answered: (role: string, level: string) => `Você respondeu: ${role} · ${level}.`,
      total: (n: number) =>
        n === 1 ? "1 pessoa já respondeu a régua." : `${n} pessoas já responderam a régua.`,
      needsProfile:
        "Responder a régua exige o perfil profissional ativo — é quem se apresenta como profissional que informa salário.",
      loginToAnswer: "Entre na sua conta para responder a régua.",
      reportTitle: "Relatório do mês",
      reportPeriod: (month: number, year: number) => `${String(month).padStart(2, "0")}/${year}`,
      reportEmpty: "Ainda não há respostas suficientes neste mês.",
      reportHidden:
        "Recortes com menos de três respostas não aparecem, para nenhum salário ficar identificável.",
      reportResponses: (n: number) => (n === 1 ? "1 resposta" : `${n} respostas`),
      reportAllLevels: "Todas as senioridades",
      reportMin: "Mínimo",
      reportMedian: "Mediana",
      reportMax: "Máximo",
      reportRole: "Cargo",
      reportLevel: "Senioridade",
    },
    loadingMore: "Carregando mais vagas…",
    applyByEmail: {
      resumeHint: "Currículo baixado: anexe no e-mail que acabou de abrir.",
      noProfile: "Entre na sua conta para usar o envio por e-mail.",
    },
    externalBadge: (platform: string) => `Vaga externa · ${platform}`,
    externalNotice: (platform: string) =>
      `Esta oportunidade foi publicada originalmente no ${platform}. A candidatura é feita na plataforma de origem.`,
    /** Cadastro manual de vaga externa (achada em outro site) por quem está na comunidade. */
    external: {
      registerButton: "Cadastrar vaga externa",
      registerError: "Não foi possível cadastrar a vaga externa.",
      myTitle: "Minhas vagas externas",
      myEmpty: "Você ainda não cadastrou vagas externas.",
      delete: "Excluir",
      deleteConfirm:
        "Excluir esta vaga externa? Ela deixa de aparecer para todo mundo — a vaga original continua no site de origem.",
      communityFilter: "Criadas no Énóis",
      applyByEmail: "Enviar candidatura",
    },
    freelancePage: {
      title: "Freelances",
      description:
        "Trabalhos pontuais com escopo fechado, prazo e faixa de valor — pagos em dinheiro ou em faíscas. Qualquer pessoa com conta verificada pode publicar.",
      create: "Publicar freela",
      /** Aviso no topo: contratar (publicar e conversar) exige conta verificada. */
      hiringNoticeTitle: "Quer contratar? Crie sua conta.",
      hiringNotice:
        "Publicar um freela e falar com quem se candidata exige uma conta verificada no Énóis — é o que mantém o combinado rastreável e protege os dois lados. Criar conta é gratuito.",
      hiringNoticeCta: "Criar conta",
      apply: "Candidatar-se",
      applyError: "Não foi possível enviar a mensagem.",
      empty: "Nenhum freela aberto agora.",
      emptyHint: "Publique o primeiro: escopo fechado, prazo e faixa de valor.",
      searchPlaceholder: "Buscar freelances por título ou escopo",
      searchEmpty: "Nenhum freela encontrado",
      searchEmptyHint: "Tente outra palavra ou limpe a busca para ver todos.",
      clearSearch: "Limpar busca",
      deadline: "Prazo",
      close: "Encerrar",
      closeTitle: "Encerrar este freela?",
      closeDescription:
        "Ele sai da lista de abertos. O título e o escopo deixam de aparecer para quem está procurando.",
      closed: "Freela encerrado.",
      createTitle: "Publicar freela",
      titleField: "Título do trabalho",
      scopeField: "Escopo fechado (o que será entregue)",
      budgetMin: "Valor mínimo (faíscas)",
      budgetMax: "Valor máximo (faíscas)",
      budgetMinCash: "Valor mínimo (R$)",
      budgetMaxCash: "Valor máximo (R$)",
      payment: "Pagamento",
      paymentCash: "Dinheiro (R$)",
      paymentFaiscas: "Faíscas",
      paymentCashHint:
        "O Énóis não cobra taxa em dinheiro: o valor é combinado direto com quem publicou.",
      paymentFaiscasHint:
        "Em faíscas, a plataforma retém 10% quando o pagamento é liberado — dinheiro não tem taxa.",
      deadlineField: "Prazo",
      submit: "Publicar",
      error: "Não foi possível salvar o freela.",
      saved: "Freela publicado.",
      edit: "Editar freela",
      editTitle: "Editar freela",
      saveEdit: "Salvar alterações",
      editSuccess: "Freela atualizado.",
      editError: "Não foi possível salvar o freela. Confira os dados e tente de novo.",
      editClosed: "Freela encerrado não pode ser editado.",
      remove: "Excluir",
      deleteTitle: "Excluir este freela?",
      deleteDescription:
        "Ele some da lista e das suas publicações. Propostas já abertas perdem a referência. Não dá para desfazer.",
      deleteSuccess: "Freela excluído.",
      deleteError: "Não foi possível excluir o freela.",
      notOwner: "Só quem publicou pode editar ou excluir o freela.",
    },
    seoTitle: "Vagas · Énóis",
    title: "Oportunidades",
    description: "Vagas filtradas por nível, localização, tipo e habilidades.",
    clearFilters: "Limpar filtros",
    filters: {
      level: "Nível:",
      location: "Local:",
      type: "Tipo:",
      locations: ["Remoto", "Híbrido", "Presencial"],
      /** O backend guarda o código (JUNIOR, INTERN...); a tela mostra o nome em português. */
      levels: { JUNIOR: "Júnior", MID: "Pleno", SENIOR: "Sênior", LEAD: "Liderança" },
      types: {
        CLT: "CLT",
        PJ: "PJ",
        FREELANCE: "Freelance",
        INTERN: "Estágio",
        FULL_TIME: "Tempo integral",
        PART_TIME: "Meio período",
        CONTRACT: "Contrato",
        INTERNSHIP: "Estágio",
      },
    },
    /** Quantas habilidades o card da lista mostra antes do "+N". */
    moreSkills: (count: number) => `+${count}`,
    searchPlaceholder: "Buscar vagas (ex.: java -estágio)",
    /** Ajuda da busca booleana: mostra a sintaxe sem esconder o essencial. */
    searchHint:
      'Combine termos com AND/OU/NOT: "frase exata" nas aspas, -termo exclui, +termo exige e ( ) agrupa. Sem operador, os termos valem como E.',
    searchHelp: "Como buscar",
    skillsPlaceholder: "Habilidades (ex.: Java, Spring)",
    today: "Hoje",
    daysAgo: (days: number) => `Há ${days} ${days === 1 ? "dia" : "dias"}`,
    match: (score: number) => `${score}% match`,
    details: "Ver detalhes",
    apply: "Candidatar-se",
    applied: "Inscrito",
    appliedHint:
      "Sua candidatura foi enviada. A empresa entra em contato pelo seu e-mail cadastrado.",
    back: "Voltar para vagas",
    notFound: "Vaga não encontrada.",
    about: "Sobre a vaga",
    /** Vaga externa cuja fonte não publica descrição: a tela diz isso em vez de inventar texto. */
    noDescription:
      "A fonte não publica a descrição desta vaga. Abra a vaga na origem para ver os detalhes.",
    /** Vaga da casa publicada sem descrição. */
    noDescriptionInternal: "Quem publicou esta vaga não escreveu uma descrição.",
    skills: "Habilidades",
    noSkills: "Sem habilidades informadas.",
    save: "Salvar",
    saved: "Salva",
    ownerBadge: "Você publicou esta vaga",
    applicationsCount: (count: number) =>
      `${count} candidatura${count === 1 ? "" : "s"} recebida${count === 1 ? "" : "s"}`,
    deleteJob: "Excluir vaga",
    abandonWarning: (count: number) =>
      `Vaga excluída com ${count} candidato(s) sem resposta. Isso reduz a sua credibilidade.`,
    deleteConfirm:
      "Excluir esta vaga? As candidaturas recebidas também são removidas. Se houver candidatos sem resposta, excluir reduz a sua credibilidade.",
    myJobs: "Minhas vagas",
    myApplications: "Minhas candidaturas",
    myJobsEmpty: "Você ainda não publicou vagas.",
    myApplicationsEmpty: "Você ainda não se candidatou a nenhuma vaga.",
    interviewScheduledFor: (when: string) => `Entrevista marcada: ${when}`,
    empty: "Nenhuma vaga encontrada com os filtros selecionados.",
    createJob: "Criar vaga",
    createJobTitle: "Publicar vaga",
    createJobDescription:
      "Descreva a oportunidade com clareza. Vagas falsas zeram a reputação acumulada do autor.",
    gate: {
      title: "Publicação liberada por reputação",
      requirement: (min: number) =>
        `É preciso ter mais de ${min} de reputação para publicar vagas.`,
      missing: (missing: number) => `Faltam ${missing} de reputação para desbloquear.`,
      current: (value: number) => `Sua reputação atual: ${value}.`,
      community:
        "A vaga também precisa estar de acordo com as regras da comunidade: nada de vaga falsa, golpe ou empresa que não confere. Denúncia confirmada derruba sua reputação.",
    },
    /** Só publica quem se declarar de acordo — a declaração fica registrada com data. */
    communityAgreement:
      "Declaro que esta vaga é real e que ela está de acordo com as regras da comunidade. Denúncia confirmada de vaga falsa reduz de forma progressiva a minha reputação.",
    fields: {
      title: "Título da vaga",
      titlePlaceholder: "Ex.: Pessoa Desenvolvedora Back-end",
      company: "Empresa",
      companyPlaceholder: "Nome da empresa",
      companyPage: "Publicar pela página da empresa",
      companyPageNone: "Nenhuma, só o nome",
      companyPageHint: "A vaga aparece na página da empresa e avisa quem segue.",
      location: "Local",
      type: "Tipo",
      level: "Nível",
      salaryMin: "Valor (obrigatório)",
      salaryMinPlaceholder: "Ex.: 1500 ou 8.000",
      salaryMax: "Até (opcional)",
      salaryMaxPlaceholder: "Ex.: 12.000",
      salaryPeriod: "Período",
      salaryPeriodHour: "por hora",
      salaryPeriodDay: "por dia",
      salaryPeriodMonth: "por mês",
      salaryPeriodYear: "por ano",
      salary: "Faixa salarial",
      currency: "Moeda",
      salaryHint: (symbol: string) =>
        `Informe só os números: a vaga aparece como "${symbol} 8.000 – ${symbol} 12.000".`,
      skills: "Habilidades (separadas por vírgula)",
      skillsPlaceholder: "Java, Spring, AWS",
      description: "Descrição (obrigatória)",
      descriptionPlaceholder: "Responsabilidades, requisitos e diferenciais...",
    },
    /** Formulário de candidatura montado por quem publica a vaga. */
    applicationForm: {
      section: "Formulário de candidatura",
      description:
        "Escolha o que perguntar a quem se candidatar. Os campos obrigatórios impedem o envio até serem respondidos.",
      add: "Adicionar campo",
      labelPlaceholder: "Ex.: Anos de experiência com Java",
      required: "Obrigatório",
      remove: "Remover campo",
      empty: "Sem campos: a candidatura vai com o perfil e uma mensagem livre.",
      types: {
        TEXT: "Resposta curta",
        TEXTAREA: "Resposta longa",
        NUMBER: "Número",
        LINK: "Link",
      },
    },
    author: {
      label: "Publicado por",
      reputation: (value: number) => `${value} reputação`,
      verified: "Conta verificada",
      notVerified: "Conta não verificada",
    },
    /** Candidaturas recebidas (lado do empregador). */
    applications: {
      link: "Ver candidaturas",
      title: "Candidaturas recebidas",
      titleFor: (job: string) => `Candidaturas · ${job}`,
      seoTitle: "Candidaturas · Énóis",
      empty:
        "Ninguém se candidatou ainda. Quem se candidatar aparece aqui, e você também recebe por e-mail e na conversa direta.",
      candidate: "Candidato",
      experience: (years: number, count: number) =>
        `${years} ${years === 1 ? "ano" : "anos"} de experiência · ${count} ${count === 1 ? "experiência" : "experiências"}`,
      skills: "Habilidades",
      answers: "Respostas",
      message: "Mensagem",
      reputation: (value: number) => `★ ${value} reputação`,
      openProfile: "Abrir perfil",
      sendMessage: "Conversar",
      backToJob: "Voltar para a vaga",
      error: "Não foi possível carregar as candidaturas.",
      snapshotHint: "Dados do perfil no momento da candidatura.",
      statusLabels: {
        APPLIED: "Recebida",
        IN_REVIEW: "Em análise",
        ADVANCED: "Avançou",
        NOT_SELECTED: "Não selecionada",
      },
      markInReview: "Marcar em análise",
      markAdvanced: "Marcar como avançou",
      markNotSelected: "Não selecionar",
      feedbackFrom: "Retorno da empresa",
      resume: "Currículo",
      backToReview: "Voltar para análise",
      statusUpdated: "Estado atualizado.",
      statusError: "Não foi possível atualizar o estado. Tente novamente.",
      interview: {
        cancelTitle: "Cancelar entrevista",
        cancelAction: "Cancelar entrevista",
        cancelConfirm:
          "Cancelar esta entrevista? Os dois lados deixam de ver o compromisso na agenda.",
        error: "Não foi possível salvar a entrevista. Tente novamente.",
        cancelError: "Não foi possível cancelar a entrevista. Tente novamente.",
      },
    },
    createAction: "Publicar vaga",
    createError: "Não foi possível publicar a vaga. Tente novamente.",
    editJob: "Editar vaga",
    updateError: "Não foi possível salvar a vaga. Tente novamente.",
    closeJob: "Encerrar vaga",
    closeConfirm:
      "Encerrar esta vaga? Ela deixa de receber candidaturas — as que já chegaram continuam disponíveis para triagem.",
    closed: "Encerrada",
    open: "Aberta",
    closedHint: "O processo seletivo desta vaga foi encerrado.",
    loadError: "Não foi possível carregar suas vagas. Tente de novo.",
    identityRequired:
      "Sua conta ainda não está verificada, e publicar/candidatar-se exige verificação. Confirme seu e-mail ou ative a verificação em duas etapas.",
    identityAction: "Verificar minha conta",
    retry: "Tentar de novo",
    fakeBadge: "Vaga marcada como falsa",
    report: {
      action: "Denunciar",
      title: "Denunciar vaga",
      reason: "Motivo",
      description: "Descrição (opcional)",
      fakeLabel: "Vaga falsa",
      fakeHint: "Golpe, vaga inexistente ou empresa que não confere.",
      fakeWarning:
        "Confirmada a denúncia, o autor perde toda a reputação acumulada. Denuncie apenas se tiver certeza.",
      success: "Denúncia enviada. Obrigado por ajudar a manter a comunidade segura.",
      error: "Não foi possível enviar a denúncia. Tente novamente.",
    },
  },

  mentoring: {
    searchPlaceholder: "Buscar mentores por nome, usuário ou especialidade...",
    searchEmpty: "Nenhum mentor encontrado para esta busca.",
    seoTitle: "Mentoria · Énóis",
    loadError: "Não foi possível carregar os mentores agora.",
    retry: "Tentar de novo",
    empty: "Ainda não há mentores publicados. Se você pode ajudar outras pessoas, torne-se mentor.",
    createError: "Não foi possível publicar seu perfil de mentor. Tente novamente.",
    noSlot: "Sem horário publicado",
    /** Agendamento (mentorado). */
    bookTitle: (name: string) => `Agendar mentoria com ${name}`,
    pickSlot: "Escolha um horário",
    slotsLoading: "Carregando horários...",
    slotsError: "Não foi possível carregar os horários.",
    noSlots: "Esta pessoa ainda não publicou horários disponíveis. Tente novamente mais tarde.",
    message: "Mensagem (opcional)",
    messagePlaceholder: "Conte o que você quer trabalhar na sessão.",
    confirmBooking: "Confirmar agendamento",
    booking: "Agendando...",
    bookSuccess:
      "Sessão solicitada! O mentor recebe seu pedido e combina os detalhes com você pela mensagem.",
    bookError: "Não foi possível agendar este horário. Ele pode ter sido reservado agora.",
    /** Agenda (mentor). */
    manageSlots: "Minha agenda",
    slotDate: "Data",
    slotTime: "Hora de início",
    slotDuration: "Duração",
    slotAction: "Publicar horário",
    slotSuccess: "Horário publicado. Quem quiser agendar já consegue escolher.",
    slotError: "Não foi possível publicar o horário. Confira a data e tente de novo.",
    slotListTitle: "Horários publicados",
    slotEmpty: "Nenhum horário publicado ainda. Publique o primeiro abaixo.",
    slotDelete: "Remover",
    slotBooked: "reservado",
    slotDeleteError: "Não foi possível remover este horário.",
    bannerLabel: "Banner do perfil (opcional)",
    bannerHint: "Imagem de capa exibida no seu card de mentor.",
    bannerUpload: "Enviar banner",
    bannerRemove: "Remover banner",
    bannerError: "Não foi possível enviar o banner.",
    badge: "Mentoria nativa",
    title: "Aprenda com quem já passou por onde você quer chegar.",
    description:
      "Sessões reais com mentores verificados — sem performance, sem ruído. Avaliações honestas, trilhas de aprendizado e agendamento em um clique.",
    findMentor: "Encontrar mentor",
    becomeMentor: "Tornar-me mentor",
    becomeMentorTitle: "Tornar-se mentor",
    editMentor: "Editar perfil de mentor",
    editMentorTitle: "Editar perfil de mentor",
    alreadyMentor: 'Você já tem um perfil de mentor. Use "Editar perfil de mentor".',
    featured: "Mentores em destaque",
    featuredDescription: "Avaliados pela comunidade nas últimas 8 semanas.",
    expertise: "Especialidades (separadas por vírgula)",
    expertisePlaceholder: "Java, Spring, React",
    investment: "Investimento",
    free: "Gratuito",
    /** Pagamento em faíscas (a moeda interna, retida em escrow). */
    acceptSparks: "Aceitar faíscas como pagamento",
    acceptSparksHint:
      "O valor fica retido quando alguém agenda e só é liberado para você quando a sessão é concluída. A plataforma fica com 10% e o resto é seu.",
    sparksPrice: "Preço da sessão em faíscas",
    sparksPricePlaceholder: "50",
    sparksPriceHint:
      "Entre 50 e 10.000 faíscas. A taxa da plataforma (10%) já é descontada do seu lado.",
    sparksPriceInvalid: "Informe um preço entre 50 e 10.000 faíscas.",
    sparksAccepted: (price: string) => `aceita faíscas · ${price}`,
    sparksBalance: (balance: string) => `Seu saldo: ${balance}`,
    sparksBalanceLow: (balance: string, needed: string) =>
      `Saldo insuficiente: você tem ${balance} e a sessão custa ${needed}.`,
    sparksFeeNote: "Da liberação, a plataforma retém 10% e o mentor recebe o resto.",
    sparksEscrowNote:
      "O valor fica retido na sua carteira ao confirmar e volta integral se você cancelar antes do horário começar.",
    paidWithSparks: (price: string) => `pago com ${price}`,
    sparksInsufficientError: "Saldo de faíscas insuficiente para esta sessão.",
    sparksPriceRange: (min: string, max: string) => `${min} a ${max}`,
    freeSession: "Sessão gratuita",
    completeSession: "Concluir sessão",
    completeConfirm:
      "Confirma que a sessão aconteceu? O valor retido é liberado para o mentor, já com a taxa da plataforma descontada. Isso não pode ser desfeito.",
    completingSession: "Concluindo...",
    completeSuccess:
      "Sessão concluída. O valor foi liberado para o mentor, já com a taxa da plataforma descontada.",
    completeError: "Não foi possível concluir a sessão agora.",
    cancelSession: "Cancelar sessão",
    cancelConfirm:
      "Confirma o cancelamento? Se a sessão foi paga em faíscas, o valor volta integral para quem pagou. O horário futuro volta para a agenda.",
    cancellingSession: "Cancelando...",
    agendaKeep: "Voltar",
    cancelSuccess:
      "Sessão cancelada. Se houve pagamento em faíscas, o valor voltou integral para quem pagou.",
    cancelError: "Não foi possível cancelar a sessão agora.",
    /** Avaliação da sessão (o mentorado avalia a sessão concluída). */
    rateSession: "Avaliar sessão",
    rateSessionTitle: "Avaliar a sessão",
    rateSessionHint:
      "Sua nota ajuda quem vem depois a escolher a mentoria. Só quem agendou avalia, e é uma vez só.",
    rateScoreLabel: "Nota",
    rateStarLabel: (star: number) => `${star} de 5`,
    rateCommentLabel: "Comentário (opcional)",
    rateCommentPlaceholder: "Conte o que foi bom ou o que poderia melhorar.",
    rateSubmit: "Enviar avaliação",
    rateSubmitting: "Enviando...",
    rateSuccess: "Avaliação enviada. Obrigado!",
    rateError: "Não foi possível enviar a avaliação agora.",
    ratedLabel: (score: number) => `Você avaliou com ${score} de 5`,
    mySessionsTitle: "Minhas sessões",
    mySessionsHint: "As mentorias que você agendou e em que pé estão.",
    mySessionsLoading: "Carregando suas sessões...",
    mySessionsError: "Não foi possível carregar suas sessões.",
    mySessionsEmpty: "Você ainda não agendou nenhuma mentoria.",
    mySessionsButton: "Minhas sessões",
    asMenteeTab: "Como mentorado",
    asMentorTab: "Como mentor",
    mentorFallback: "Mentor",
    schedule: "Agendar",
    rating: "Avaliação",
    sessions: "Sessões",
    nextSlot: "Próxima vaga",
    /** Disponibilidade semanal (card de edição). */
    meetingUrl: "Sala da sessão (opcional)",
    meetingRoom: "A sessão acontece nesta sala",
    meetingUrlPlaceholder: "https://meet.google.com/...",
    meetingUrlHint: "Google Meet, Zoom ou outra sala externa. Quem agendar vê o link.",
    meetingUrlInvalid: "O link precisa começar com https://",
    /** Sala da sessão: chamada nativa por sessão (padrão), sala fixa do Énóis ou sala própria. */
    roomModeTitle: "Onde a sessão acontece",
    roomModeHint:
      "A chamada do Énóis é o padrão: cada sessão ganha uma sala própria, criada na hora do agendamento. Você pode usar uma sala fixa sua ou uma sala externa.",
    roomModeSession: "Sala por sessão",
    roomModeSessionHint: "Nada para configurar. Quem agendar entra pela própria sessão.",
    roomModePermanent: "Sala fixa",
    roomModePermanentHint:
      "Uma sala só, que você guarda e repete. Ela não aparece na vitrine: só quem agendou entra.",
    roomModeCustom: "Minha própria sala",
    roomModeCustomHint: "Google Meet, Zoom ou outra sala externa. Quem agendar vê o link.",
    roomSlugName: "Nome da sala fixa (opcional)",
    roomSlugNamePlaceholder: "mel-mentoria",
    roomSlugNameHint:
      "Letras, números e hífen, de 3 a 100 caracteres. Sem nome, a sala usa o seu identificador aqui.",
    roomSlugNameInvalid: "Use só letras, números e hífen (3 a 100 caracteres).",
    permanentRoomTitle: "Sala fixa",
    permanentRoomHint:
      "As próximas sessões usam esta sala fixa do Énóis. A entrada acontece pela sessão agendada.",
    permanentRoomCopy: "Copiar link",
    permanentRoomCopied: "Link copiado.",
    permanentRoomError: "Não foi possível carregar a sala agora.",
    roomPerSessionNote: "A sala é criada no agendamento e a entrada aparece aqui.",
    roomPermanentNote: "A sessão usa a sala fixa do mentor; a entrada aparece aqui.",
    roomCustomNote: "A sessão usa a sala escolhida pelo mentor.",
    enterRoom: "Entrar na sala",
    roomDialogTitle: "Sala da sessão",
    roomOpening: "Abrindo a sala...",
    roomOpenError: "Não foi possível abrir a sala agora.",
    roomPrivacyNote:
      "A chamada acontece direto entre os participantes, com entrada autorizada pelo servidor. Nada é gravado por padrão.",
    availabilityTitle: "Disponibilidade semanal",
    availabilityHint:
      "Marque os dias e horários em que você atende. Publicamos as próximas quatro semanas automaticamente — horário já reservado não é removido.",
    availabilityLoading: "Carregando sua disponibilidade...",
    availabilityError: "Não foi possível carregar sua disponibilidade.",
    availabilityAddTime: "Adicionar horário",
    availabilityRemoveTime: "Remover horário",
    availabilityTimeLabel: (day: string) => `Horário de ${day}`,
    availabilitySave: "Salvar disponibilidade",
    availabilitySaved: "Disponibilidade publicada. Os horários já aparecem para quem quer agendar.",
    availabilitySaveError: "Não foi possível salvar. Confira os horários e tente de novo.",
    availabilityFooter: "Horários de uma hora, no fuso de Brasília.",
    weekdays: ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"],
    /** Agenda de inscrições (mentor). */
    agendaButton: "Agenda de mentorias",
    agendaTitle: "Quem se inscreveu",
    agendaLoading: "Carregando inscrições...",
    agendaError: "Não foi possível carregar as inscrições.",
    agendaEmpty: "Ninguém se inscreveu ainda. Publique sua disponibilidade para receber pedidos.",
    agendaNoUpcoming: "Nenhuma sessão agendada no momento.",
    agendaUpcoming: "Próximas sessões",
    agendaHistory: "Histórico",
    agendaMessage: "Mensagem",
    agendaOpening: "Abrindo...",
    agendaMessageError: "Não foi possível abrir a conversa. Tente de novo.",
    menteeFallback: "Mentorado",
    statusScheduled: "Agendada",
    statusCompleted: "Concluída",
    statusCancelled: "Cancelada",
  },

  network: {
    seoTitle: "Rede · Énóis",
    title: "Sua rede",
    description: "Construa relacionamentos por afinidade, não por volume.",
    stats: {
      connections: "Conexões",
      requests: "Convites",
    },
    suggestionsTitle: "Pessoas que você pode conhecer",
    suggestionsDescription: "Quem tem mais conexões em comum com você aparece primeiro.",
    suggestionsEmpty: "Nenhuma sugestão por agora. Volte quando a sua rede crescer.",
    mutual: (count: number) => `${count} ${count === 1 ? "conexão" : "conexões"} em comum`,
    connectionsTitle: (count: number) => `Suas conexões (${count})`,
    connectionsEmpty: "Você ainda não tem conexões. Comece pelos convites e pelas sugestões acima.",
    searchPlaceholder: "Buscar por nome ou @usuário",
    searchCount: (count: number) =>
      `${count} ${count === 1 ? "conexão encontrada" : "conexões encontradas"}`,
    searchEmptyTitle: "Nenhuma conexão encontrada",
    searchEmptyDescription: "Tente buscar por outro nome ou @usuário.",
    showing: (shown: number, total: number) => `Mostrando ${shown} de ${total}`,
    loadMore: "Carregar mais conexões",
    connect: "Conectar",
    requested: "Convite enviado",
    connectFailed: "Não deu certo. Tente de novo.",
    remove: "Remover",
    removeTitle: (name: string) => `Remover ${name} das suas conexões?`,
    removeDescription:
      "A pessoa não é avisada. Para voltar a se conectar, é preciso mandar um novo convite.",
    keep: "Manter",
    reject: "Rejeitar",
    accept: "Aceitar",
  },

  messages: {
    seoTitle: "Mensagens · Énóis",
    title: "Mensagens",
    // Banner do E2E: "esqueci minha senha". Diz o que a redefinição resolve (entrar de novo) e o
    // que ela não resolve (o histórico deste aparelho, que só abre com a senha anterior).
    forgotPasswordNote:
      "Redefinir a senha do login te deixa entrar de novo, mas as conversas deste aparelho só " +
      "abrem com a senha que você tinha antes.",
    back: "Voltar",
    new: "Nova",
    searchContacts: "Buscar contatos...",
    noContact: "Nenhum contato encontrado",
    searchConversations: "Buscar conversas",
    noConversations: "Nenhuma conversa ainda",
    // Dock: falha de leitura não pode se vestir de caixa de entrada vazia.
    dockLoadError:
      "Não foi possível carregar as conversas. A conexão falhou, não a caixa de entrada.",
    dockRetry: "Tentar de novo",
    chatMinimize: "Minimizar conversa",
    chatRestore: "Restaurar conversa",
    chatWindowFallback: "Conversa",
    noConversationMatch:
      "Nenhuma conversa com esse nome nesta caixa. A busca olha o nome das pessoas e dos grupos.",
    noArchived: 'Nada arquivado. O que você apagar "para mim" aparece aqui.',
    restoreSelected: (count: number) => `Restaurar ${count}`,
    restored: "Conversas de volta na caixa de entrada.",
    messagesDeleted: "Mensagens apagadas para você. O outro participante continua vendo.",
    messagesDeleteError: "Não foi possível apagar. Tente novamente.",
    reactError: "Não foi possível reagir. Tente de novo.",
    restoreError: "Não foi possível restaurar. Tente novamente.",
    /** Menor de idade só conversa com quem tem conexão aceita (regra do backend). */
    minorRestricted:
      "Para proteger menores de idade, a conversa só é possível depois de uma conexão aceita.",
    openError: "Não foi possível abrir a conversa. Tente novamente.",
    selectConversation: "Selecione uma conversa ou comece uma nova para exibir as mensagens",
    sendError: "Não foi possível enviar a mensagem. Tente de novo.",
    loadingReply: "Buscando a mensagem original...",
    replyUnavailable: "A mensagem original não está disponível nesta conversa.",
    replyNavigationError: "Não foi possível abrir a mensagem original. Tente novamente.",
    encryptedMessage: "🔒 Mensagem cifrada",
    messageDecryptError: "Não foi possível decifrar esta mensagem neste dispositivo.",
    attachmentPreview: "Mensagem com mídia",
    unknownAuthor: "Participante",
    /**
     * Inbox preview with its author: "Você" for the viewer (otherwise the peer seems to have
     * written it) and the sender's first name in groups (the row shows the group, not the author).
     */
    you: "Você",
    authoredPreview: (author: string, text: string) => `${author}: ${text}`,
    e2eRequired:
      "Ative a criptografia ponta a ponta para enviar e ler mensagens. Suas conversas ficam protegidas e só você e o destinatário podem ler.",
    e2eFallback: "Não foi possível cifrar a mensagem. Ela foi enviada sem criptografia.",
    loadMoreConversations: "Carregar conversas antigas",
    tabs: {
      all: "Todas",
      jobs: "Vagas",
      freelances: "Freelas",
      services: "Serviços",
      archived: "Arquivadas",
    },
    newGroup: "Novo grupo",
    selectMode: "Selecionar",
    cancelSelection: "Cancelar",
    selectAll: "Selecionar tudo",
    clearSelection: "Limpar seleção",
    deleteSelected: (n: number) => `Apagar (${n})`,
    deleteTitle: "Apagar conversas?",
    deleteDescription:
      "As conversas saem da SUA caixa. A outra pessoa continua com a conversa — isto apaga só para você.",
    deleteConfirm: "Apagar",
    deleted: "Conversas apagadas para você.",
    loadingOlder: "Carregando...",
    professionalPrompt:
      "Esta conversa é sobre uma oportunidade profissional. Deseja continuar com seu perfil social ou criar o profissional?",
    professionalPromptCta: "Criar perfil profissional",
    professionalPromptSocial: "Continuar com o social",
    businessDirectError: "Não foi possível abrir a conversa profissional. Tente novamente.",
    requireProfessionalProfile:
      "Ative o seu perfil profissional para iniciar uma conversa de trabalho.",
  },

  developersChrome: {
    start: "Começando",
    modules: "Módulos",
    useCases: "Casos de uso",
    startTitle: "Começando",
    intro:
      "Tudo sob a mesma base da API. As rotas de leitura pública não pedem credencial; as demais usam a sessão do Énóis no header X-Session-Token — o mesmo token que o app usa, obtido no login.",
    chromeIntroPublic:
      "Sem sessão você já consegue: ler post público e comentários, listar comunidades e o feed delas, vagas (com a origem), eventos, mentores, ranking, busca e estatísticas. Escrever (postar, comentar, reagir, denunciar…) pede a sessão de uma conta real.",
    versionTitle: "Versão da API",
    versionHint:
      "Chame pelo caminho versionado: são as mesmas rotas, com o endereço que não muda quando o backend cresce.",
    versionNote:
      "A v1 responde exatamente como a rota sem versão: mesmo corpo, mesmo envelope de erro (código, mensagem e instante). Quem quiser a lista do que existe na versão pede GET /api/v1 — o índice é gerado pelo próprio servidor, então ele não mente.",
    versionNow:
      "Por enquanto a v1 acompanha a API atual: é o mesmo contrato com o endereço fixo. Quando o contrato for congelado, a v1 passa a ser a referência e a rota sem versão vira a que muda.",
    paginationTitle: "Paginação",
    errorsTitle: "Erros",
    idempotencyHint:
      "Operações de escrita aceitam Idempotency-Key: repita a chamada com a mesma chave e a operação não duplica. Em algumas rotas de escrita a chave é obrigatória.",
    copy: "Copiar exemplo",
    copied: "Copiado",
    useCasesTitle: "Casos de uso",
    useCasesIntro:
      "Receitas de ponta a ponta com as chamadas reais — os exemplos de resposta abaixo são capturados da produção, não inventados.",
    securityHint:
      "descreve como reportar vulnerabilidades (resposta em até 90 dias, sem caça a recompensa).",
    guidelinesHint: "O que a plataforma tolera (e o que não tolera) está nas",
  },

  developers: {
    seoTitle: "API do Énóis · Desenvolvedores",
    seoDescription:
      "Documentação da API pública do Énóis: autenticação, endpoints, paginação, erros e políticas.",
    title: "API do Énóis",
    subtitle:
      "Construa clientes, ferramentas e integrações para o Énóis. Esta é a documentação oficial.",
    originsTitle: "Origens autorizadas",
    originsDescription:
      "Toda requisição ao backend precisa de uma origem cadastrada. O navegador manda Origin sozinho; chamadas de servidor (SSR, curl, integrações) precisam mandar X-Client-Origin: https://meuapp.com. A origem do próprio Énóis é liberada automaticamente; cadastre a do seu app abaixo. Rotas de administração e moderação aceitam apenas a origem do frontend.",
    originAdded: "Origem cadastrada.",
    originRemoved: "Origem removida.",
    originError: "Não foi possível cadastrar a origem.",
    sandboxTitle: "API pública = sandbox. Produção só com pedido aprovado",
    sandboxBody:
      "Os exemplos desta página apontam para o ambiente de testes (sandbox). Quem precisa falar com a API de produção abre um pedido no suporte com os dados abaixo — a gente confere e libera o acesso.",
    sandboxFields: [
      "Nome completo",
      "RG e CPF",
      "E-mail e telefone de contato",
      "Empresa/projeto e site (se houver)",
      "Tipo de integração (bot, painel, automação, app, cliente customizado) e o que ela vai fazer",
      "Volumes estimados de requisição e horários de uso",
    ],
    sandboxWhy:
      "Não queríamos frear quem integra: o ambiente separado nasceu por necessidade. Uma onda massiva de ataques e de testes rodando em produção (sondagem de cadastro, varredura de perfis, carga em endpoints de dinheiro) obrigou a separar o que é teste do que é dinheiro de verdade.",
    sandboxCta: "Abrir pedido de acesso à API de produção",
    philosophyTitle: "Filosofia",
    philosophy:
      "A API existe para ampliar o acesso à informação e automatizar processos — nunca para fabricar interação social. Publicar conteúdo automaticamente (IA, bots, integrações) é proibido; criar e agendar posts pela funcionalidade oficial, com você no controle, é permitido.",
    baseUrlHint: "Todas as rotas ficam sob",
    baseUrlNote:
      "Respostas JSON. Timestamps em UTC (ISO-8601). Identificadores são estáveis (prefixados por tipo). Toda requisição precisa de uma origem cadastrada: o navegador manda Origin; chamadas de servidor mandam X-Client-Origin.",
    pagination:
      "Listas paginam por cursor (não por offset). Use o nextCursor da resposta anterior:",
    errors: "Erros têm código e mensagem estáveis, e o HTTP status correspondente:",
    limits:
      "Há limites de tamanho e de taxa por operação. Operações de escrita aceitam Idempotency-Key para você repetir com segurança sem duplicar.",
    statusTitle: "Estado e contato",
    status:
      "Esta é a versão inicial. Escopos de terceiros (OAuth) e o portal completo estão em construção — documentamos apenas o que já existe.",
    securityLinkPrefix: "Vulnerabilidades: reporte em",
  },

  identity: {
    unavailable:
      "A verificação de identidade não está disponível no momento. Tente novamente mais tarde.",
    resultOk: "Verificação concluída. O selo Humanidade Comprovada já está no seu perfil.",
    resultError: "Não foi possível concluir a verificação. Você pode tentar de novo.",
  },

  support: {
    seoTitle: "Ajuda e suporte · Énóis",
    title: "Ajuda e suporte",
    subtitle: "Conte o que aconteceu e uma pessoa do nosso time responde por e-mail.",
    error: "Não foi possível enviar o pedido. Tente novamente em instantes.",
    contatoSeoTitle: "Contato · Énóis",
    contactTitle: "Fale com a gente",
    contactDescription:
      "Este é o canal de contato do Énóis. Quem tem conta abre um pedido pelo formulário; quem ainda não tem também consegue falar com o time.",
    contactAccountTitle: "Com uma conta",
    contactAccountDescription:
      "Abra um pedido de ajuda: ele fica registrado no nosso painel de atendimento e uma pessoa do time responde por e-mail.",
    contactEmailTitle: "Sem conta (ou prefere e-mail)",
    contactEmailDescription:
      "Escreva direto para o time de suporte. Conte o que aconteceu e informe o e-mail da sua conta, se tiver.",
  },

  suggestions: {
    seoTitle: "Sugestões · Énóis",
    title: "Sugestões",
    subtitle:
      "Tem uma ideia para o Énóis? Depois que o time aprova, ela vira uma issue pública no GitHub. Seu nome e seu e-mail nunca aparecem lá.",
    target: "Onde a ideia se aplica",
    targets: {
      BACKEND: "Servidor e regras (backend)",
      FRONTEND: "Telas e navegação (frontend)",
      DESIGN_SYSTEM: "Visual e componentes (design system)",
      SUPPORT: "Suporte ao acesso (senha, e-mail, 2FA)",
    } as Record<string, string>,
    titleLabel: "Título",
    titlePlaceholder: "Resuma a ideia em uma frase",
    bodyLabel: "Descreva a ideia",
    bodyPlaceholder: "O que você gostaria de ver e por quê?",
    publicNotice:
      "O texto vira público depois da aprovação. Não escreva dados pessoais, como e-mail, telefone ou endereço.",
    validationTitle: "O título precisa ter pelo menos 5 caracteres.",
    validationBody: "Descreva a ideia com pelo menos 20 caracteres.",
    action: "Enviar sugestão",
    sending: "Enviando...",
    error: "Não foi possível enviar a sugestão. Tente novamente em instantes.",
    successTitle: "Sugestão enviada",
    successDescription:
      "O time vai analisar. Se for aprovada, você acompanha o link da issue aqui embaixo.",
    newSuggestion: "Enviar outra",
    mineTitle: "Minhas sugestões",
    mineEmpty: "Você ainda não enviou sugestões.",
    mineError: "Não foi possível carregar suas sugestões.",
    openIssue: "Ver issue no GitHub",
    status: {
      PENDING: "Em análise",
      PUBLISHED: "Publicada",
      REJECTED: "Não aprovada",
    } as Record<string, string>,
    link: "Quer sugerir uma melhoria? Envie uma sugestão",
    admin: {
      empty: "Nenhuma sugestão nesta fila.",
      error: "Não foi possível carregar as sugestões.",
      approve: "Aprovar e publicar",
      approvePrefilled: "Abrir formulário privado",
      approvePrefilledOpened:
        "Sugestão aprovada. Abra o formulário já preenchido e envie a issue com o seu login.",
      openPrefilled: "Abrir formulário",
      reject: "Rejeitar",
      approved: "Sugestão aprovada e issue aberta.",
      rejected: "Sugestão rejeitada.",
      actionError: "Não foi possível concluir a ação.",
      publicWarning:
        "Ao aprovar, o título e o texto abaixo viram uma issue pública. Confira se não há dado pessoal.",
      filterPending: "Em análise",
      filterPublished: "Publicadas",
      filterRejected: "Rejeitadas",
    },
  },

  myReports: {
    seoTitle: "Minhas denúncias · Énóis",
    back: "Conta e segurança",
    title: "Minhas denúncias",
    description:
      "Acompanhe o estado das denúncias que você fez. Cada denúncia também foi enviada ao nosso time de suporte.",
    empty: "Você ainda não fez denúncias.",
    emptyHint: "Se viu algo que quebre as diretrizes, use o botão denunciar no próprio conteúdo.",
    status: {
      PENDING: "Em análise",
      TRIAGED: "Triada",
      AUTO_PENALIZED: "Penalizada (automática)",
      APPROVED: "Procedente",
      DISMISSED: "Não procedente",
    } as Record<string, string>,
    target: {
      POST: "Publicação",
      COMMENT: "Comentário",
      USER: "Perfil",
      JOB: "Vaga",
      CALL: "Chamada",
    } as Record<string, string>,
    reason: {
      SEXUAL_CONTENT: "Nudez ou conteúdo sexual",
      AI_GENERATED: "Conteúdo gerado por IA",
      FAKE_CONTENT: "Conteúdo falso",
      SCAM: "Golpe",
      DISCRIMINATION: "Discriminação",
      PREJUDICE: "Preconceito",
      HARASSMENT: "Assédio",
      SPAM: "Spam",
      VIOLENCE: "Violência",
      COPYRIGHT: "Direitos autorais",
      WRONG_CATEGORY: "Não concordo com a categoria do post",
      OTHER: "Outro",
    } as Record<string, string>,
    viewPost: "Ver publicação",
    viewJob: "Ver vaga",
  },

  sanctions: {
    seoTitle: "Penalidades · Énóis",
    back: "Conta e segurança",
    title: "Penalidades",
    description:
      "Restrições ativas na sua conta e o andamento dos seus recursos. A decisão final é sempre de uma pessoa do time.",
    empty: "Nenhuma penalidade na sua conta.",
    emptyHint: "Isto não é um histórico de elogios — é só o que de fato restringiu a conta.",
    loadError: "Não foi possível consultar suas penalidades.",
    retry: "Tentar novamente",
    type: {
      RESTRICTION: "Restrição",
      SUSPENDED: "Suspensão",
      BAN: "Banimento",
      PERMABAN: "Banimento permanente",
    } as Record<string, string>,
    statusLabel: {
      ACTIVE: "Ativa",
      REMOVED: "Removida",
    } as Record<string, string>,
    appealStatus: {
      PENDING: "Em análise",
      APPROVED: "Aceito",
      DENIED: "Negado",
    } as Record<string, string>,
    appealTitle: "Recorrer da restrição",
    appealDescription:
      "Chega em uma pessoa do time por que a penalidade foi um engano. Seja específico: contexto, intenção e o que a análise pode ter perdido.",
    appealPlaceholder: "Explique o contexto...",
    appealAction: "Enviar recurso",
    appealSent: "Recurso enviado. Avisamos aqui quando houver decisão.",
    appealError: "Não foi possível enviar o recurso. Tente de novo.",
    appealPending: "Seu recurso está em análise. Você será avisado da decisão.",
    restrictedNotice:
      "Sua conta está restrita: você não pode publicar nem comentar enquanto a restrição estiver ativa.",
    bannedNotice: "Sua conta está banida após revisão do recurso. Se precisar, fale com o suporte.",
    suspendedNotice:
      "Sua conta está suspensa: você não entra nem publica até recorrer ou o prazo terminar.",
    reasonLine: (reason: string) => `Motivo: ${reason}`,
    dueLine: (due: string) =>
      `Revisável até ${due}. Sem recurso aceito até lá, a suspensão vira banimento.`,
    moderationTitle: "Moderação · recursos",
    moderationDescription:
      "Fila de recursos de penalidade automática. Aprovar remove a restrição; negar converte em banimento (sessões revogadas).",
    moderationQueueTitle: "Recursos de penalidade",
    moderationQueueDescription:
      "Pedidos de revisão de penalidade automática. Decidir um recurso é de administradores; os demais veem a fila e vão ao painel do moderador para as demais tarefas.",
    moderationQueueOnly:
      "Esta fila é decidida por administradores. Você pode acompanhar o que está pendente; para agir nas demais filas, use o painel de moderador.",
    moderationOpenPanel: "Abrir o painel de moderador",
    approve: "Aceitar recurso",
    deny: "Negar (banir)",
    moderationEmpty: "Nenhum recurso pendente.",
    decided: "Decisão registrada.",
    moderationError: "Não foi possível registrar a decisão.",
  },

  /**
   * Lição de bons modos: o aviso educativo que aparece quando a moderação barra um arquivo
   * impróprio no envio. É didático de propósito — quem vê já perdeu o arquivo, então a tela
   * explica a regra em vez de só recusar.
   */
  conductLesson: {
    badge: "Advertência no Boletim",
    title: "Sentadinho(a) aí! Lição de bons modos 👨‍🏫",
    description: "Conteúdo sexual detectado e barrado pela moderação.",
    intro:
      "Achou que a coordenação não ia ver? No Énóis levamos o respeito a sério. Anote as regras:",
    rules: {
      feed: {
        title: "O feed não é quarto trancado:",
        body: "Nudez e pornografia são proibidos na rede.",
      },
      moderation: {
        title: "A moderação não dorme:",
        body: "Nossa IA detecta e barra violações em tempo real.",
      },
      build: {
        title: "Foque no que constrói:",
        body: "Compartilhe projetos, debates e ideias construtivas.",
      },
      repeat: {
        title: "Reincidência dá suspensão:",
        body: "Insistir em burlar as regras gera banimento.",
      },
    },
    dismiss: "Entendido, Professor! Prometo ter bons modos",
    open: "Ver aula de bons modos",
    openShort: "Ver aula",
  },

  /**
   * Painel de moderador: candidatura (credibilidade >= 200 + aprovação) e votação das denúncias.
   * Admins (allowlist de username no backend) decidem candidaturas e podem punir qualquer usuário.
   */
  moderator: {
    tabSelector: "Seções do painel",
    groupSelector: "Grupos do painel",
    workspaceNavigation: "Áreas do painel de moderação",
    workspaceDestination: "Ir para uma área do painel",
    workspaceSearch: "Buscar área do painel de moderação",
    workspaceSearchPlaceholder: "Nome da área ou grupo",
    workspaceResults: (count: number) =>
      count === 1 ? "1 área encontrada" : `${count} áreas encontradas`,
    workspaceNoDestinations: "Nenhuma área encontrada.",
    workspaceClear: "Limpar busca",
    workspaceChooseDestination: "Escolha uma área",
    queueSummary: (pending: number) =>
      pending === 0 ? "Nada pendente" : `${pending} para decidir`,
    queueSummaryLoading: "Carregando pendências",
    queueSummaryError: "Não foi possível contar as pendências",
    workspaceSummary: (pending: number) =>
      pending === 0 ? "Fila do dia em dia" : `${pending} na fila do dia`,
    workspaceSummaryLoading: "Conferindo a fila do dia…",
    workspaceLoadError: "Não foi possível carregar o painel.",
    workspaceAdminDocs: "Documentos legais",
    groupHints: {
      queue: "Decisões coletivas e tickets de hoje",
      content: "Revisão de jogos, projetos e plataforma",
      community: "Contas, contribuições e código",
      admin: "Só administradores",
    },
    groups: {
      queue: "Fila do dia",
      content: "Conteúdo",
      community: "Comunidade e código",
      admin: "Administração",
    },
    groupLabel: (name: string) => `Ir para: ${name}`,
    panic: {
      done: (active: boolean) => (active ? "Modo pânico ATIVADO." : "Modo pânico desativado."),
      error: "Não foi possível alterar o modo pânico.",
    },
    seoTitle: "Painel de moderador · Énóis",
    back: "Voltar",
    title: "Painel de moderador",
    description:
      "Analise as denúncias e vote: punir remove o conteúdo e restringe o autor; descartar arquiva a denúncia. A votação fecha quando um lado atinge o quórum.",
    adminBadge: "Admin",
    moderatorBadge: "Moderador",
    adminDocsLink: "Documentos legais (publicar versão)",
    retry: "Tentar novamente",
    error: "Não foi possível carregar o painel.",
    eligibility: {
      title: "Seja moderador",
      description: (min: number) =>
        `Quem tem pelo menos ${min} de credibilidade pode se candidatar. A candidatura é analisada por um administrador; aprovada, libera este painel.`,
      reputation: (value: number, min: number) =>
        `Sua credibilidade: ${value}. Para se candidatar é preciso pelo menos ${min}.`,
      low: (min: number) =>
        `Ainda não chegou lá. Participe das comunidades, receba recomendações e mantenha o perfil atualizado para ganhar credibilidade. O mínimo é ${min}.`,
      motivation: "Por que você quer moderar?",
      motivationPlaceholder:
        "Conte o que você faz na comunidade e como pretende analisar denúncias com justiça.",
      experience: "Experiência com moderação (opcional)",
      experiencePlaceholder: "Comunidades, projetos ou situações que já moderou...",
      availability: "Disponibilidade (opcional)",
      availabilityPlaceholder: "Ex.: algumas horas por semana, horários...",
      apply: "Enviar candidatura",
      sent: "Candidatura enviada. Você será avisado da decisão.",
      error: "Não foi possível enviar a candidatura.",
      pendingTitle: "Candidatura em análise",
      pendingBody:
        "Um administrador vai revisar sua candidatura. Você recebe uma notificação quando houver decisão.",
      rejectedTitle: "Candidatura recusada",
      revokedTitle: "Acesso de moderador revogado",
    },
    reports: {
      title: "Denúncias aguardando revisão",
      empty: "Nenhuma denúncia aguardando revisão.",
      loadError: "Não foi possível carregar as denúncias.",
      loading: "Carregando as denúncias…",
      count: (visible: number, total: number) =>
        visible === total
          ? total === 1
            ? "1 denúncia na fila"
            : `${total} denúncias na fila`
          : `${visible} de ${total} denúncias neste recorte`,
      reporter: "Denunciante",
      author: "Autor",
      noAuthor: "Autor não identificado",
      noContent: "Conteúdo indisponível (pode ter sido removido).",
      myVote: (vote: "PUNISH" | "DISMISS") =>
        vote === "PUNISH" ? "Seu voto: punir" : "Seu voto: descartar",
      punish: "Votar para punir",
      dismiss: "Votar para descartar",
      voteError: "Não foi possível registrar o voto.",
      openReview: "Revisão completa (admin)",
      adminActions: "Ações de admin",
      adminHint:
        "Decisões de administração para esta denúncia; ficam registradas e não substituem a votação coletiva.",
      adminControls: "Ações administrativas desta denúncia",
      removePost: "Remover postagem",
      warn: "Dar aviso",
      removeTitle: "Remover a postagem denunciada",
      removeBody:
        "A postagem sai do ar e a denúncia é marcada como resolvida. O autor não é banido por esta ação.",
      removeDone: "Postagem removida; denúncia resolvida.",
      adminPenalize: "Punir agora",
      penalizeDescription:
        "Punir agora restringe o autor e remove o conteúdo, como o voto coletivo para punir, mas sem esperar o quórum. A ação fica registrada no histórico da conta e pode ser revista em Penalidades aplicadas.",
      penalizeDone: "Sanção aplicada ao autor; denúncia resolvida.",
      warnDone: "Aviso enviado ao autor; a postagem foi mantida.",
      warnBody:
        "O autor recebe um aviso da moderação e o conteúdo continua no ar. A denúncia é marcada como revisada.",
      removeCompany: "Remover página empresarial",
      removeCompanyTitle: "Remover a página empresarial denunciada",
      removeCompanyBody:
        "A página sai do diretório e deixa de existir para quem visita; a denúncia é marcada como resolvida. A conta do dono não é afetada — ele é avisado e pode recorrer.",
      removeCompanyDone: "Página empresarial removida; denúncia resolvida.",
      recategorizeTitle: "Categoria do post",
      recategorizeLabel: "Assunto do post",
      recategorizeChoose: "Escolha o assunto…",
      recategorizeApply: "Aplicar assunto",
      recategorizeHint:
        "Troca só o assunto da publicação; o texto e o autor continuam os mesmos. Posts de comunidade herdam o assunto da comunidade.",
      recategorizeDone: "Assunto da publicação atualizado.",
      recategorizeError: "Não foi possível alterar o assunto da publicação.",
      reviewPending: (pending: number) =>
        pending === 1 ? "1 denúncia para decidir" : `${pending} denúncias para decidir`,
      actionError: "Não foi possível concluir a ação.",
      description:
        "Revise o contexto antes de votar. Punir restringe o autor e remove o conteúdo; descartar arquiva a denúncia — a decisão fecha quando um lado atinge o quórum.",
      filterAll: "Todas",
      filterReason: "Motivo da denúncia",
      filterTarget: "Tipo de alvo",
      allReasons: "Todos os motivos",
      allTargets: "Todos os alvos",
      search: "Buscar nas denúncias",
      searchPlaceholder: "Autor, denunciante, conteúdo ou referência",
      clearFilters: "Limpar filtros e busca",
      noFiltered: "Nenhuma denúncia neste recorte.",
      noFilteredHint: "Combine outros filtros ou limpe a seleção para ver toda a fila.",
      reasons: {
        SEXUAL_CONTENT: "Nudez ou conteúdo sexual",
        AI_GENERATED: "IA gerada",
        FAKE_CONTENT: "Conteúdo falso",
        SCAM: "Golpe",
        DISCRIMINATION: "Discriminação",
        PREJUDICE: "Preconceito",
        HARASSMENT: "Assédio",
        SPAM: "Spam",
        VIOLENCE: "Violência",
        COPYRIGHT: "Direitos autorais",
        WRONG_CATEGORY: "Categoria errada",
        OTHER: "Outro",
      } as Record<string, string>,
      targets: {
        POST: "Publicação",
        COMMENT: "Comentário",
        USER: "Usuário",
        JOB: "Vaga",
        GAME: "Jogo",
        GROUP_POST: "Post de grupo",
        GROUP_COMMENT: "Comentário de grupo",
        COMPANY: "Página empresarial",
        CALL: "Chamada",
      } as Record<string, string>,
    },
    tabs: {
      reports: "Denúncias",
      games: "Jogos",
      projects: "Projetos",
      support: "Suporte",
      suggestions: "Sugestões",
      issues: "Issues",
      history: "Histórico",
      appeals: "Recursos",
      disputes: "Contestações",
      applications: "Candidaturas",
      users: "Usuários",
      emails: "E-mails",
      monitoring: "Monitorabilidade",
      contributors: "Contribuintes",
      githubContributions: "Contribuições GitHub",
      pulls: "Pull requests",
      notes: "Notas",
      suspicious: "Contas suspeitas",
      suspiciousPosts: "Posts suspeitos",
      notices: "Avisos",
      releaseNotes: "Novidades",
      identityRelease: "Verificação de identidade",
      network: "Rede Énóis",
      browsers: "Navegadores",
      economy: "Economia da carteira",
    },
    economy: {
      reserveRbu: "Reserva do RBU",
      origemDinamica: "Valor calculado (cofre e cotação)",
      origemManual: "Valor manual em vigor",
      eligibleToday: "Elegíveis hoje",
      paidMonth: "Pago no mês",
      projectedYear: "Projeção anual",
      failures: "Ciclos com falha",
      settle: (ciclo: string) => `Calcular o ciclo ${ciclo}`,
      close: (ciclo: string) => `Fechar o ciclo ${ciclo}`,
      closed: "Ciclo fechado: a sobra voltou para a tesouraria.",
      recalculado: "Valor do RBU recalculado com o cofre e a cotação de agora.",
      conferido: "Conferência do mês concluída.",
      recalculate: "Recalcular o valor do RBU",
      conferir: "Conferir o mês (RBU)",
      errors: {
        settle: "Não foi possível calcular o ciclo agora.",
        close: "Não foi possível fechar o ciclo agora.",
        recalculate: "Não foi possível recalcular o valor do RBU.",
        conferir: "Não foi possível conferir o mês.",
      },
    },
    network: {
      keyIssued: "Chave de API gerada. Copie antes de fechar.",
      keyRevoked: "Chave de API revogada.",
      approved: "Nó aprovado.",
      statusChanged: "Estado do nó atualizado.",
      capacitySaved: "Capacidade do nó atualizada.",
      disconnected: "Servidor desconectado da rede.",
      joinRequested: "Pedido de ingresso registrado. Copie o token antes de fechar.",
      apiRequested: "Requisição enfileirada para o nó.",
      /** Rota ilegível no payload da tarefa: a linha diz o que sabe, sem inventar destino. */
      apiRequestUnknownRoute: "(rota não informada)",
      /**
       * Falha que não é do servidor (rede, 5xx sem corpo): sem isso o quadro apareceria vazio, como
       * se o nó não tivesse medido nada.
       */
      observabilityError: "Não foi possível ler o quadro deste servidor.",
      profilesSaved: "Perfis do nó atualizados.",
      actionError: "Não foi possível concluir a ação.",
      provisionOwnerNotFound: (username: string) =>
        `A conta @${username} não foi encontrada. Confira o nome de usuário.`,
      provisionFailed: "Não foi possível gerar o token de provisionamento.",
      /**
       * Os perfis que um nó pode receber, na ordem em que a tela os oferece. A chave é o valor que
       * o backend valida; o texto é o que o admin lê.
       */
      profileLabels: {
        NODE_EDGE: "Borda",
        NODE_WORKER: "Trabalho assíncrono",
        NODE_MEDIA: "Mídia",
        NODE_READ_REPLICA: "Réplica de leitura",
        NODE_API: "API",
        NODE_LOCAL: "Local",
        NODE_EMERGENCY: "Emergência",
      },
    },
    browsers: {
      title: "Navegadores voluntários",
      description:
        "Navegadores que pessoas cederam à rede cooperativa. A moderação aqui é separada dos servidores: a disponibilidade diz se o aparelho está no ar agora, não o que ele prometeu ceder.",
      discoverableTitle: "Descoberta de pares",
      discoverableHint:
        "Só navegadores ativos e com WebRTC entram na descoberta entre pares neste momento.",
      discoverableCount: (count: number) =>
        count === 1 ? "1 navegador disponível" : `${count} navegadores disponíveis`,
      refresh: "Atualizar",
      loading: "Carregando navegadores…",
      error: "Não foi possível carregar os navegadores.",
      retry: "Tentar novamente",
      empty: "Nenhum navegador voluntário registrado.",
      owner: (ownerUserId: string) => `Dono ${ownerUserId}`,
      lastSeen: (label: string) => `Último contato ${label}`,
      neverSeen: "Sem contato registrado",
      runtime: (version: string) => `Versão ${version}`,
      region: (region: string) => `Região ${region}`,
      availability: {
        ACTIVE: "Ativo",
        BACKGROUND: "Em segundo plano",
        OFFLINE: "Fora do ar",
        REVOKED: "Revogado",
      },
      status: {
        PENDING_APPROVAL: "Aguardando aprovação",
        ACTIVE: "Ativo",
        SUSPENDED: "Suspenso",
        QUARANTINED: "Quarentena",
        PAUSED: "Pausado",
        REVOKED: "Revogado",
      },
      suspend: "Suspender",
      resume: "Retomar",
      quarantine: "Quarentena",
      suspendTitle: "Suspender este navegador?",
      suspendBody: (name: string) =>
        `${name} sai da descoberta e não recebe sinais até ser retomado.`,
      resumeTitle: "Retomar este navegador?",
      resumeBody: (name: string) =>
        `${name} volta a ficar ativo e pode ser descoberto pelos pares.`,
      quarantineTitle: "Colocar em quarentena",
      quarantineBody: (name: string) =>
        `${name} sai do ar para análise; o motivo e a janela de revisão ficam registrados.`,
      reasonLabel: "Motivo",
      reasonPlaceholder: "Ex.: tráfego fora do padrão",
      hoursLabel: "Horas até a revisão",
      hoursHint: "Entre 1 e 720 horas a partir de agora.",
      hoursInvalid: "Informe um número de horas entre 1 e 720.",
      reasonRequired: "Informe o motivo da quarentena.",
      confirm: "Confirmar",
      cancel: "Cancelar",
      suspended: "Navegador suspenso.",
      resumed: "Navegador retomado.",
      quarantined: "Navegador em quarentena.",
      actionError: "Não foi possível concluir a ação.",
    },
    identityRelease: {
      saved: "Regras da rodada salvas.",
      error: "Não foi possível salvar. Tente de novo.",
      roundDone: (released: number, eligible: number) =>
        `Rodada concluída: ${released} de ${eligible} liberadas.`,
      roundEmpty: "Rodada concluída: ninguém elegível nesta rodada.",
    },
    suspiciousPosts: {
      result: (deleted: number, failed: number) =>
        `${deleted} post(s) removido(s), ${failed} falha(s).`,
      error: "Não foi possível excluir os posts selecionados.",
    },
    suspicious: {
      result: (banned: number, already: number, failed: number) =>
        `${banned} banida(s), ${already} já estavam banidas, ${failed} falha(s).`,
      /** Quem falhou e por quê: sem isso, "N falha(s)" não diz o que fazer. */
      failures: (details: string) => `Falhas: ${details}`,
      blockedIps: (count: number) =>
        count === 0 ? "" : `${count} IP(s) bloqueado(s) junto com o lote.`,
      error: "Não foi possível banir as contas selecionadas.",
    },
    projects: {
      approved: "Projeto aprovado: já está em /projetos.",
      rejected: "Projeto recusado: o motivo vai para o painel do criador.",
      error: "Não foi possível revisar o projeto.",
    },
    games: {
      approved: "Jogo aprovado: já está no catálogo.",
      rejected: "Jogo recusado: o motivo vai para o painel do criador.",
      error: "Não foi possível decidir sobre o jogo.",
    },
    support: {
      moved: "Ticket atualizado.",
      error: "Não foi possível atualizar o ticket.",
      replySent: "Resposta enviada ao solicitante.",
      replyError: "Não foi possível enviar a resposta.",
    },
    notes: {
      approved: "Nota aprovada e publicada.",
      denied: "Nota negada.",
      error: "Não foi possível revisar a nota.",
    },
    pulls: {
      approved: "PR aprovado.",
      changesRequested: "Mudanças solicitadas.",
      reviewError: "Não foi possível enviar a revisão. Confira a permissão do seu GitHub.",
    },
    notices: {
      title: "Aviso da plataforma",
      description:
        "Um aviso por vez, em HTML e CSS. Publicar reescreve o que está no ar; tirar do ar some com ele.",
      none: "Nenhum aviso no ar.",
      live: (title: string, surface: string) => `No ar: ${title} (${surface}).`,
      titleLabel: "Título",
      titlePlaceholder: "Ex.: Manutenção no marketplace",
      surfaceLabel: "Onde aparece",
      surfaces: {
        BANNER: "Faixa no topo",
        MODAL: "Popup",
        BOTH: "Faixa e popup",
      } as Record<string, string>,
      surfaceHint: "A faixa tem altura fixa: um recado longo cabe melhor no popup.",
      htmlLabel: "Conteúdo (HTML e CSS)",
      htmlHint:
        "Sem JavaScript: o aviso é renderizado num quadro isolado, do mesmo jeito que o post de página.",
      emptyPreview: "Escreva um HTML para ver como fica.",
      formHint: "Quem já fechou o aviso volta a vê-lo depois de uma nova publicação.",
      publish: "Publicar aviso",
      republish: "Republicar alterações",
      publishing: "Publicando…",
      retire: "Tirar do ar",
      published: "Aviso publicado.",
      retired: "Aviso tirado do ar.",
      error: "Não foi possível publicar o aviso.",
    },
    releaseNotes: {
      published: "Novidades publicadas. O popup abre de novo para todo mundo.",
      retired: "Novidades tiradas do ar.",
      error: "Não foi possível publicar as novidades.",
      readErrorTitle: "Não deu para ler as novidades no ar",
      readErrorDescription:
        "Sem saber o que está publicado, o formulário fica fechado para você não sobrescrever nada sem querer.",
      retryRead: "Tentar de novo",
      liveSince: (raw: string) => {
        const at = new Date(raw);
        return Number.isNaN(at.getTime())
          ? ""
          : at.toLocaleString("pt-BR", {
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            });
      },
    },
    sanction: {
      title: "Punição por votação",
      description:
        "Moderadores propõem e votam. A punição só é aplicada quando mais da metade dos moderadores ativos concorda.",
      lockedTitle: "Votação ainda não disponível",
      locked: (count: number, min: number) =>
        `Hoje são ${count} moderador(es); a votação de punição abre a partir de ${min}. Antes disso, somente administradores podem punir.`,
      target: "Username do usuário",
      targetPlaceholder: "ex.: ana-silva",
      type: "Tipo de punição",
      reason: "Motivo",
      reasonPlaceholder: "Descreva o que aconteceu e por que a punição é necessária.",
      propose: "Abrir votação",
      proposed: "Votação aberta. Os moderadores podem votar no painel.",
      proposeError: "Não foi possível abrir a votação.",
      queueTitle: "Votações abertas",
      empty: "Nenhuma votação de punição aberta.",
      progress: (approve: number, reject: number, required: number) =>
        `Concordam: ${approve} · Rejeitam: ${reject} · Necessário: ${required}`,
      approve: "Concordar",
      reject: "Rejeitar",
      notePlaceholder: "Justificativa do seu voto (opcional)",
      voted: "Voto registrado.",
      voteError: "Não foi possível registrar o voto.",
      myVoteApprove: "Seu voto: concordar",
      myVoteReject: "Seu voto: rejeitar",
      cancel: "Encerrar votação",
      cancelTitle: "Encerrar a votação",
      cancelBody: (username: string) =>
        `Encerrar a votação de punição contra @${username}? Ninguém será punido por esta proposta.`,
      cancelled: "Votação encerrada.",
      cancelError: "Não foi possível encerrar a votação.",
      proposedBy: (username: string) => `Proposta de @${username}`,
    },
    admin: {
      adminsTitle: "Administradores",
      adminsEmpty: "Nenhum administrador além de você.",
      adminsAddLabel: "Username do novo admin",
      adminsAddPlaceholder: "ex.: ana-silva",
      adminsAdd: "Promover a admin",
      adminsPromoted: (username: string) => `@${username} agora é admin.`,
      adminsRevokeError: "Não foi possível atualizar o papel de admin.",
      adminsRevoke: "Remover admin",
      adminsRevokeTitle: "Remover administrador",
      adminsRevokeBody: (username: string) =>
        `Remover @${username} do papel de administrador? A pessoa perde o acesso administrativo.`,
      applicationsTitle: "Candidaturas a moderador",
      applicationsEmpty: "Nenhuma candidatura pendente.",
      applicant: "Candidato",
      motivation: "Motivação",
      experience: "Experiência",
      availability: "Disponibilidade",
      note: "Observação para o candidato (obrigatória ao recusar)",
      notePlaceholder: "Explique a decisão...",
      approve: "Aprovar",
      reject: "Recusar",
      approved: "Candidatura aprovada.",
      rejected: "Candidatura recusada.",
      decisionError: "Não foi possível registrar a decisão.",
      addModeratorTitle: "Adicionar moderador",
      addModeratorDescription:
        "Busque pelo nome ou @username: a pessoa entra direto como moderador, sem candidatura.",
      addModerator: "Adicionar",
      addModeratorError: "Não foi possível adicionar o moderador.",
      moderatorAdded: (username: string) => `@${username} agora é moderador.`,
      moderatorsTitle: "Moderadores ativos",
      moderatorsEmpty: "Nenhum moderador ativo.",
      revoke: "Remover",
      revokeTitle: "Remover moderador",
      revokeBody: (username: string) =>
        `Remover @${username} do time de moderação? A pessoa perde o acesso ao painel.`,
      revoked: "Moderador removido.",
      revokeError: "Não foi possível remover o moderador.",
      sanctionTitle: "Punir um usuário",
      sanctionDescription:
        "Restrição tira o direito de publicar e comentar; banimento derruba as sessões e impede um novo login. A punição fica registrada e o usuário pode recorrer.",
      username: "Nome ou @username",
      usernamePlaceholder: "Busque pelo nome ou @username",
      type: "Tipo de punição",
      restriction: "Restrição (não publica nem comenta)",
      ban: "Banimento (derruba a sessão)",
      reason: "Motivo",
      reasonPlaceholder: "Descreva o que aconteceu e por que a punição é necessária.",
      apply: "Aplicar punição",
      confirmTitle: "Confirmar punição",
      confirmBody: (username: string, type: "RESTRICTION" | "BAN") =>
        `Aplicar ${type === "BAN" ? "banimento" : "restrição"} em @${username}? A ação fica registrada.`,
      done: (username: string, type: "RESTRICTION" | "BAN") =>
        `@${username} punido com ${type === "BAN" ? "banimento" : "restrição"}.`,
      error: "Não foi possível aplicar a punição.",
    },
    direct: {
      title: "Ações diretas de administração",
      description: (alvo: string) =>
        `Decisões de administrador sobre ${alvo}, sem votação: a advertência fica no histórico da conta; o banimento derruba as sessões e impede novo login; remoção de publicação não depende de denúncia.`,
      reasonLabel: "Motivo (mínimo 10 caracteres)",
      reasonPlaceholder: "Explique o motivo com pelo menos 10 caracteres.",
      reasonTooShort: "O motivo precisa de pelo menos 10 caracteres.",
      warn: "Advertir",
      ban: "Banir",
      banPermanent: "Banir permanentemente",
      confirmTitle: "Confirmar ação",
      confirmWarn: (alvo: string) =>
        `Registrar advertência em ${alvo}? A pessoa é avisada e vê a advertência no histórico da conta.`,
      confirmBan: (alvo: string) =>
        `Banir ${alvo}? As sessões caem na hora e a conta não consegue entrar de novo.`,
      confirmBanPermanent: (alvo: string) =>
        `Banir ${alvo} PERMANENTEMENTE, sem caminho de recurso? As sessões caem e a conta não volta.`,
      confirmReason: (motivo: string) => `Motivo registrado: “${motivo}”.`,
      confirm: "Confirmar",
      cancel: "Cancelar",
      warnDone: (ativas: number) =>
        ativas === 1
          ? "Advertência registrada: a conta tem 1 advertência ativa."
          : `Advertência registrada: a conta tem ${ativas} advertências ativas.`,
      warnError: "Não foi possível advertir (motivo de 10 a 2000 caracteres).",
      banDone: "Banimento aplicado: sessões derrubadas e login bloqueado.",
      banPermanentDone: "Banimento permanente aplicado: sessões derrubadas e login bloqueado.",
      banError: "Não foi possível banir a conta.",
      activeWarnings: (n: number) => `${n} advertência(s) ativa(s) nesta conta.`,
      historyTitle: "Histórico administrativo",
      historyEmpty: "Nenhuma advertência ou sanção registrada nesta conta.",
      kindWarning: "Advertência",
      active: "ativa",
      inactive: "inativa",
      rowKind: (kind: "WARNING" | "SANCTION", type: string) => {
        if (kind === "WARNING") return "Advertência";
        if (type === "RESTRICTION") return "Restrição";
        if (type === "SUSPENDED") return "Suspensão";
        if (type === "PERMABAN") return "Banimento permanente";
        return "Banimento";
      },
      historyWhen: (data: string) => data,
      historyWhenWithDue: (data: string, prazo: string) => `${data} · vira banimento em ${prazo}`,
      revoke: "Revogar advertência",
      revokeReasonLabel: "Motivo da revogação",
      revokeReasonPlaceholder: "Explique por que a advertência está sendo revista.",
      revokeConfirm: "Revogar",
      revokeDone: "Advertência revogada: sai do que conta para a escalada e fica no histórico.",
      revokeError: "Não foi possível revogar a advertência.",
      postRemove: "Remover publicação",
      postRemoveTitle: "Remover esta publicação (administração)",
      postRemoveBody:
        "A publicação sai do ar na hora, com motivo registrado e auditoria. O autor não é banido por esta ação.",
      postRemoveConfirm: "Remover",
      postRemoved: "Publicação removida.",
      postAlreadyOffline: "A publicação já estava fora do ar.",
      postNotFound: "Publicação não encontrada.",
      postError: "Não foi possível remover a publicação.",
    },
    penalties: {
      title: "Penalidades aplicadas",
      description:
        "Quem está penalizado agora. Remova uma penalidade aplicada por engano ou corrija o tipo e o motivo sem apagar o registro — a decisão fica registrada na conta de quem levou.",
      filterActive: "Ativas",
      filterRemoved: "Removidas",
      emptyActive: "Nenhuma conta penalizada agora.",
      emptyRemoved: "Nenhuma penalidade removida.",
      loadError: "Não foi possível carregar as penalidades.",
      removedAt: (date: string) => `Removida em ${date}`,
      createdAt: (date: string) => `Aplicada em ${date}`,
      typeRestriction: "Restrição",
      typeSuspended: "Suspensão",
      typeBan: "Banimento",
      typePermaban: "Banimento permanente",
      revoke: "Remover penalidade",
      edit: "Corrigir",
      revokeTitle: "Remover a penalidade",
      revokeBody: (username: string) =>
        `A conta de @${username} volta ao normal e a denúncia de origem é descartada. Se a penalidade era um banimento, o conteúdo que já saiu não volta.`,
      revokeReason: "Por que esta penalidade foi aplicada por engano?",
      revokeReasonPlaceholder: "Explique a correção (pelo menos 10 caracteres).",
      revoked: (username: string) => `Penalidade de @${username} removida.`,
      revokeError: "Não foi possível remover a penalidade.",
      editTitle: "Corrigir a penalidade",
      editBody: (username: string) =>
        `Ajustar a penalidade de @${username}. O registro é o mesmo: só o tipo e o motivo mudam.`,
      editType: "Tipo correto",
      editReason: "Motivo registrado",
      editReasonPlaceholder: "Descreva o motivo correto (pelo menos 10 caracteres).",
      save: "Salvar correção",
      edited: (username: string) => `Penalidade de @${username} corrigida.`,
      editError: "Não foi possível corrigir a penalidade.",
      reasonRequired: "Explique em pelo menos 10 caracteres.",
      cancel: "Cancelar",
      pending: "Salvando…",
    },
  },

  empresas: {
    seoTitle: "Empresas · Énóis",
    title: "Empresas",
    subtitle: "Quem está contratando na rede — a partir das vagas publicadas e agregadas.",
    searchPlaceholder: "Buscar empresa...",
    jobsCount: (n: number) => (n === 1 ? "1 vaga aberta" : `${n} vagas abertas`),
    empty: "Nenhuma empresa encontrada.",
  },
  /** Diálogo global de regularização da data de nascimento (ECA Digital). */
  /** Diálogo global de regularização da data de nascimento (ECA Digital). */
  ageGate: {
    saved: "Data de nascimento registrada. Você já pode publicar.",
    savedMinor:
      "Data registrada. Agora falta a autorização de um responsável para liberar a conta.",
    error: "Não foi possível salvar a data. Tente de novo.",
  },
  /** Aviso da plataforma publicado por um admin (faixa e/ou popup). */
  notices: {
    close: "Fechar aviso",
    closeButton: "Entendi",
    dialogDescription: "Aviso publicado pela equipe do Énóis.",
    publishedOn: (raw: string | undefined) => {
      if (!raw) return "";
      const at = new Date(raw);
      if (Number.isNaN(at.getTime())) return "";
      return `Publicado em ${at.toLocaleString("pt-BR", {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      })}.`;
    },
  },
  /** Canais privados por tema dentro das comunidades. */
  communityChannels: {
    title: "Canais privados",
    created: "Canal criado.",
    error: "Não foi possível criar o canal. Tente de novo.",
  },
  /** Página de um canal privado. */
  channelPage: {
    back: "Voltar para a comunidade",
    composerPlaceholder: "Escreva para este canal...",
    publish: "Publicar no canal",
    publishing: "Publicando...",
    empty: "Nada por aqui ainda. Comece a conversa.",
    private: "Este canal é privado: só membros da comunidade podem ler e publicar.",
    notMember: "Entre na comunidade para acessar este canal.",
    enter: "Entrar na comunidade",
    error: "Não foi possível carregar o canal.",
  },
  /** A página do grupo: o caminho de volta para a lista, no topo (#1229). */
  groupPage: {
    back: "Voltar para os grupos",
  },
  /** Área do responsável legal (ECA Digital). */
  guardian: {
    title: "Supervisão parental",
    subtitle: "Autorize ou acompanhe o uso do Énóis por um adolescente sob sua responsabilidade.",
    loginRequired:
      "Entre com a sua conta de adulto para responder ao convite e acompanhar os perfis supervisionados.",
    accepted:
      "Autorização registrada. A conta do adolescente já pode publicar, comentar e enviar mensagens.",
    rejected: "Convite recusado. A conta do adolescente continua somente leitura.",
    inviteTitle: "Pedido de autorização",
    inviteBody:
      "Um adolescente indicou você como responsável legal no Énóis. Aceitar autoriza o uso da rede por ele, com as proteções para menores de 18 anos.",
    bullet1: "Você pode revogar a autorização a qualquer momento.",
    bullet2: "Você não recebe acesso às conversas privadas nem à senha do adolescente.",
    bullet3: "A data de nascimento dele não fica pública.",
    accept: "Autorizar uso",
    reject: "Recusar",
    mineTitle: "Perfis que eu supervisiono",
    loading: "Carregando...",
    none: "Nenhum perfil supervisionado por esta conta.",
    since: (date: string) => `autorizado em ${date}`,
    revoke: "Revogar",
    revoked: "Autorização revogada. A conta voltou ao modo somente leitura.",
    error: "Não foi possível concluir agora. Tente de novo.",
    footer:
      "A autorização parental é registrada com data e versão dos termos. O Énóis não trata a declaração de idade como verificação oficial.",
  },
  /** Supervisão parental: menor sem responsável autorizado (ECA Digital). */
  parentalGate: {
    sent: "Convite enviado ao seu responsável.",
    emailFailed: "Não conseguimos enviar o e-mail agora. Tente novamente em instantes.",
    error: "Não foi possível enviar o convite. Tente de novo.",
  },

  frameShop: {
    title: "Carteira & estilo",
    subtitle: "Suas faíscas, suas escolhas.",
    walletTab: "Carteira",
    storeTab: "Loja",
    ownedTab: "Meus itens",
    /** A aba dos itens: o que está em uso no topo e, abaixo, tudo o que já foi comprado. */
    myItems: {
      activeTitle: "Ativos no perfil",
      activeHint: "O que está aparecendo agora no seu perfil.",
      ownedTitle: "Seus itens",
      restTitle: "Disponíveis para equipar",
      empty: "Nada comprado ainda. O que você comprar na loja aparece aqui.",
      emptyCta: "Ir para a loja",
      loadError: "Não foi possível carregar os seus itens.",
      retry: "Tentar de novo",
      equip: "Equipar",
      unequip: "Tirar",
      allFilter: "Todos",
      filterLabel: "Filtrar itens por categoria",
      equippedBadge: "Equipado",
      ownedBadge: "Seu",
      summary: (owned: number, equipped: number) =>
        `${owned} ${owned === 1 ? "item seu" : "itens seus"} · ${equipped} ${equipped === 1 ? "equipado" : "equipados"} no perfil`,
      kinds: {
        FRAME: "Molduras",
        BADGE: "Emblemas",
        CARD_THEME: "Temas do cartão",
        NAME_STYLE: "Nomes",
        NAMEPLATE: "Placas",
        BANNER: "Banners",
        PROFILE_EFFECT: "Efeitos",
        GARDEN: "Jardins",
      } as Record<string, string>,
    },
    walletSummary: {
      credits: "Entradas",
      debits: "Saídas",
      rewards: "Recompensas",
      purchases: "Compras",
      purchasedCount: (count: number) => `${count} ${count === 1 ? "compra" : "compras"}`,
      transactions: "Movimentações",
      filterLabel: "Filtrar extrato",
      filters: {
        ALL: "Todas",
        IN: "Entradas",
        OUT: "Saídas",
        REWARDS: "Recompensas",
        PURCHASES: "Compras",
      } as Record<string, string>,
      filteredEmpty: "Nenhuma movimentação neste filtro.",
    },
    store: {
      sectionsLabel: "Seções da loja",
      kinds: {
        CARD_THEME: "Temas",
        FRAME: "Molduras",
        BADGE: "Emblemas",
        NAME_STYLE: "Nomes",
        NAMEPLATE: "Placas",
        BANNER: "Banners",
        PROFILE_EFFECT: "Efeitos",
        GARDEN: "Jardins",
      } as Record<string, string>,
      destaques: "Destaques",
      looks: "Looks prontos",
      colecoes: "Coleções",
      todas: "Todas as customizações",
      novidades: "Novidades",
      destaquesDescription:
        "Uma visão rápida do que está disponível agora. Escolha uma seção para explorar com calma.",
      featuredLooks: "Looks em destaque",
      featuredItems: "Itens em destaque",
      featuredCollections: "Coleções em destaque",
      seeAllLooks: "Ver todos os looks",
      seeAllItems: "Explorar todas as customizações",
      seeAllCollections: "Ver coleções",
      collectionsTitle: "Coleções",
      collectionsDescription: "Explore cada coleção, veja o progresso e descubra os looks prontos.",
      collectionEmpty: "Nenhuma coleção disponível agora.",
      collectionViewItems: "Ver itens",
      collectionViewLooks: "Ver looks",
      collectionPieces: (count: number) => `${count} ${count === 1 ? "peça" : "peças"}`,
      collectionOwned: (owned: number, total: number) => `${owned} de ${total} seus`,
      looksCount: (count: number) => `${count} ${count === 1 ? "look" : "looks"}`,
      completedCollections: (done: number, total: number) =>
        `${done} de ${total} ${total === 1 ? "coleção completa" : "coleções completas"}`,
      looksFilterLabel: "Filtrar looks por coleção",
      allCollections: "Todas as coleções",
      classics: "Clássicos",
      filters: {
        collection: "Coleção",
        category: "Categoria",
        sort: "Ordenar por",
        all: "Tudo",
        clear: "Limpar filtros",
        active: (count: number) => `${count} ${count === 1 ? "filtro ativo" : "filtros ativos"}`,
        sorts: {
          relevance: "Relevância",
          name: "Nome (A-Z)",
          "price-asc": "Menor preço",
          "price-desc": "Maior preço",
          newest: "Novidades",
        } as Record<string, string>,
      },
      product: {
        details: "Ver detalhes",
        viewDetails: (name: string) => `Ver detalhes de ${name}`,
        closeDetails: "Fechar",
        category: "Categoria",
        collection: "Coleção",
        price: "Preço",
        state: "Estado",
        status: {
          available: "Disponível para compra",
          owned: "Já adquirido",
          equipped: "Equipado",
          unavailable: "Indisponível",
          reward: "Prêmio de evento",
          free: "Grátis",
        } as Record<string, string>,
        tryOn: "Provar no perfil",
        stopTrying: "Parar de provar",
        buy: "Comprar",
        equip: "Equipar",
        unequip: "Tirar",
        owned: "Seu",
        equipped: "Equipado",
        unavailable: "Indisponível",
        reward: "Prêmio de evento",
        previewUnavailable: "Prévia visual indisponível para este item.",
        collectionFallback: "Avulso",
        composition: "Composição do look",
        components: "Peças incluídas",
        ownedPieces: (owned: number, total: number) =>
          `${owned} de ${total} ${total === 1 ? "peça já é sua" : "peças já são suas"}`,
        missingPieces: (count: number) =>
          `${count} ${count === 1 ? "peça faltando" : "peças faltando"}`,
        totalCost: "Custo total do look",
        economy: (value: string) => `Economia de ${value} em relação a comprar as peças separadas.`,
        buyLook: (price: string) => `Comprar look por ${price}`,
        buyWithPrice: (price: string) => `Comprar · ${price}`,
        separatePiecesCost: (value: string) => `Peças avulsas: ${value}`,
        lookOwned: "Todas as peças já são suas.",
        lookPreview: "Prévia do look",
        previewLabel: "Prévia do seu perfil",
      },
      purchase: {
        title: "Confirmar compra",
        product: "Produto",
        price: "Preço",
        balance: "Saldo disponível",
        after: "Saldo após a compra",
        insufficient: "Faíscas insuficientes para esta compra.",
        confirm: "Confirmar compra",
        cancel: "Cancelar",
        pending: "Comprando...",
      },
      tryOn: {
        memberList: "Na lista de membros",
        replay: "Rever efeito",
        reset: "Tirar o que estou provando",
        notTrying: "Você está vendo o que já equipou. Escolha um item ou look para provar.",
        trying: (names: string) => `Provando: ${names}. Nada foi comprado.`,
        tryingLook: (title: string) => `Provando o look ${title}. Nada foi comprado.`,
      },
    },
  },

  /** Seasonal cosmetics: shop actions, status bubble, profile popover and the Saci events. */
  cosmetics: {
    bought: "Item comprado. Agora é só equipar.",
    lookBought: "Look comprado e vestido no seu perfil.",
    lookEquipped: "Look vestido no seu perfil.",
    lookUnequipped: "Look guardado. As peças continuam suas.",
    /** O card do look pronto: o clique veste, e o próximo clique guarda. */
    equipLook: (title: string) => `Vestir o meu look ${title}`,
    unequipLook: (title: string) => `Tirar o look ${title} do meu perfil`,
    lookWearing: "Vestindo",
    lookWear: "Vestir",
    equipped: "Item equipado no seu perfil.",
    unequipped: "Item guardado. Ele continua seu.",
    /** Peças de um look prontas para comprar uma a uma, agrupadas pelo tipo do item. */
    lookPieces: (count: number) => `${count} ${count === 1 ? "peça" : "peças"}`,
    lookPiecesHint: "Cada peça é vendida separada: compre só a que falta e monte o seu jeito.",
    /** O botão mostra só a faísca e o preço; quem lê em voz alta ouve a peça e o valor. */
    buyPiece: (name: string, price: string) => `Comprar ${name} por ${price}`,
    /** Loja: a aba que abre em todas as coleções da temporada, para nada dela ficar escondido. */
    shop: {
      allTab: "Todas as coleções",
      allTitle: "Todas as customizações",
      allDescription:
        "Molduras, emblemas, temas do cartão, nomes, placas, banners, efeitos e jardins das coleções da temporada, com os clássicos e os essenciais. Cada coleção aparece na época certa e sai quando a data passa.",
    },
    /** Shop banner name while the catalog is not at hand. */
    equippedBannerFallback: "equipado",
    /** One message per API error code of the shop, the status and the events. */
    errors: {
      ITEM_NOT_FOUND: "Esse item não existe mais na loja.",
      ALREADY_OWNED: "Você já tem tudo isso.",
      OUT_OF_SEASON: "Esse item está fora da temporada. Ele volta na próxima.",
      NOT_FOR_SALE: "Esse item é prêmio de evento e não está à venda.",
      INSUFFICIENT_SPARKS: "Você não tem faíscas suficientes para essa compra.",
      MAX_BADGES: "Você já mostra 5 emblemas. Guarde um antes de equipar outro.",
      NOT_OWNED: "Esse item ainda não é seu.",
      INVALID_STATUS_ICON: "Esse ícone não está disponível para você.",
      FIELD_TOO_LONG: "O status pode ter no máximo 60 caracteres.",
      ALREADY_CHOSEN: "Você já escolheu um time.",
      EVENT_CLOSED: "O evento já terminou.",
      INVALID_CHOICE: "Escolha o time do Saci ou o do Halloween.",
      SPOT_NOT_FOUND: "Esse esconderijo não existe.",
    } as Record<string, string>,
    genericError: "Não foi possível concluir agora. Tente de novo.",
    status: {
      action: "Status",
      title: "Seu status",
      description: "Um recado curto que aparece no seu cartão de perfil.",
      textLabel: "Texto",
      placeholder: "Procurando minha carapuça",
      iconLabel: "Ícone",
      noIcon: "Sem ícone",
      freeIcons: {
        cafe: "Café",
        estrela: "Estrela",
        coracao: "Coração",
        chip: "Chip",
      } as Record<string, string>,
      saved: "Status atualizado.",
    },
    peek: {
      open: (name: string) => `Abrir o cartão de ${name}`,
      loadError: "Não foi possível carregar este perfil.",
      retry: "Tentar de novo",
    },
    eventLoadError: "Não foi possível carregar o evento.",
    duelBannerDismiss: "Fechar o duelo",
    duelChosen: "Você entrou no time! O emblema já está no seu perfil.",
    huntFound: (found: number, total: number) => `Você achou o Saci! ${found} de ${total}.`,
    huntCompleted: "Você achou os 7 Sacis! O emblema Achei o Saci já é seu.",
  },

  /** Gerenciar serviços: publicar, editar e remover a própria oferta (#358). */
  services: {
    mine: {
      newTitle: "Publicar serviço",
      editTitle: "Editar serviço",
      publish: "Publicar",
      save: "Salvar",
      saving: "Salvando…",
      published: "Serviço publicado.",
      saved: "Serviço atualizado.",
      saveFailed: "Não foi possível salvar o serviço.",
      edit: "Editar",
      remove: "Remover",
      removing: "Removendo…",
      removed: "Serviço removido da vitrine.",
      removeFailed: "Não foi possível remover o serviço.",
      removeBlocked: "Há um contrato em andamento com este preço — finalize antes de mudar.",
      priceLocked: "Há um contrato em andamento com este preço — finalize antes de mudar.",
      removedHint: "Fora da vitrine",
      removeTitle: "Remover serviço",
      removeBody: (title: string) =>
        `"${title}" sai da vitrine. Os contratos já abertos continuam valendo, e você pode editar e publicar de novo depois.`,
      removeCancel: "Cancelar",
    },
  },

  wallet: {
    seoTitle: "Carteira · Énóis",
    back: "Voltar",
    title: "Faíscas",
    chaveLabel: "Sua chave",
    pay: "Pagar",
    payTitle: "Pagar com faíscas",
    toLabel: "Chave de destino (username)",
    toPlaceholder: "ex.: mari-silva",
    amountLabel: "Quantidade de faíscas",
    messageLabel: "Mensagem (opcional)",
    messagePlaceholder: "Por que você está enviando?",
    irreversible:
      "A transferência é instantânea e não tem reversão — confira o nome e o valor com calma. A taxa aparece antes de confirmar.",
    confirm: "Confirmar transferência",
    sent: "Faíscas enviadas!",
    transferError: "Não foi possível transferir. Confira a chave e o saldo.",
    insufficientSparks: "Você não tem faíscas suficientes para esse valor.",
    recipientNotFound: "Não encontramos esse username. Confira a chave de destino.",
    selfTransfer: "Você não pode transferir faíscas para você mesmo.",
    history: "Extrato",
    notice:
      "A faísca existe só dentro do Énóis: circula entre pessoas e vale nos marketplaces da plataforma. Transferências são instantâneas e sem reversão.",
    historyEmpty: "Sem movimentações ainda. A faísca circula quando a comunidade circula.",
    /**
     * A explicação do decimal. Sem ela, "101 faíscas 830 fagulhas" é só um número comprido: a
     * pessoa precisa saber que a parte depois da faísca é uma unidade menor, e não um erro.
     */
    fagulhasExplained:
      "Uma faísca se divide em 1.000 fagulhas, como o real se divide em centavos. Por isso o saldo aparece em duas partes: as faíscas inteiras e as fagulhas que sobram.",
    fagulhasExample: "Exemplo: 101 faíscas 830 fagulhas é o mesmo que 101,83 faíscas.",
    economy: {
      rbuToday: "Você já recebeu a renda básica de hoje.",
      rbuPending: "A renda básica de hoje ainda vai cair.",
      rbuErrors: {
        INSUFFICIENT:
          "O orçamento do dia não cobriu todos. Falta fica registrada e o valor será pago assim que houver orçamento.",
        RUNNING: "O pagamento do dia está em andamento. Tente de novo em instantes.",
      },
      rbuNotice:
        "Direito de toda pessoa verificada, todos os dias, mesmo quem não entrou. A data é a de São Paulo.",
      rbuReceivedOn: (dia: string) => `Crédito de ${dia}, só uma vez por dia.`,
      rbuValues: (valorMf: number) =>
        `Valor fixo de ${formatFaisca(valorMf)} por dia, igual para todo mundo e sem desconto quando entram mais pessoas. Pago mesmo a quem não entrou no dia.`,
      rpaContribution: (domain: string) => `Contribuição · ${domain}`,
      rpaPaid: "Recebido",
      rpaRejected: "Não pago",
      rpaCycles: "Histórico por ciclo",
      rpaLoadError: "Não foi possível carregar suas contribuições agora.",
      rpaRetry: "Tentar de novo",
      rpaValues:
        "Valores fixos em faíscas, decididos antes do ciclo: a cotação não muda o que foi pago.",
      /**
       * A renda básica não é um número fixo: o valor do dia sai do cofre e da cotação. As telas
       * mostram a conta inteira, para a pessoa não achar que o valor mudou "do nada".
       */
      rbu: {
        comoEChamado: "Como o valor é calculado",
        dinamico: "Calculado pelo cofre e pela cotação",
        manual: "Valor definido pela administração",
        valorManualAviso:
          "Neste momento a administração fixou um valor por dia. O cálculo do cofre e da cotação volta assim que ela devolver o controle.",
        lastro: "Cálculo do valor do dia",
        lastroDisponivel: "Lastro disponível (cofre)",
        reservaOperacional: "Reserva operacional",
        horizonteLabel: "Horizonte",
        baseElegivelLabel: "Base elegível",
        horizonte: (dias: number) => `${dias} dias`,
        baseElegivel: (pessoas: number) => `${pessoas.toLocaleString("pt-BR")} pessoa(s)`,
        tetoPorPessoa: "Teto por pessoa pelo lastro",
        ajustePorCotacao: "Depois do ajuste pela cotação",
        cotacaoLabel: "Cotação da faísca",
        valorAnterior: "Valor anterior",
        valorCalculado: "Valor calculado",
        valorDiario: "Valor do dia",
        limitadoPelaVariacao: "Limitado à variação máxima de um dia para o outro.",
        limitadoPeloTeto: "No teto da faixa, mesmo que o lastro permita mais.",
        limitadoPeloPiso: "No piso da faixa: o lastro não cobre mais que isso por pessoa.",
        semLastro: "Sem lastro no cofre: o dia não tem de onde pagar.",
        tendencia: {
          MAIS_VALIOSA:
            "A faísca está acima da referência: o valor não sobe, só o que paga em faíscas pode descer.",
          MENOS_VALIOSA:
            "A faísca está abaixo da referência: o valor sobe para o direito comprar o mesmo.",
          REFERENCIA: "A faísca está na referência de R$ 0,01.",
        } as Record<string, string>,
        proximoPagamento: (dia: string) => `Próximo pagamento: ${dia}`,
        /**
         * O piso e o teto vêm do servidor (a faixa é configuração). Sem os números na tela, o
         * admin não sabe por que o valor parou de mexer.
         */
        limitacao: {
          PISO: "No piso",
          TETO: "No teto",
          VARIACAO: "Limitado pela variação",
          LASTRO: "Sem lastro",
        } as Record<string, string>,
        motivosTitle: "Quem recebeu e quem não recebeu hoje",
        motivos: {
          ELIGIBLE: "Elegíveis (receberam)",
          ACCOUNT_TOO_NEW: "Conta mais nova que a idade mínima",
          INACTIVE: "Sem login no dia",
          IDENTITY_UNVERIFIED: "Identidade ainda não verificada",
          CREATED_DURING_PERIOD: "Conta criada durante o período",
          SUSPENDED: "Suspensa (recebe de novo quando volta)",
          BANNED: "Banida",
          DELETED: "Excluída",
        } as Record<string, string>,
        conferenciaTitle: "Conferência do mês com o ledger",
        conferenciaOk: (mes: string) => `Fechada em ${mes}: os dois lados batem.`,
        conferenciaDivergencia: (mes: string) =>
          `Divergência em ${mes}: vale conferir antes de confiar no total do mês.`,
        conferenciaVazia: (mes: string) =>
          `Ainda não conferida em ${mes} (a conferência roda todo domingo).`,
        coerente: "Bate",
        divergente: "Não bate",
        creditos: "Créditos",
        lancamentos: "Lançamentos no ledger",
        painelTitle: "Orçamento, cofre e projeções",
        orcamento: "Orçamento do mês",
        comprometido: "Comprometido",
        disponivel: "Disponível",
        projecaoMensal: "Projeção do mês",
        projecaoAnual: "Projeção do ano",
        cofre: "Cofre (tesouraria)",
        reservaRbu: "Reserva do RBU",
        criteriosTitle: "Como cada contribuição é avaliada",
        receiveRight:
          "Toda pessoa com conta verificada que entra no Énóis no dia recebe este valor; quem não loga não ganha o dia.",
        receiveRightDynamic:
          "O valor do dia sai do cofre da plataforma e da cotação da faísca: quando a faísca vale menos, o direito paga mais faíscas para continuar valendo o mesmo. Só recebe quem loga no dia.",
      },
    },
    kind: {
      AIRDROP: "Distribuição inicial",
      GENESIS_TREASURY: "Gênese",
      TRANSFER_OUT: "Transferência enviada",
      TRANSFER_IN: "Transferência recebida",
      REWARD: "Recompensa",
      PURCHASE: "Compra",
      SPARK_PURCHASE: "Compra de faíscas",
      SALE: "Venda",
      REFUND: "Reembolso",
      ADJUSTMENT: "Ajuste",
    } as Record<string, string>,
  },

  empresa: {
    editPanel: {
      title: "Editar empresa",
      saved: "Página atualizada!",
      error: "Não foi possível salvar a empresa.",
      uploadError: "O upload da imagem falhou.",
      memberAdded: "Membro adicionado!",
      memberError: "Não foi possível adicionar o membro.",
    },
    seoTitle: (name: string) => `${name} · Énóis`,
    notFound: "Não encontramos esta página de empresa.",
    someone: "Alguém",
    sizeOptions: {
      "1-10": "1 a 10 pessoas",
      "11-50": "11 a 50 pessoas",
      "51-200": "51 a 200 pessoas",
      "201-500": "201 a 500 pessoas",
      "500+": "Mais de 500 pessoas",
    } as Record<string, string>,
    roles: {
      OWNER: "Dono",
      ADMIN: "Admin",
      EDITOR: "Editor",
      RECRUITER: "Recrutador",
    },
    checklist: {
      logo: "Adicionar o logo",
      cover: "Adicionar uma capa",
      about: "Contar o que a empresa faz",
      website: "Informar o site",
      project: "Publicar o primeiro microprojeto",
    },
    created: "Página criada!",
    createError: "Não foi possível criar a página. Confira os dados e tente de novo.",
    published: "Microprojeto publicado!",
    projectManagement: {
      title: "Gerenciar microprojetos",
      hint: "Só é possível editar ou remover projetos abertos sem candidaturas, para preservar os acordos com profissionais.",
      edit: "Editar",
      remove: "Remover",
      editTitle: "Editar microprojeto",
      editHint: "Atualize os detalhes do microprojeto.",
      name: "Título",
      problem: "Problema",
      scope: "Escopo (opcional)",
      deliverables: "Entregáveis",
      acceptance: "Critérios de aceite",
      budget: "Orçamento (opcional)",
      deadline: "Prazo (opcional)",
      save: "Salvar alterações",
      cancel: "Cancelar",
      confirmTitle: "Remover microprojeto?",
      confirmHint: "O microprojeto deixará de aparecer na página e no catálogo.",
      saved: "Microprojeto atualizado!",
      removed: "Microprojeto removido!",
      error:
        "Não foi possível concluir. Confira os dados e atualize a página para verificar se há candidaturas.",
    },
    projectError: "Não foi possível publicar. Revise os campos.",
    applySent: "Proposta enviada! A conversa com a empresa já está em Mensagens.",
    applyError: "Não foi possível enviar. Tente de novo.",
    selected: "Proposta escolhida. Avisamos a pessoa.",
    selectError: "Não foi possível escolher esta proposta. Tente de novo.",
    completed: "Microprojeto concluído!",
    completeError: "Não foi possível concluir. Tente de novo.",
    followError: "Não foi possível atualizar. Tente de novo.",
    report: "Denunciar página",
    reportHint:
      "Conte o que há de errado nesta página. A denúncia vai para a moderação e pode levar à remoção dela.",
  },

  guidelines: {
    seoTitle: "Diretrizes da comunidade · Énóis",
    seoDescription:
      "As regras do Énóis: o que é bem-vindo, o que não é tolerado, como funcionam as denúncias e as consequências.",
    title: "Diretrizes da comunidade",
    intro:
      "O Énóis é uma rede humana. O objetivo destas diretrizes é manter um ambiente onde as pessoas constroem reputação de forma honesta e se tratam com respeito.",
    welcomeTitle: "O que é bem-vindo",
    welcome: [
      "Conteúdo de qualquer área: o que você sabe, o que procura e o que quer construir com gente que te entende.",
      "Opiniões e debate, inclusive críticas fortes, desde que sobre ideias, empresas e trabalho, e não contra a pessoa.",
      "Publicação honesta sobre quem você é e o que faz.",
    ],
    zeroToleranceTitle: "Zero tolerância",
    zeroToleranceIntro:
      "Os itens abaixo levam à remoção imediata do conteúdo e, quando confirmados, ao banimento da conta — sem aviso prévio:",
    zeroTolerance: [
      "Racismo, homofobia, transfobia, intolerância religiosa, xenofobia ou qualquer forma de discriminação.",
      "Assédio, ameaça ou incitação à violência contra uma pessoa ou grupo.",
      "Golpes, fraudes e esquemas financeiros que prejudiquem outras pessoas.",
      "Nudez, pornografia e conteúdo sexual explícito, inclusive quando a imagem é o conteúdo e o texto não diz nada.",
      "Conteúdo ilegal, exploração ou sexualização de menores.",
    ],
    notWelcomeTitle: "O que não é bem-vindo",
    notWelcome: [
      "Discurso de ódio disfarçado de opinião e ataque pessoal em vez de crítica ao trabalho.",
      "Spam, publicidade não solicitada, correntes e engajamento artificial.",
      "Conteúdo falso ou enganoso, inclusive vagas falsas e avaliações compradas.",
      "Conteúdo gerado por IA publicado como se fosse sua experiência real, sem identificação.",
      "Exposição de dados pessoais de terceiros (doxxing).",
    ],
    reportsTitle: "Como funcionam as denúncias",
    reports: [
      "Qualquer pessoa pode denunciar conteúdo direto no botão denunciar. A denúncia chega ao time de moderação e ao suporte.",
      "Um sistema automatizado faz a pré-triagem para acelerar a análise, mas quem decide é sempre uma pessoa do time.",
      "Você acompanha o estado das suas denúncias em Minhas denúncias, no menu da conta.",
      "Denúncia falsa e repetida, feita para prejudicar alguém, também é violação.",
    ],
    callsTitle: "Chamadas e salas abertas (Tamo junto)",
    callsIntro:
      "As chamadas entre pessoas e as salas abertas de comunidade (grupos, tópicos e eventos) seguem as mesmas regras de respeito do resto da rede — e o que vale na fala e na imagem ao vivo vale tanto quanto no texto.",
    calls: [
      "Respeite o consentimento: ninguém é obrigado a manter a câmera ou o microfone ligados, e quem pedir para encerrar a conversa, encerrou.",
      "É proibido assediar, ameaçar, expor, humilhar, exibir conteúdo íntimo sem consentimento ou usar a chamada para qualquer fim ilegal.",
      "Não grave, fotografe ou redistribua a fala ou a imagem de outra pessoa sem autorização dela — dentro ou fora da plataforma.",
      "Em salas abertas, você está falando com pessoas reais que estão ao vivo: como em qualquer espaço público da rede, o comportamento responsável é esperado de todo mundo.",
    ],
    callReportsTitle: "Denúncias em chamadas",
    callReports: [
      "Você pode denunciar outra pessoa da chamada pelo próprio app. No momento da denúncia, o app captura automaticamente uma imagem estática da tela da chamada (os vídeos visíveis no momento) e envia essa imagem junto com o seu relato — não é feita gravação de áudio ou de vídeo.",
      "A imagem vai com a denúncia para o time de moderação. Um sistema automatizado pode usar essa imagem para orientar a análise, mas nenhuma penalidade por denúncia de chamada é aplicada sem que uma pessoa do time examine o caso.",
      "Uma denúncia não garante que haja imagem armazenada para análise: a captura depende do momento do app e nem todo caso terá prova visual disponível.",
      "Denúncia feita de má-fé, para prejudicar alguém sem motivo real, também é violação destas diretrizes.",
    ],
    callReportsLimit:
      "A captura de tela é feita no momento da denúncia, sem aviso para as outras pessoas da chamada, e a pessoa denunciada não é avisada de que a denúncia foi aberta contra ela. Quem decide sobre penalidades é sempre uma pessoa do time de moderação, e a decisão pode ser revista por outra pessoa do time.",
    supervisionTitle: "Contas de 16 e 17 anos",
    supervisionIntro:
      "A idade mínima para criar conta no Énóis é 16 anos. Quem tem 16 ou 17 anos entra como conta de menor supervisionado.",
    supervision: [
      "De 16 a 17 anos, a conta não publica, não comenta, não envia mensagens e não entra em chamadas até que um responsável legal — pessoa maior de 18 anos, com conta própria na plataforma — autorize o uso.",
      "A autorização pode ser revogada a qualquer momento pelo responsável, e a conta volta ao estado anterior (sem publicar, comentar, enviar mensagens nem entrar em chamadas). Ao completar 18 anos, a exigência de supervisão termina sozinha.",
      "A data de nascimento é declarada por você e não é tratada como verificação oficial. As proteções da faixa etária valem a partir dela mesmo assim: declarar idade falsa para escapar da supervisão é violação destas diretrizes e pode levar ao encerramento da conta.",
      "Contas com data de nascimento que indique menos de 16 anos não são aceitas; identificadas por outro caminho, são encerradas com remoção dos dados pessoais.",
    ],
    penaltiesTitle: "Consequências",
    penalties: [
      "Primeira violação leve: remoção do conteúdo e aviso.",
      "Reincidência ou violação grave: perda de recursos (ex.: publicar, comentar) ou suspensão temporária.",
      "Zero tolerância (racismo, assédio, golpe): banimento permanente.",
    ],
    appealsTitle: "Recurso",
    appeals:
      "Se você acredita que uma medida foi aplicada por engano, fale com o suporte. Toda decisão pode ser revista por uma segunda pessoa do time. Quem recebeu uma penalidade pode recorrer pela página Minhas penalidades, no menu da conta.",
    addendaTitle: "Adendos para quem administra e modera",
    addendaIntro:
      "Estes adendos valem para as pessoas que exercem papéis de administração e moderação no Énóis. Eles deixam públicos os poderes, os limites e a conduta esperada de quem cuida da plataforma — e o que acontece quando esses limites são ultrapassados.",
    addenda: [
      {
        title: "Adendo I — Administradores da plataforma",
        content: `### Quem é administrador

Administrador é a pessoa com o papel de administração da plataforma — a conta marcada como administradora no Énóis. O papel é pessoal, não é transferível e não dá remuneração, sociedade ou vínculo de emprego. Um administrador promove ou revoga outro administrador pela plataforma, com registro. Administrar não é ser dono da comunidade: é cuidar da plataforma para que estas diretrizes e os Termos valham para todo mundo, inclusive para quem administra.

### Código de conduta

- Agir com integridade, imparcialidade e boa-fé, no interesse da comunidade, e não em benefício próprio ou de terceiros.
- Decidir com base em fatos, provas e nas regras publicadas — nunca em simpatia, inimizade, posição política ou retaliação.
- Declarar impedimento e passar o caso a outra pessoa quando o assunto envolver a si próprio, pessoa próxima ou interesse pessoal ou financeiro.
- Tratar todas as pessoas com o mesmo respeito, inclusive quem critica a plataforma ou a administração. Crítica não é infração.
- Guardar sigilo sobre denúncias, evidências, dados pessoais e informações de áreas restritas; usar esses dados só para a função.
- Não usar o cargo para constranger, perseguir, humilhar, obter vantagem, privilégio ou audiência.
- Não compartilhar a própria conta, credenciais ou sessão de administrador com ninguém.
- Não alterar documentos legais para favorecer a si próprio ou a terceiros, nem para validar ato praticado fora das regras.

### Contrato de administração da plataforma

- **O que autoriza:** o exercício dos poderes administrativos da plataforma, como decidir casos e recursos de contas e conteúdo, aplicar medidas administrativas diretas, aprovar e revogar moderadores, acompanhar filas de suporte e publicar versões dos documentos legais.
- **O que limita:** os Termos de Uso, estas Diretrizes, a lei e a finalidade de cada ferramenta. Nenhuma permissão do painel autoriza criar regra oculta, punir quem critica a administração ou usar dados privados fora do caso.
- **Como se comprova:** toda decisão que afeta conta, conteúdo ou recurso é registrada com motivo e fica em auditoria. O administrador não edita, apaga nem contorna registro de auditoria.
- **Como termina:** por pedido de saída, por revogação do papel por outro administrador, pelo encerramento da conta ou da plataforma. A saída não apaga os atos praticados nem as decisões válidas.
- **O que continua:** a pessoa responde pelos atos que praticou enquanto esteve no cargo, inclusive pelo uso indevido de dados ou de autoridade.

### Como agir

- Ouvir antes de decidir quando o caso permitir; na dúvida, buscar contexto ou passar o caso a outra pessoa do time.
- Aplicar a medida proporcional ao que foi comprovado, com motivo claro e em linguagem simples.
- Explicar a decisão à pessoa afetada sem ironia, deboche ou exposição pública.
- Não decidir no impulso nem em público para constranger; preferir o canal adequado e a conversa reservada.
- Não levar ataques pessoais para o lado pessoal e não responder a uma ofensa com punição.
- Dar o exemplo: quem administra também cumpre as Diretrizes e os Termos.
- Reconhecer o erro: decisão revisada ou revertida não é fraqueza — é parte do cuidado.

### Abuso do papel

Uso abusivo da administração sujeita a pessoa à remoção imediata da função e às sanções cabíveis na conta, sem prejuízo das medidas legais. Qualquer pessoa, inclusive outro membro da equipe, pode relatar abuso pelos canais de suporte; o relato será apreciado por quem não seja a pessoa denunciada sempre que houver outra pessoa no papel.`,
      },
      {
        title: "Adendo II — Moderadores",
        content: `### Quem é moderador

Moderador é a pessoa aprovada em candidatura ou designada por um administrador para ajudar a cuidar da comunidade. O papel é pessoal, voluntário, não é transferível e não dá remuneração, sociedade ou vínculo de emprego. A pessoa entra por candidatura aprovada ou designação de administrador e sai a pedido, por decisão de administrador ou pelo fim do papel, sempre com registro. Ser moderador não é ser superior a ninguém: é um trabalho de escuta, análise e cuidado.

### Código de conduta

- Analisar cada caso com imparcialidade, boa-fé e base nas provas e nas regras publicadas — não em simpatia, inimizade, posição política ou opinião sobre o estilo da pessoa.
- Abster-se de votar ou decidir quando o caso envolver a si próprio, pessoa próxima ou interesse pessoal, e comunicar o impedimento.
- Não combinar votos, trocar favores, pressionar outros moderadores nem usar o painel para retaliação.
- Guardar sigilo sobre denúncias, evidências, imagens de chamadas, dados pessoais e informações das filas restritas; usar isso só para analisar o caso.
- Não revelar quem denunciou, nem contatar a pessoa denunciada ou denunciante para constranger, negociar ou pressionar.
- Manter respeito com todas as pessoas, inclusive em público, sem usar o cargo para intimidar, ironizar ou constranger.
- Não usar o cargo para obter vantagem, privilégio, audiência ou benefício na plataforma.
- Relatar aos administradores ou pelos canais competentes qualquer abuso, falha ou violação de que tiver conhecimento, inclusive de outro membro da equipe.

### Contrato de moderação

- **O que autoriza:** analisar denúncias, revisar conteúdo em quarentena, acompanhar filas de suporte e de recursos e votar nas punições para as quais tiver permissão, conforme o papel configurado na plataforma.
- **O que limita:** os Termos de Uso, estas Diretrizes, a lei e o escopo de cada ferramenta. Moderador não representa a plataforma em juízo nem promete resultado em nome do Énóis.
- **Como se comprova:** o voto e o motivo ficam registrados quando o caso exige; as decisões podem ser revistas por administrador ou por outra pessoa do time.
- **Como termina:** por pedido de saída, por revogação por administrador, pela perda da conta ou pelo encerramento da plataforma. A saída não invalida, por si só, as decisões tomadas de boa-fé enquanto o papel estava ativo.
- **O que continua:** a pessoa responde pelos atos praticados em desacordo com estas regras, inclusive pelo uso indevido de dados ou pela quebra de sigilo.

### Como agir

- Ouvir o relato, conferir o contexto e só então decidir. Na dúvida entre punir e arquivar, buscar mais contexto ou levar o caso a outra pessoa do time.
- Explicar a decisão em termos simples, sem ironia e sem expor a pessoa afetada.
- Não decidir no impulso nem revidar ataque pessoal com punição; divergência de opinião não é violação.
- Manter a calma e a discrição: o painel é área de trabalho, não espaço para brincadeira, print ou comentário com a equipe.
- Pedir revisão não é fraqueza: é parte do trabalho. Ninguém modera sozinho.
- Dar o exemplo: quem modera também cumpre as Diretrizes e os Termos.

### Abuso do papel

Uso abusivo da moderação sujeita a pessoa à remoção do papel e às sanções cabíveis na conta, sem prejuízo das medidas legais. Qualquer pessoa, inclusive outro membro da equipe, pode relatar abuso pelos canais de suporte; o relato será apreciado por quem não seja a pessoa denunciada sempre que houver outra pessoa no papel.`,
      },
    ],
  },

  post: {
    seoTitle: "Publicação · Énóis",
    pageHeading: "Publicação",
    seoDescription: "Publicação no Énóis.",
    back: "Voltar",
    backToCommunity: "Voltar para a comunidade",
    notFound: "Publicação não encontrada.",
    loadError: "Não foi possível carregar a publicação.",
    retry: "Tentar de novo",
  },

  notificationPreferences: {
    seoTitle: "Preferências de notificação · Énóis",
    title: "Preferências de notificação",
    description:
      "Escolha o que chega até você fora do app: o resumo semanal e os avisos no navegador.",
    deviceTitle: "Avisos neste aparelho",
    deviceHint: "Liga as notificações no navegador deste aparelho.",
    deviceOn: "Avisos ligados neste aparelho",
    deviceOff: "Avisos desligados neste aparelho",
  },

  healthyUsage: {
    tabs: {
      wellbeing: "Bem-estar",
      personalization: "Personalização",
      notifications: "Notificações e avisos",
    },
    personalization: {
      feedTitle: "Feed padrão",
      feedHint: "Escolha qual feed você quer ver ao abrir o Énóis.",
      postTypeTitle: "Tipos de publicação",
      postTypeHint: "Filtre quais tipos de post você quer ver no feed Tudo.",
    },
  },

  saved: {
    seoTitle: "Posts salvos · Énóis",
    back: "Voltar",
    title: "Posts salvos",
    loadError: "Não foi possível carregar seus posts salvos.",
    retry: "Tentar de novo",
    loadingMore: "Carregando mais salvos...",
    count: (count: number) =>
      `${count} post${count === 1 ? "" : "s"} salvo${count === 1 ? "" : "s"}`,
    empty: "Nenhum post salvo ainda. Salve posts para encontrá-los facilmente depois.",
  },

  documentos: {
    seoTitle: "Meus documentos · Énóis",
    seoDescription:
      "As Diretrizes e os Termos de Uso que estão em vigor, o que você já aceitou e o histórico de versões.",
    title: "Meus documentos",
    intro:
      "Aqui ficam os documentos que valem agora no Énóis, o que você já aceitou e as versões anteriores. Cada versão é guardada inteira: o aceite vale para o texto exato que você leu.",
    loading: "Carregando os documentos...",
    error: "Não foi possível carregar os documentos agora.",
    pendenciaTitulo: "O que falta aceitar",
    pendenciaIntro:
      "Estes textos pedem o seu aceite. Abra o documento, leia e aceite quando concordar — o aceite não é marcado sozinho.",
    pendenciaIr: "Entre na sua conta para aceitar os documentos que pedem aceite.",
    aceitar: "Li e aceito esta versão",
    aceitando: "Registrando o aceite...",
    aceiteAviso:
      "O aceite registra a versão, o texto exato (pela impressão digital dele) e a data.",
    aceiteFeito: "Você aceitou todas as versões em vigor.",
    aceito: (data: string) => `Aceito em ${data}.`,
    aceiteErro: "Não foi possível registrar o aceite. Se o texto mudou, recarregue a página.",
    aceiteDeVersaoAntiga: "Esta versão não está em vigor: o aceite vale só para o texto atual.",
    historico: "Versões anteriores",
    versao: (versao: number) => `versão ${versao}`,
    vigente: "Versão em vigor.",
    naoVigente: "Esta versão ainda não está em vigor — dá para ler, mas não dá para aceitar.",
    anterior: "Ler a versão anterior",
    rotulo: {
      DIRETRIZES: "Diretrizes da Comunidade",
      TERMOS_DE_USO: "Termos de Uso",
    },
    admin: {
      seoTitle: "Documentos legais · Admin",
      title: "Documentos legais",
      description:
        "Crie o rascunho de uma versão nova e publique com confirmação. Publicar muda o texto em vigor para todo mundo.",
      accessDenied: "Esta página é só para administradores da plataforma.",
      accessDeniedHint:
        "Se você é do time de moderação, o painel do moderador tem as filas e as ações do seu papel.",
      accessDeniedLink: "Ir para o painel de moderação",
      back: "Painel de moderador",
      historicoLoading: "Carregando as versões publicadas...",
      historicoErro: "Não foi possível carregar as versões publicadas agora.",
      intro:
        "Criar o rascunho de uma versão nova não muda o que está em vigor. Só a publicação explícita põe o texto no ar e passa a pedir o aceite de quem ainda não aceitou aquela versão.",
      tipo: "Documento",
      tituloCampo: "Título da versão",
      resumo: "Resumo (o que muda nesta versão)",
      conteudo: "Texto completo",
      conteudoAjuda:
        "Texto leve: parágrafos são linhas em branco, listas começam com “- ”. O texto entra exatamente como está aqui.",
      enviar: "Criar rascunho",
      enviando: "Criando rascunho...",
      erro: "Não foi possível criar o rascunho.",
      criarFeito: (versao: number) =>
        `Rascunho da versão ${versao} criado. Nada mudou para quem usa o Énóis.`,
      publicar: "Publicar esta versão",
      publicarAviso:
        "Publicar põe o texto em vigor agora e passa a pedir o aceite de quem não aceitou esta versão. Confira o texto antes: o que foi publicado não é editado.",
      confirmacaoTitulo: "Confirmar a publicação",
      publicando: "Publicando...",
      publicados: "Versões no ar",
      confirmar: "Confirmar publicação",
      cancelar: "Cancelar",
      publicado: "Versão publicada e em vigor.",
      publicadoErro: "Não foi possível publicar a versão.",
      vazio: "Nenhum documento publicado ainda.",
    },
  },

  legal: {
    footer: {
      guidelines: "Diretrizes da Comunidade",
      backPrefix: "Voltar para a ",
      home: "página inicial",
    },
    updatedAt: "1 de janeiro de 2027",
    terms: {
      seoTitle: "Termos de Uso · Énóis",
      seoDescription:
        "Termos de uso da rede humana Énóis — regras de uso, conduta, conteúdo e responsabilidades.",
      title: "Termos de Uso",
      sections: [
        {
          title: "1. Aceitação dos termos e idade mínima",
          text: 'Ao criar uma conta ou usar qualquer funcionalidade da plataforma Énóis ("plataforma"), você concorda com estes Termos de Uso e com a Política de Privacidade. Se não concordar com qualquer parte deles, não utilize a plataforma.\n\nA idade mínima para criar conta é 16 anos. Quem tem 16 ou 17 anos usa a plataforma como conta de menor supervisionado: a conta é liberada, mas publicar, comentar, enviar mensagens e entrar em chamadas só fica disponível depois que um responsável legal, com conta de adulto na plataforma, autoriza o uso. Completar 18 anos encerra a exigência de supervisão automaticamente.\n\nA data de nascimento é declarada por você no cadastro. Ela não é tratada como verificação oficial de idade, e as proteções da faixa etária são aplicadas a partir dela mesmo assim. O aceite destes Termos e a declaração de idade são registrados com data e hora.',
        },
        {
          title: "2. Definições",
          text: '"Usuário" é qualquer pessoa que crie uma conta na plataforma. "Conteúdo" é todo material publicado por usuários, incluindo posts, comentários, mensagens, fotos, vídeos, vagas e avaliações. "Plataforma" refere-se ao site e aos aplicativos do Énóis.',
        },
        {
          title: "3. Cadastro e conta",
          text: "O cadastro é permitido a partir de 16 anos. De 16 a 17 anos, a conta não pode publicar, comentar, enviar mensagens nem entrar em chamadas até que um responsável legal — pessoa maior de 18 anos, com conta própria na plataforma — autorize o uso pelo fluxo de supervisão parental; a autorização pode ser revogada a qualquer momento, e a conta volta ao estado anterior. Cadastros com data de nascimento que indique menos de 16 anos são recusados, e contas identificadas nessa situação são encerradas, com remoção dos dados pessoais correspondentes.\n\nPara usar a plataforma, você deve fornecer informações verdadeiras, completas e atualizadas. Você é responsável por manter a confidencialidade de suas credenciais de acesso e por todas as atividades realizadas na sua conta.\n\nÉ proibido criar contas em nome de terceiros, criar múltiplas contas para burlar restrições ou fornecer informações falsas. Podemos suspender ou encerrar contas que violem estes Termos.",
        },
        {
          title: "4. Conduta do usuário",
          text: "Você concorda em não usar a plataforma para: (a) publicar conteúdo ilegal, difamatório, discriminatório, assediador, pornográfico, de nudez explícita ou que incite violência; (b) violar direitos de propriedade intelectual de terceiros; (c) enviar spam, phishing ou conteúdo malicioso; (d) tentar acessar sistemas ou contas de outros usuários sem autorização; (e) coletar dados de usuários sem consentimento.\n\nConteúdo sexual explícito, inclusive em imagens enviadas sem texto de apoio, é removido assim que identificado e a conta responsável é banida. Publicações que violem estas regras de conduta podem ser removidas, e a conta do infrator pode ser suspensa ou encerrada, sem prejuízo das medidas legais cabíveis.",
        },
        {
          title: "5. Conteúdo publicado",
          text: "Você mantém a titularidade do conteúdo que publica, mas concede à plataforma uma licença mundial, não exclusiva e gratuita para armazenar, processar e exibir esse conteúdo para operar e melhorar o serviço.\n\nAo publicar, você declara ter os direitos necessários sobre o conteúdo e que ele não viola direitos de terceiros. O conteúdo denunciado poderá ser analisado e removido pela equipe de moderação.",
        },
        {
          title: "6. Vagas e oportunidades",
          text: "As vagas e oportunidades publicadas na plataforma são de responsabilidade de quem as publica. O Énóis não garante a veracidade das ofertas nem realiza intermediação de contratação, atuando apenas como meio de divulgação.",
        },
        {
          title: "7. Serviços de terceiros",
          text: "A plataforma pode integrar serviços de terceiros, como provedores de mídia, hospedagem de arquivos e autenticação. Esses serviços possuem seus próprios termos e políticas, que devem ser consultados diretamente com os respectivos provedores.",
        },
        {
          title: "8. Disponibilidade e alterações",
          text: "Buscamos manter a plataforma disponível, mas não garantimos disponibilidade ininterrupta ou livre de erros. Podemos alterar, suspender ou descontinuar funcionalidades a qualquer momento, com ou sem aviso prévio.\n\nEstes Termos podem ser atualizados periodicamente. Alterações significativas serão comunicadas pela plataforma. O uso continuado da plataforma após a publicação das alterações constitui aceitação dos novos Termos.",
        },
        {
          title: "9. Limitação de responsabilidade",
          text: "Na máxima extensão permitida por lei, o Énóis não se responsabiliza por danos indiretos, incidentais ou consequenciais decorrentes do uso da plataforma, incluindo perda de dados, lucros ou oportunidades de trabalho. A plataforma não garante resultados profissionais específicos, como contratações ou conexões.",
        },
        {
          title: "10. Encerramento",
          text: "Você pode encerrar sua conta a qualquer momento. Podemos suspender ou encerrar sua conta se identificarmos violação destes Termos, conduta prejudicial à comunidade ou risco legal. Ao encerrar a conta, seu perfil deixará de ser exibido, mas o conteúdo publicado poderá permanecer conforme permitido por lei.",
        },
        {
          title: "11. Legislação aplicável",
          text: "Estes Termos são regidos pelas leis da República Federativa do Brasil. Eventuais disputas serão resolvidas no foro da comarca da sede da plataforma, com preferência por meios alternativos de resolução de conflitos.",
        },
        {
          title: "12. Contato",
          text: "Dúvidas sobre estes Termos podem ser enviadas pela página de contato (enois.ia.br/contato) ou pelo e-mail de suporte informado nela.",
        },
        {
          title: "13. Moeda faísca (token de utilidade)",
          text: "A faísca é um token de utilidade da plataforma. Ela serve exclusivamente para acessar recursos e circular dentro do Énóis, como comprar aparências, temas, jogos ou serviços oferecidos por outros usuários, e não é dinheiro, moeda de curso legal, valor mobiliário, investimento ou ativo financeiro.\n\nA faísca não tem valor monetário garantido, não gera rendimento, juros, dividendos ou expectativa de lucro e não pode ser trocada por reais ou por qualquer outra moeda fora dos recursos expressamente previstos na plataforma. Não existe plano, promessa ou compromisso de listar a faísca em exchanges, corretoras, bolsas de valores ou qualquer mercado secundário.\n\nPodemos ajustar regras de emissão, preços, limites e formas de uso para manter o equilíbrio da economia interna. Saldos obtidos por fraude, abuso ou violação destes Termos podem ser revogados. Compras e transferências internas são finais, salvo quando a lei exigir o contrário.",
        },
        {
          title: "14. Contribuição open source",
          text: "O código do Énóis é aberto e recebe contribuições pelo GitHub. Contribuir não cria vínculo empregatício, sociedade, participação societária, direito a remuneração ou expectativa de retorno financeiro. A decisão sobre aceitar, revisar ou mesclar uma contribuição é dos mantenedores, conforme o guia de contribuição e o código de conduta.\n\nO formulário de contribuição da landing existe para organizar e documentar quem procura o projeto. Ao enviar, você declara que os dados são verdadeiros e autoriza o contato pelo GitHub ou pelo e-mail informado. O envio não garante aprovação, atribuição ou prioridade; o processo segue as regras publicadas no repositório.\n\nContribuições devem vir com issue ou discussão prévia quando mudarem arquitetura, contrato público, segurança ou dados. Mudanças pequenas, com teste e descrição clara, têm prioridade. O projeto não é uma bagunça: é aberto, com processo, revisão e responsabilidade sobre o que entra.",
        },
        {
          title: "15. Figurinhas de terceiros",
          text: "As figurinhas disponíveis nas conversas do Énóis não são criadas nem de propriedade da plataforma. Elas vêm de dois catálogos públicos de emotes, o BetterTTV e o FrankerFaceZ, e cada imagem continua pertencendo a quem a criou. A plataforma não reivindica direito autoral sobre essas artes.\n\nO Énóis não vende, não licencia, não sublicencia e não explora comercialmente essas imagens. O uso é acessório e não comercial: a plataforma mantém uma cópia temporária em cache, para que a figurinha abra imediatamente nas conversas em vez de depender do tempo de resposta dos sites de origem. Essa cópia não é oferecida para download, para redistribuição nem para uso fora do Énóis.\n\nSe você é autor ou titular de uma figurinha e não quer que ela apareça na plataforma, escreva pela página de contato (enois.ia.br/contato) informando o código e o endereço da figurinha. A remoção é feita assim que o pedido é confirmado, sem necessidade de justificativa, e o código correspondente passa a não ser mais exibido nas conversas.\n\nAs marcas, os nomes e os logotipos do BetterTTV e do FrankerFaceZ pertencem aos seus respectivos titulares. O Énóis não tem vínculo, patrocínio ou endosso dessas plataformas.",
        },
        {
          title: "16. Chamadas de voz e vídeo e salas abertas (Tamo junto)",
          text: 'A plataforma oferece chamadas de voz e vídeo entre usuários e salas abertas de comunidade ("Tamo junto"), associadas a grupos, tópicos e eventos, por meio de conexões P2P (WebRTC) estabelecidas diretamente entre os dispositivos dos participantes, com o servidor da plataforma atuando apenas no controle da chamada (autorização, presença e sinalização).\n\nAo entrar em uma chamada, você concorda com as regras de conduta destes Termos e das Diretrizes da Comunidade, que valem também para o que é dito e exibido ao vivo. Assediar, ameaçar, expor, humilhar, exibir conteúdo íntimo sem consentimento ou usar a chamada para fins ilegais pode levar à remoção de recursos, suspensão ou banimento da conta, além das medidas legais cabíveis.\n\nAs chamadas não são gravadas em áudio ou vídeo pela plataforma. Ao denunciar outra pessoa de uma chamada, o aplicativo captura uma imagem estática da tela no momento da denúncia (os vídeos visíveis) e envia essa imagem junto com o relato. A imagem pode ser analisada por ferramenta automatizada para orientar a revisão, mas qualquer penalidade decorrente de denúncia de chamada é decidida por uma pessoa do time de moderação — nenhum sistema automatizado aplica penalidade sozinho nesse caso.\n\nA captura feita para denúncia é acessível apenas à equipe de moderação e não é divulgada às demais pessoas da chamada. Não há gravação contínua, e a plataforma não se responsabiliza por gravações ou capturas feitas por outros participantes com recursos externos ao serviço.\n\nAs chamadas dependem de serviços técnicos (conexão de internet, navegadores e infraestrutura de rede) e podem sofrer falhas, atrasos ou indisponibilidade. A plataforma não garante qualidade de transmissão nem disponibilidade ininterrupta do serviço de chamadas.',
        },
        {
          title: "17. Verificação de identidade e selo Humanidade Comprovada",
          text: "O Énóis pode oferecer, de forma opcional e progressiva, a verificação de identidade por meio de provedor especializado (atualmente a Didit), que realiza a conferência do documento e da biometria facial em ambiente próprio. A verificação é sempre voluntária: não é requisito para criar conta, participar ou usar qualquer recurso da plataforma, e a liberação acompanha a credibilidade acumulada na comunidade.\n\nAo iniciar uma verificação, você interage diretamente com o provedor e o tratamento dos seus dados de identificação segue os termos e a política de privacidade dele. O Énóis não armazena documentos de identidade, fotografias, selfies, vídeos ou dados biométricos: recebe apenas o resultado (aprovado, recusado ou em análise) e registra o estado da verificação e as datas, para conceder o selo Humanidade Comprovada quando o resultado é aprovado.\n\nO selo é apenas um indicador visual de que o perfil passou pelo processo; ele não é moeda de troca, não gera vantagem de reputação e não é requisito para nada na plataforma. A administração não consegue conceder o selo manualmente nem acessar seus documentos ou resultados biométricos.",
        },
        {
          title: "18. Isenção de responsabilidade — código e software entregues como estão",
          text: 'O Énóis — código-fonte, binários, imagens de contêiner, documentação e todo o material publicado por seus mantenedores (Rede-ENois) — é entregue "como está" (as-is), sem garantia de qualquer natureza, expressa ou implícita.\n\nNa medida máxima permitida pela lei aplicável, não há garantia de que o software funcione sem erros, de forma ininterrupta, segura ou adequada a qualquer uso específico. As garantias implícitas de comerciabilidade, adequação a um propósito determinado e não violação de direitos de terceiros são expressamente afastadas.\n\nOs mantenedores não se responsabilizam, em nenhuma hipótese, por danos diretos, indiretos, incidentais, especiais, exemplares ou consequentes — incluindo lucros cessantes, perda de dados, interrupção de atividade, vazamento de informação ou qualquer prejuízo — decorrentes do uso, da incapacidade de uso ou do mau uso do software. O uso é de inteira responsabilidade de quem usa: quem instala, executa, modifica, integra, redistribui ou explora o software, ou qualquer serviço construído sobre ele, responde por seus próprios atos e deve avaliar, por conta própria, riscos legais, regulatórios, de segurança e de funcionamento — inclusive quanto a requisitos de proteção de dados, segurança da informação e direitos de terceiros.\n\nNada nestes Termos cria obrigação de suporte, manutenção, atualização, correção de defeitos ou disponibilidade. Contribuições são bem-vindas, mas não geram vínculo, garantia ou responsabilidade dos mantenedores perante quem as usa. O software é fornecido a título gratuito: nenhum pagamento, contrato ou promessa comercial é feito pelos mantenedores, e nenhum uso do software por terceiros representa aval ou endosso dos mantenedores aos atos, produtos ou serviços desse terceiro.\n\nEsta isenção complementa — e não substitui — os termos da licença GPL-3.0 (arquivo LICENSE do repositório), que já afasta as garantias nos artigos 15 a 17. Em caso de conflito sobre o uso permitido do código, prevalece a licença; em qualquer hipótese, a ausência de garantia e a irresponsabilidade dos mantenedores pelos danos permanecem vigentes.',
        },
        {
          title: "19. Adendo — Administradores da plataforma",
          text: "Este adendo integra os Termos de Uso e se aplica às pessoas designadas como administradoras da plataforma, assim identificadas pela conta com o papel de administrador no Énóis. O papel é pessoal, não é transferível e não cria vínculo empregatício, sociedade, representação, direito a remuneração ou expectativa de retorno financeiro. A designação e a revogação do papel competem a outro administrador, pela própria plataforma, e podem ocorrer a qualquer momento, com registro da decisão.\n\nO administrador atua na operação e na defesa da comunidade. Entre as atribuições que a plataforma pode lhe dar estão decidir casos e recursos sobre contas e conteúdo, aplicar medidas administrativas diretas, aprovar e revogar moderadores, acompanhar as filas de suporte e de recursos, publicar versões dos documentos legais e operar os recursos administrativos e econômicos do Énóis. O administrador só pode usar cada atribuição para a finalidade prevista nestes Termos, nas Diretrizes da Comunidade e na lei, e nunca para criar regra oculta contrária ao que está publicado.\n\nO código de conduta do administrador integra este adendo. Ao assumir e ao permanecer no papel, o administrador declara ter lido e aceitado este adendo e se compromete a: (a) agir com integridade, imparcialidade e boa-fé, no interesse da comunidade, e não em benefício próprio ou de terceiros; (b) usar os poderes e os dados a que tiver acesso apenas para o exercício da função, pelo tempo e na medida necessários, mantendo sigilo sobre informações privadas, denúncias, evidências e dados pessoais; (c) decidir com base em fatos, provas e nas regras publicadas, aplicando medidas proporcionais e fundamentadas; (d) declarar impedimento e passar a decisão a outra pessoa quando o caso envolver a si próprio, pessoa próxima, interesse pessoal ou financeiro, ou qualquer vínculo que comprometa a neutralidade; (e) não usar a autoridade para retaliar, constranger, perseguir, humilhar, censurar crítica legítima ou obter vantagem; (f) não acessar, copiar, divulgar ou usar em proveito próprio conteúdos privados, credenciais ou dados de terceiros fora do necessário para a função; (g) não compartilhar credenciais de acesso nem permitir que outra pessoa use a própria conta; (h) registrar o motivo de toda decisão que afete uma conta, um conteúdo ou um recurso, ciente de que a ação fica registrada em auditoria; (i) respeitar o direito de defesa e de recurso, garantindo que a revisão seja apreciada por pessoa diferente da que tomou a decisão original sempre que houver outra pessoa disponível; (j) preservar as evidências e não editar, apagar ou contornar registros de auditoria; (k) não alterar documentos legais para favorecer a si próprio, a terceiros ou para validar atos praticados em desacordo com o texto vigente.\n\nO contrato de administração da plataforma tem por objeto a autorização de uso dos poderes administrativos descritos nestes Termos, nas Diretrizes e nos fluxos da plataforma. Ele vigora enquanto durar o papel e se extingue: (a) por pedido de saída do administrador; (b) pela revogação do papel por outro administrador; (c) pelo encerramento da conta ou da plataforma. A saída ou a revogação não apaga os atos praticados, as decisões válidas nem a responsabilidade do administrador pelas ações praticadas enquanto exerceu o cargo.\n\nO administrador responde pessoalmente pelos atos praticados em desacordo com estes Termos, com as Diretrizes, com este adendo e com a lei. O uso abusivo do papel sujeita a pessoa à remoção imediata da função e às sanções cabíveis na conta, sem prejuízo das medidas legais. Qualquer pessoa, inclusive outro membro da equipe, pode relatar abuso de administrador pelos canais de suporte; o relato será apreciado por pessoa que não seja a denunciada sempre que houver outra pessoa no papel.\n\nNa condução do dia a dia, o administrador deve agir com serenidade, clareza e discrição: ouvir antes de decidir quando o caso permitir, explicar a decisão em linguagem simples, não agir por impulso ou em público para constranger, tratar todas as pessoas com o mesmo respeito independentemente de cargo, popularidade ou opinião e não levar críticas à plataforma para o lado pessoal. A discrição não afasta a transparência devida à pessoa afetada nem o registro da decisão.",
        },
        {
          title: "20. Adendo — Moderadores",
          text: "Este adendo integra os Termos de Uso e se aplica às pessoas aprovadas ou designadas como moderadoras da plataforma. O papel é pessoal, voluntário, não é transferível e não cria vínculo empregatício, sociedade, direito a remuneração ou expectativa de retorno financeiro. A entrada acontece por candidatura aprovada ou designação de administrador; a saída pode ocorrer a pedido da pessoa, por decisão de administrador ou pelo fim do papel, com registro.\n\nO moderador atua na análise de denúncias, na revisão de conteúdo em quarentena, nas filas de suporte e de recursos e nas votações de punição para as quais tiver permissão, conforme o papel configurado na plataforma. As decisões podem ser tomadas por votação, quando aplicável, ou por ação direta permitida pelo sistema, sempre com fundamento nestes Termos, nas Diretrizes e nas provas do caso. O moderador não representa a plataforma em juízo nem pode prometer resultado em nome do Énóis.\n\nO código de conduta do moderador integra este adendo. Ao permanecer no papel, o moderador se compromete a: (a) analisar cada caso com imparcialidade, boa-fé e base nas evidências e nas regras publicadas, sem preconceito, preferência pessoal, posição política ou animosidade; (b) abster-se de votar ou decidir em casos que envolvam a si próprio, pessoa próxima, interesse pessoal ou conflito de interesses, comunicando o impedimento; (c) não combinar votos, trocar favores, pressionar outros moderadores ou usar o painel para retaliação; (d) preservar o sigilo de denúncias, evidências, imagens de chamadas, dados pessoais e informações das filas restritas, usando-os apenas para a análise do caso; (e) não contatar a pessoa denunciada ou denunciante para constrangimento, negociação ou pressão, e não revelar a identidade de quem denunciou; (f) manter respeito com todas as pessoas, inclusive em público, sem usar o cargo para intimidar, ironizar ou constranger; (g) registrar o voto e o motivo quando o caso exigir, cumprir prazos e comunicar quando não puder acompanhar a fila; (h) não usar o cargo para obter vantagens, privilégios, audiência ou benefícios na plataforma; (i) relatar aos administradores ou pelos canais competentes qualquer abuso, falha ou violação de que tiver conhecimento, inclusive cometida por outro membro da equipe.\n\nO contrato de moderação tem por objeto a autorização de uso dos poderes de moderação e vigora enquanto durar o papel. Extingue-se pelo pedido de saída, pela revogação por administrador, pela perda da conta ou pelo encerramento da plataforma. A saída ou a revogação não invalida, por si só, as decisões tomadas de boa-fé enquanto o papel estava ativo; qualquer decisão pode ser revista por administrador ou por outra pessoa do time. O moderador responde pelos atos praticados em desacordo com estas regras, inclusive pelo uso indevido de dados ou pela quebra de sigilo, sujeitando-se à remoção do papel e às sanções cabíveis.\n\nNo dia a dia, o moderador deve agir com calma, clareza e discrição: ouvir o relato, conferir o contexto antes de punir, explicar a decisão em termos simples quando falar com a pessoa afetada, não transformar divergência de opinião em punição e não revidar ataques pessoais. Na dúvida entre punir e arquivar, deve buscar mais contexto ou levar o caso a outra pessoa do time em vez de decidir no impulso. Pedir revisão não é fraqueza: é parte do trabalho.",
        },
      ],
    },
    privacy: {
      seoTitle: "Política de Privacidade · Énóis",
      seoDescription:
        "Política de privacidade do Énóis — como coletamos, usamos e protegemos seus dados pessoais.",
      title: "Política de Privacidade",
      sections: {
        whoWeAre: {
          title: "1. Quem somos",
          paragraphs: [
            'Esta Política de Privacidade descreve como o Énóis ("nós", "nossa plataforma") coleta, usa, armazena e protege os dados pessoais de quem utiliza nossos serviços, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 – LGPD).',
          ],
        },
        collectedData: {
          title: "2. Dados coletados",
          intro: "Coletamos as seguintes categorias de dados:",
          providedLabel: "Dados fornecidos por você:",
          providedBody:
            "nome, e-mail, senha (armazenada de forma criptografada), username, cargo, empresa, localização, biografia, habilidades, objetivos, links externos, foto e banner de perfil, experiências profissionais, formação acadêmica e certificações.",
          usageLabel: "Dados gerados pelo uso:",
          usageBody:
            "posts, comentários, reações, mensagens, conexões, comunidades, candidaturas a vagas, sessões de mentoria, avaliações, notificações e preferências de tema.",
          technicalLabel: "Dados técnicos:",
          technicalBody:
            "endereço IP, tipo de navegador e dispositivo, páginas acessadas e registros de atividade, utilizados para fins de segurança e melhoria do serviço.",
        },
        other: [
          {
            title: "3. Base legal e finalidades",
            paragraphs: [
              "Tratamos seus dados com base no consentimento, na execução do contrato de uso, no legítimo interesse e no cumprimento de obrigações legais. Os dados são utilizados para:",
              "(a) criar e gerenciar sua conta; (b) exibir seu perfil e permitir interações entre usuários; (c) recomendar conexões, conteúdos e oportunidades; (d) permitir candidaturas a vagas e agendamento de mentorias; (e) enviar notificações e comunicados relevantes; (f) garantir segurança e prevenir fraudes; (g) cumprir obrigações legais.",
            ],
          },
          {
            title: "4. Compartilhamento de dados",
            paragraphs: [
              "Não vendemos seus dados pessoais. Compartilhamos dados apenas: (a) com provedores de infraestrutura, hospedagem, armazenamento de mídia e envio de e-mails, que atuam como operadores em nosso nome; (b) com autoridades, quando exigido por lei ou ordem judicial; (c) com outros usuários, conforme a visibilidade definida pelo próprio recurso (ex.: perfil público).",
            ],
          },
          {
            title: "5. Armazenamento e segurança",
            paragraphs: [
              "Seus dados são armazenados em servidores protegidos, com criptografia em trânsito (TLS) e controles de acesso. Senhas são armazenadas com hash criptográfico. Apesar dos nossos esforços, nenhum sistema é 100% seguro; em caso de incidente, notificaremos as autoridades e os usuários afetados conforme exigido pela LGPD.",
            ],
          },
          {
            title: "6. Retenção",
            paragraphs: [
              "Mantemos seus dados enquanto sua conta estiver ativa. Após solicitação de exclusão ou encerramento da conta, os dados serão removidos ou anonimizados, exceto quando a legislação exigir retenção por prazos específicos.",
            ],
          },
          {
            title: "7. Seus direitos",
            paragraphs: [
              "Nos termos da LGPD, você pode solicitar: (a) confirmação da existência de tratamento; (b) acesso aos seus dados; (c) correção de dados incompletos ou desatualizados; (d) anonimização, bloqueio ou eliminação de dados desnecessários; (e) portabilidade dos dados; (f) revogação do consentimento; (g) informação sobre compartilhamento.",
              "Para exercer seus direitos, envie uma solicitação pelos canais de contato indicados na seção 10. Responderemos no prazo legal de até 15 dias.",
            ],
          },
          {
            title: "8. Cookies e tecnologias similares",
            paragraphs: [
              "Utilizamos armazenamento local (localStorage) para manter sua sessão, preferências de tema e dados de autenticação. Não utilizamos cookies de publicidade de terceiros. Você pode limpar esses dados a qualquer momento pelas configurações do navegador, o que poderá encerrar sua sessão.",
            ],
          },
          {
            title: "9. Menores de idade",
            paragraphs: [
              "A idade mínima para criar conta é 16 anos. De 16 a 17 anos, a conta é de menor supervisionado: a data de nascimento declarada é usada para aplicar as proteções da faixa etária, e a escrita (publicar, comentar, enviar mensagens e entrar em chamadas) só é liberada depois que um responsável legal, com conta de adulto, autoriza o uso pelo fluxo de supervisão parental. A autorização fica registrada com data e versão dos termos, pode ser revogada a qualquer momento e deixa de ser exigida automaticamente quando a pessoa completa 18 anos.",
              "O que o responsável recebe é o estado da supervisão, o nome de usuário e o nome de exibição do adolescente supervisionado — não o conteúdo das conversas privadas, não a senha e não a data de nascimento. O vínculo pode ser revogado pelo próprio responsável pelo painel de supervisão.",
              "Cadastros com data de nascimento que indique menos de 16 anos são recusados. Se identificarmos uma conta nessa situação por outro caminho, a conta é encerrada e os dados pessoais correspondentes são removidos. A declaração de idade não é tratada como verificação oficial: é proteção a partir do que foi declarado.",
            ],
          },
          {
            title: "10. Contato e encarregado (DPO)",
            paragraphs: [
              'Em caso de dúvidas sobre esta Política ou para exercer seus direitos, entre em contato pelo e-mail de suporte disponível na plataforma, indicando "LGPD" no assunto. Atenderemos sua solicitação no prazo legal.',
            ],
          },
          {
            title: "11. Chamadas de voz e vídeo e salas abertas (Tamo junto)",
            paragraphs: [
              "As chamadas entre usuários e as salas abertas de comunidade usam conexões P2P (WebRTC) estabelecidas diretamente entre os dispositivos dos participantes. O áudio e o vídeo não passam pelos servidores do Énóis e não são gravados nem armazenados: não há gravação de chamadas na plataforma. O backend atua apenas como plano de controle, autorizando a entrada, guardando o estado da chamada e trocando sinais de conexão (SDP/ICE) e credenciais efêmeras de STUN/TURN.",
              "A mídia é cifrada entre cada trecho da conexão por DTLS-SRTP, e a sinalização trafega por HTTPS. Quando a conexão direta não é possível, um servidor STUN ajuda a descobrir o caminho e, se configurado, um servidor TURN retransmite os pacotes cifrados sem acessar o conteúdo da mídia. Em salas maiores, o próprio navegador de participantes pode retransmitir faixas de áudio e vídeo entre pares; nesse caso a mídia transita pelo dispositivo desse participante, ainda sem passar pelos servidores do Énóis. Não há criptografia ponta a ponta contra um participante que atue como retransmissor.",
              "Dados técnicos da chamada (identificadores da sala e do usuário, host lógico, estado de presença, horário de entrada e de saída e sinais SDP/ICE mantidos por curto prazo) são processados para permitir que apenas participantes autorizados entrem na sala e para que uma chamada abandonada seja encerrada automaticamente. Dados técnicos como endereço IP podem aparecer em registros operacionais de infraestrutura, com finalidade de segurança e operação do serviço.",
              "Quando você denuncia outra pessoa de uma chamada, o aplicativo captura automaticamente uma imagem estática da tela no momento da denúncia (os vídeos visíveis) e envia essa imagem com o seu relato, que inclui o motivo, o texto que você escreveu e a lista de quem estava na sala. Não há gravação de áudio ou de vídeo das chamadas. A captura é feita sem aviso visível para os demais participantes e a pessoa denunciada não é avisada de que uma denúncia foi aberta contra ela.",
              "A imagem da denúncia é armazenada com acesso restrito à equipe de moderação e não é divulgada às demais pessoas da chamada. Para acelerar a análise, a imagem e o relato podem ser avaliados por um serviço automatizado de análise de conteúdo operado por provedor externo, apenas com essa finalidade de moderação; nenhuma penalidade por denúncia de chamada é aplicada sem revisão humana. As denúncias de chamada e o material anexado permanecem armazenados enquanto necessários para a moderação, a defesa de direitos em processos e o cumprimento de obrigações legais — nesse caso, a exclusão da conta não apaga o registro de moderação correspondente.",
              "As bases legais deste tratamento são o cumprimento de obrigação legal ou regulatória e o exercício regular de direitos (moderação e defesa em processos), conforme o art. 7º da LGPD.",
            ],
          },
          {
            title: "12. Pedidos de autoridades",
            paragraphs: [
              "A plataforma só disponibiliza dados a autoridades mediante requisição judicial ou pedido formal de autoridade competente, na medida do que a requisição indicar. Conteúdo de chamadas não é gravado, portanto não existe áudio ou vídeo de chamadas a disponibilizar; podem existir denúncias, imagens de captura enviadas com denúncias e registros técnicos, conforme descrito nesta política.",
            ],
          },
          {
            title: "13. Verificação de identidade (Didit)",
            paragraphs: [
              "A verificação de identidade é opcional e voluntária. Quando você decide verificá-la, o processo é realizado por provedor especializado (atualmente a Didit), que trata o documento de identificação e a biometria facial como controlador desse tratamento específico, conforme os termos e a política de privacidade dele.",
              "O Énóis não recebe nem armazena documentos de identidade, fotografias, selfies, vídeos ou dados biométricos. Recebe e guarda apenas o resultado da verificação (aprovado, recusado, em análise ou expirado), o identificador da sessão junto ao provedor, o estado e as datas do processo — o mínimo necessário para conceder o selo Humanidade Comprovada e permitir novas tentativas. O resultado também serve à segurança da plataforma (prevenção de contas duplicadas e de fraude).",
              "O provedor opera como operador quanto aos dados tratados em nome da plataforma e como controlador do documento e da biometria em si. As bases legais são o seu consentimento (art. 7º, I, da LGPD), que pode ser revogado a qualquer momento ao não iniciar ou ao solicitar a desvinculação da verificação, e o legítimo interesse para segurança (art. 7º, IX).",
            ],
          },
          {
            title: "14. Alterações desta política",
            paragraphs: [
              "Esta Política pode ser atualizada para refletir mudanças legais ou no serviço. A data de atualização estará sempre indicada no topo da página e alterações relevantes serão comunicadas pela plataforma.",
            ],
          },
        ],
      },
    },
  },

  sealsPage: {
    seoTitle: "Selos de contribuição · Énóis",
    seoDescription:
      "Como o Énóis reconhece contribuições técnicas verificadas nos repositórios oficiais da organização Rede-ENois.",
    title: "Selos de contribuição",
    intro:
      "O Énóis reconhece quem ajuda a construir o projeto. Os selos vêm de contribuições verificadas nos repositórios oficiais: PRs integrados contam para Código e issues qualificadas contam para Issues. O nível sobe com a contagem — não é um produto comercial nem privilégio de moderação.",
    categoriesTitle: "Categorias e níveis",
    categoriesEmpty: "Nenhuma categoria disponível neste ambiente.",
    categories: {
      CODE: "Pull requests integrados contam automaticamente. PR revertido deixa de contar.",
      ISSUES: "Só issues qualificadas contam: label de qualificação ou validação de um mantenedor.",
    },
    tierRange: (min: number, max: number | null) =>
      max === null ? `${min}+` : min === max ? `${min}` : `${min}–${max}`,
    criteriaTitle: "Como o nível é calculado",
    criteria: [
      "PR integrado em um dos repositórios oficiais da organização Rede-ENois conta automaticamente.",
      "Issue conta quando tem label de qualificação ou é validada por um mantenedor.",
      "Autoria verificável pelo ID imutável da conta GitHub vinculada ao perfil.",
      "Cada categoria exibe apenas o nível mais alto alcançado.",
      "PR revertido ou issue invalidada deixam de contar e o nível é recalculado.",
      "Selo é reconhecimento de trabalho, não privilégio de moderação.",
    ],
    reposTitle: "Repositórios elegíveis",
    reposEmpty: "Nenhum repositório elegível configurado neste ambiente.",
    linkTitle: "Como vincular seu GitHub",
    linkSteps: [
      "Entre na sua conta do Énóis.",
      "Abra Segurança e toque em “Vincular GitHub”.",
      "Autorize o acesso de leitura ao perfil público do GitHub.",
      "A partir daí, PRs integrados e issues qualificadas nos repositórios elegíveis são sincronizados.",
    ],
    statesTitle: "Estados da evidência",
    states: {
      PENDING: "Pendente: issue coletada, aguardando qualificação por label ou mantenedor.",
      VALIDATED: "Validada: conta para o nível. PR integrado entra assim automaticamente.",
      REJECTED: "Recusada: não atende aos critérios; não conta.",
      CONTESTED: "Contestada: precisa de uma nova revisão.",
      REVOKED: "Revogada: deixou de contar, com registro de auditoria.",
    },
    privacyTitle: "O que fica público",
    privacy:
      "No perfil aparecem o nome do nível, a categoria, a data de concessão e os links das evidências validadas. Notas internas, suspeitas, e-mail e detalhes de revisão não são públicos.",
    cta: "Vincular GitHub",
    ctaHint: "É preciso ter uma conta no Énóis e entrar antes de vincular.",
  },

  calls: {
    audioTitle: "Chamada de áudio",
    videoTitle: "Chamada de vídeo",
    incoming: (name: string) => `${name} está te chamando`,
    /** Chamada seguinte da fila: dizer o nome evita atender a pessoa errada. */
    nextInQueue: (name: string) => `A seguir: ${name}`,
    ringing: "Chamando…",
    connecting: "Conectando…",
    active: "Em andamento",
    declined: "Chamada recusada",
    missed: "Não atendida",
    cancelled: "Chamada cancelada",
    ended: "Chamada encerrada",
    failed: "Falha de conexão",
    cancel: "Cancelar",
    end: "Encerrar",
    hangUp: "Desligar",
    join: "Entrar na chamada",
    cameraUnavailable: "Não achamos sua câmera. A chamada segue sem vídeo.",
    /**
     * Permissão de mídia pedida antes de a sala abrir. A recusa não impede entrar: a sala tem o
     * botão para pedir de novo, e dizer isso evita a pessoa achar que a chamada quebrou.
     */
    mediaDenied:
      "O navegador bloqueou o microfone e a câmera. Entre na chamada e libere as permissões do navegador.",
    mediaUnavailable:
      "Não conseguimos acessar o microfone ou a câmera. Confira se outro app não está usando e entre na chamada.",
    mediaUnsupported:
      "Este navegador não dá acesso ao microfone e à câmera. Abra o Énóis num navegador atualizado para falar na chamada.",
    loadError: "A chamada não abriu. Tente de novo.",
    backToMessages: "Voltar para as mensagens",
    dismissNotice: "Entendi",
    startAudio: "Ligar",
    startVideo: "Chamar com vídeo",
    // A chamada em grupo se chama sempre "Tamo junto"; o que muda é a mídia.
    tamoJunto: "Tamo junto",
    tamoJuntoAudio: "Tamo junto voz",
    tamoJuntoVideo: "Tamo junto vídeo",
    tamoJuntoLive: "🔴 O grupo está ao vivo! Entre na chamada quando quiser.",
    tamoJuntoEventLive: "🔴 O encontro está ao vivo! Entre na chamada quando quiser.",
    tamoJuntoTopicLive: (topic: string) =>
      `🔴 Tamo junto do tópico ${topic} ao vivo! Entre na chamada quando quiser.`,
    /** Nome da sala de um tópico: "Tamo junto voz · Assuntos gerais". */
    tamoJuntoTopic: (name: string, topic: string) => `${name} · ${topic}`,
    participants: (count: number) =>
      count === 1 ? "1 pessoa na chamada" : `${count} pessoas na chamada`,

    /**
     * Denúncia da chamada. A captura é do momento do clique: a sala tira a foto e ela vai junto
     * com o relato para a moderação — nunca é publicada nem fica visível para quem foi denunciado.
     */
    report: {
      action: "Denunciar chamada",
      title: "Denunciar chamada",
      description:
        "A moderação recebe seu relato e uma captura do que está na tela agora. A pessoa denunciada não fica sabendo quem denunciou.",
      who: "Quem você quer denunciar?",
      whoEmpty: "Ninguém além de você entrou nesta chamada até agora.",
      reason: "Motivo",
      descriptionLabel: "O que aconteceu?",
      descriptionPlaceholder: "Conte o que foi dito ou feito na chamada.",
      capture: "Captura do momento",
      capturePending: "Tirando a foto da chamada…",
      captureReady: "A captura vai junto com a denúncia.",
      captureMissing:
        "Não conseguimos tirar a foto agora (câmera desligada ou sala sem imagem). A denúncia segue só com o relato.",
      captureAlt: "Captura da chamada no momento da denúncia",
      send: "Enviar denúncia",
      sending: "Enviando…",
      cancel: "Cancelar",
      success: "Denúncia enviada. A moderação vai analisar a chamada.",
      error: "Não foi possível enviar a denúncia. Tente de novo.",
      alreadyReported: "Você já denunciou esta pessoa nesta chamada.",
      notInCall: "Esta pessoa não está mais na chamada.",
      tooLong: "O relato ficou longo demais. Resuma um pouco.",
    },
  },

  root: {
    notFound: {
      code: "404",
      title: "Página não encontrada",
      description: "A página que você procura não existe ou foi movida.",
      home: "Voltar para o início",
    },
    error: {
      title: "Esta página não carregou",
      description:
        "Algo deu errado do nosso lado. Você pode tentar de novo ou voltar para o início.",
      retry: "Tentar de novo",
      home: "Voltar para o início",
    },
    seo: {
      title: "Énóis · Rede humana",
      description:
        "Rede social feita por gente, com conversas, trabalho, brincadeira e vizinhança no mesmo lugar. Sem anúncios, sem planos pagos e sem nada prendendo você.",
      ogDescription: "Construa relações de verdade, não apenas conexões.",
    },
  },

  roleplay: {
    seoTitle: "Éroleplay · Énóis",
    title: "Éroleplay",
    subtitle:
      "Campanhas de RPG de mesa e RPG textual. O sistema de regras é escolha da mesa — a plataforma não impõe nenhum.",
    searchPlaceholder: "Buscar campanha...",
    loading: "Carregando campanhas...",
    empty: "Nenhuma campanha pública encontrada.",
    loadError: "Não foi possível carregar as campanhas.",
    myCampaigns: "Suas campanhas",
    myCampaignsEmpty: "Você ainda não participa de nenhuma campanha.",
    create: "Criar campanha",
    createTitle: "Nova campanha",
    createDescription: "Dê um nome, descreva o mundo e escolha o sistema de regras da mesa.",
    name: "Nome da campanha",
    namePlaceholder: "Ex.: A Sombra sobre Valdria",
    description: "Descrição",
    descriptionPlaceholder: "O que esperar dessa mesa?",
    setting: "Ambientação",
    settingPlaceholder: "O mundo onde a história acontece.",
    systemLabel: "Sistema de regras",
    visibilityLabel: "Quem pode ver",
    visibilityPublic: "Pública — aparece na descoberta",
    visibilityPrivate: "Privada — só com convite",
    createAction: "Criar campanha",
    creating: "Criando...",
    createError: "Não foi possível criar a campanha.",
    members: (count: number) => `${count} ${count === 1 ? "participante" : "participantes"}`,
    systemD20: "D20",
    systemD100: "D100",
    systemCustom: "Próprio",
    join: "Entrar",
    requestJoin: "Pedir para entrar",
    pending: "Pedido pendente",
    joinError: "Não foi possível entrar na campanha.",
    notFound: "Campanha não encontrada.",
    back: "Voltar para o Éroleplay",
    master: "Mestre",
    player: "Jogador",
    visitor: "Visitante",
    archive: "Arquivar campanha",
    archiveConfirm:
      "Arquivar encerra a campanha: ela sai da descoberta e recusa novas entradas. Continuar?",
    archived: "Campanha arquivada.",
    delete: "Excluir campanha",
    deleteConfirmTitle: "Excluir campanha?",
    deleteConfirm:
      "Isto apaga a campanha para sempre: mesas, fichas, chat e o mundo por aqui. Não tem como desfazer.",
    confirmDelete: "Excluir campanha",
    deleted: "Campanha excluída.",
    deleteError: "Não foi possível excluir a campanha.",
    tabTable: "Mesa",
    tabSheet: "Ficha",
    tabDice: "Dados",
    tabChat: "Chat",
    tabWorld: "Mundo",
    // Mesa
    tables: "Mesas",
    tablesEmpty: "O mestre ainda não abriu mesa.",
    createTable: "Abrir mesa",
    tableName: "Nome da mesa",
    tableNamePlaceholder: "Ex.: Sesão de sexta",
    joinVoice: "Entrar na voz",
    sit: "Ocupar lugar",
    stand: "Liberar lugar",
    scene: "Cena",
    scenePlaceholder: "O que está acontecendo agora na mesa?",
    sceneSave: "Salvar cena",
    turnOrder: "Ordem de iniciativa",
    activeTurn: "Vez de",
    noTurn: "Ninguém na vez",
    advanceTurn: "Passar a vez",
    clearTurn: "Zerar vez",
    seatTaken: "Lugar ocupado",
    // Ficha
    mySheet: "Minha ficha",
    sheetName: "Nome do personagem",
    sheetEmpty: "Você ainda não preencheu sua ficha nesta campanha.",
    sheetBoard: "Fichas abertas ao grupo",
    sheetBoardEmpty: "Ninguém abriu campos ao grupo ainda.",
    saveSheet: "Salvar ficha",
    sheetSaved: "Ficha salva.",
    sheetError: "Não foi possível salvar a ficha.",
    privateField: "Privado",
    masterOnly: "Só o mestre",
    campaignField: "Campanha",
    publishSheet: "Publicar na biblioteca",
    unpublishSheet: "Retirar da biblioteca",
    published: "Publicada na biblioteca.",
    unpublished: "Retirada da biblioteca.",
    publishError: "Não foi possível publicar a ficha.",
    derived: "Calculados pelo sistema",
    // Dados
    rollExpression: "O que rolar",
    rollPlaceholder: "Ex.: 2d6+3",
    rollLabel: "Rótulo (opcional)",
    rollLabelPlaceholder: "Ex.: ataque com espada longa",
    roll: "Rolar",
    rolling: "Rolando...",
    rollError: "Não foi possível rolar.",
    history: "Histórico",
    dice: "dados",
    pendingRequests: "Pedidos do mestre",
    noRequests: "Nenhum pedido pendente.",
    answer: "Responder rolando",
    requestRoll: "Pedir rolagem",
    requestRollHint: "Escolha um jogador e a expressão que ele deve rolar.",
    rollRequested: "Pedido enviado.",
    // Chat
    channelIc: "Na cena (IC)",
    channelOoc: "Mesa (OOC)",
    messagePlaceholderIc: "Fale na voz do personagem...",
    messagePlaceholderOoc: "Coordene a mesa...",
    send: "Enviar",
    pinned: "Fixados pelo mestre",
    pin: "Fixar",
    unpin: "Desfixar",
    emptyChat: "Nenhuma mensagem ainda.",
    loadMore: "Carregar anteriores",
    // Mundo
    world: "Atlas do mundo",
    worldEmpty: "O atlas está vazio. Registre o que a mesa descobriu.",
    addEntry: "Registrar",
    editEntry: "Editar",
    deleteEntry: "Apagar",
    entryKind: "Tipo",
    kindLOCALE: "Local",
    kindCHARACTER: "Personagem (NPC)",
    kindITEM: "Item",
    kindPLOT: "Pista / rumor",
    kindLORE: "História do mundo",
    entryTitle: "Título",
    entryTitlePlaceholder: "Ex.: Taverna do Grifo Dourado",
    entryBody: "Descrição",
    entryTags: "Marcas (separadas por vírgula)",
    entrySheetLink: "Ficha vinculada (opcional)",
    entrySaved: "Registro salvo.",
    entryDeleted: "Registro apagado.",
    entryError: "Não foi possível salvar o registro.",
    linkedSheet: "Vinculada a",
    // Biblioteca
    library: "Biblioteca de personagens",
    librarySubtitle:
      "Fichas publicadas pelas mesas da rede. O que aparece aqui é o que o dono do personagem abriu.",
    libraryEmpty: "Nenhuma ficha publicada ainda.",
    librarySearchPlaceholder: "Buscar por personagem ou sistema...",
  },

  /**
   * O Énóis Wrapped: a casca (carregando, sem dados, ainda não pronta, erro) usa as mensagens do
   * DS; estas são as das telas da página, da capa ao fecho.
   */
  wrapped: {
    seoTitle: "Seu Énóis Wrapped · Énóis",
    // A casca "sem dados" também recebe a conta fora do público da retrospectiva (administradora
    // ou sem e-mail verificado). A tela não pode dizer que a pessoa não publicou nada — só que a
    // retrospectiva não foi montada para ela.
    semDadosTitulo: "O seu Énóis Wrapped não foi montado para esta conta",
    semDadosTexto:
      "A retrospectiva é montada para as contas da rede com e-mail verificado. Nesta conta ela não é gerada.",
    // A leitura põe a conta na frente da fila; o resultado sai na madrugada seguinte, dentro da
    // janela (00:00 às 05:00), de 1º de dezembro a 1º de janeiro.
    naoProntaTexto:
      "A sua retrospectiva ainda não foi gerada. Quem abre é posto na frente da fila: ela aparece por aqui depois da próxima madrugada (00:00 às 05:00). Não precisa ficar recarregando.",
    title: "Seu Énóis Wrapped",
    subtitle: "A sua retrospectiva do ano no Énóis.",
    shareTitle: "Meu Énóis Wrapped",
    shareCopied: "Card copiado. Cole onde quiser.",
    popupTitulo: "Seu Énóis Wrapped está no ar",
    popupTexto:
      "A sua retrospectiva do ano está pronta: o que você publicou, conversou e viveu por aqui, só com o que realmente aconteceu.",
    popupAbrir: "Abrir minha retrospectiva",
    popupDepois: "Depois",
    etapa: (atual: number, total: number) => `Tela ${atual} de ${total}`,
    listaDeTelas: "Telas da sua retrospectiva",
    voltar: "Voltar",
    avancar: "Avançar",
    compartilhar: "Compartilhar",
    verPublicacao: "Ver a publicação",
    verPerfil: "Ver o perfil",
    verComunidade: "Abrir a comunidade",

    capaEtiqueta: (ano: number) => `Meu ${ano}`,
    capaFrase: "o seu ano, em números e gráficos",
    capaSub: "Tudo aqui aconteceu de verdade: cada número é um dia seu no Énóis.",
    labelPublicacoes: "publicações",
    labelComentarios: "comentários",
    labelInteracoes: "interações",
    interacoesRecebidas: "interações recebidas",
    labelInteracoesSub: "feitas e recebidas",
    labelComunidades: "comunidades",
    labelDiasAtivos: "dias com Énóis",
    labelMovimento: "movimento no ano",
    graficoMeses: "Publicações por mês",
    graficoSemana: "Dias da semana",
    graficoAno: "Seu ano, dia a dia",
    graficoHoras: "Horas do dia",
    legendaPublicacoes: "publicações",
    legendaComentarios: "comentários",
    legendaRecebidas: "recebidas",
    legendaFeitas: "feitas",

    telaCapa: "Seu ano em números",
    telaAssuntos: "Seus maiores assuntos",
    telaAssuntosTexto: "O que mais apareceu no seu texto e nas suas conversas.",
    assuntosPublicados: "Sobre o que você publicou",
    assuntosComentados: "Onde você mais conversou",

    telaMarcantes: "Os posts que marcaram seu ano",
    marcantePropria: "Rendeu",
    marcanteComunidade: "Você participou",
    marcanteMetrica: "interações na publicação",
    marcanteMetricaPropria: "interações que ela rendeu",

    telaTretas: "Suas maiores tretas",
    telaTretasTexto: "Discussões em que você não deixou o assunto passar batido.",
    tretaComentarios: "comentários seus",
    tretaDias: (dias: number) => `um debate que durou ${dias} dias`,
    tretaMesmoDia: "tudo no mesmo dia",

    telaInteracoes: "Com quem você mais se cruzou",
    telaInteracoesTexto: "As pessoas que estiveram do seu lado, de um jeito ou de outro.",
    vezes: "interações",
    vezesSingular: "interação",
    euFuiAtras: "você foi atrás",
    veioAtras: "veio até você",

    telaRitmo: "Seu ritmo no Énóis",
    picoMes: (mes: string) => `O mês mais movimentado foi ${mes}`,
    picoDia: (dia: string) => `E a ${dia} era o seu dia`,
    picoHora: (hora: string) => `Sua hora favorita: ${hora}`,
    cresceu: "A segunda metade do ano foi mais movimentada que a primeira.",
    desacelerou: "A segunda metade foi mais calma que a primeira.",

    telaComunidades: "Comunidades que você movimentou",
    publicacoes: "publicações",
    publicacaoSingular: "publicação",

    telaPerfil: "Seu perfil de participação",
    telaImpacto: "Seu impacto na comunidade",
    diasComÉnois: (dias: number) => (dias === 1 ? "1 dia com Énóis" : `${dias} dias com Énóis`),
    impactoConversas: "publicações que geraram conversa",
    impactoCredibilidade: (valor: string) => `Sua credibilidade hoje: ${valor}`,

    telaFecho: "Um feliz ano novo",
    fechoTitulo: (ano: number) => `${ano} foi assim`,
    fechoNome: (nome: string) => `${nome}, esse foi o seu ano no Énóis.`,
    fechoFrase: "Esse foi o seu ano no Énóis.",
    encerramentoTema: (tema: string) => `Seu tema do ano: ${tema}`,
    obrigado:
      "Obrigado por fazer parte da comunidade. O que você publica e conversa por aqui torna o Énóis mais de todo mundo.",
  },

  pwa: {
    themeColor: "#6746f5",
    /** Descrição do manifesto do PWA: é a frase que o navegador mostra ao convidar a instalar. */
    manifestDescription:
      "Rede humana para conexões autênticas: conversa, comunidades, vagas, mentoria, brincadeira e construção junto.",
  },
} as const;
