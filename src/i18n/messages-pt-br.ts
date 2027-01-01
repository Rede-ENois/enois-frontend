/**
 * Catálogo-fonte da interface em pt-BR. As chaves daqui definem o tipo `MessageKey`; os demais
 * catálogos (`messages-en.ts`, `messages-es.ts`) são traduzidos no desenvolvimento, nunca em tempo
 * de execução. Copy nova de UI nasce neste catálogo e é traduzida nos três idiomas.
 */
export const ptBrMessages = {
  "navigation.items.feed": "Início",
  "navigation.items.network": "Rede",
  "navigation.items.communities": "Comunidades",
  "navigation.items.messages": "Mensagens",
  "navigation.items.saved": "Salvos",
  "navigation.items.blogs": "Blogs",
  "navigation.items.stickers": "Figurinhas",
  "navigation.items.jobs": "Vagas",
  "navigation.items.companies": "Empresas",
  "navigation.items.mentoring": "Mentoria",
  "navigation.items.events": "Eventos",
  "navigation.items.groups": "Grupos",
  "navigation.items.studyPairs": "Par de estudo",
  "navigation.items.freelances": "Freelances",
  "navigation.items.services": "Contratar serviços",
  "navigation.items.professionalProfile": "Perfil profissional",
  "navigation.items.explore": "Explorar",

  "settings.title": "Configurações",
  "settings.navLabel": "Seções das configurações",
  "settings.back": "Configurações",
  "settings.nav.overview": "Visão geral",
  "settings.nav.appearance": "Aparência",
  "settings.nav.profile": "Perfil",
  "settings.nav.experience": "Experiência",
  "settings.nav.wellbeing": "Bem-estar",
  "settings.nav.notifications": "Notificações",
  "settings.nav.privacy": "Privacidade",
  "settings.nav.cooperative": "Rede cooperativa",
  "settings.nav.account": "Conta",

  "settings.experience.title": "Experiência",
  "settings.experience.description":
    "Escolha o que você quer ver, os assuntos que prefere evitar, as áreas que não quer ver, o idioma da interface e a tradução automática.",
  "settings.experience.loadError": "Não foi possível carregar suas preferências de conteúdo.",
  "settings.experience.retry": "Tentar de novo",
  "settings.experience.save": "Salvar preferências",
  "settings.experience.saving": "Salvando...",
  "settings.experience.saved": "Preferências salvas.",
  "settings.experience.saveError": "Não foi possível salvar as preferências. Tente novamente.",
  "settings.experience.whatsNewTitle": "Novidades",
  "settings.experience.whatsNewHint":
    "O resumo do que mudou no Énóis é opcional e fica desligado por padrão.",
  "settings.experience.whatsNewToggle": "Mostrar o que há de novo",
  "settings.experience.whatsNewToggleHint":
    "Quando ligado, abre um aviso com as novidades da versão uma vez a cada atualização publicada.",
  "settings.experience.languageTitle": "Idioma e tradução",
  "settings.experience.languageHint":
    "O idioma da interface vale para os textos do app. A tradução de postagens usa o motor interno do Énóis (LibreTranslate).",
  "settings.experience.languageLabel": "Idioma da interface",
  "settings.experience.languageAuto": "Automático (idioma do aparelho)",
  "settings.experience.languagePtBr": "Português (Brasil)",
  "settings.experience.languageEn": "English",
  "settings.experience.languageEs": "Español",
  "settings.experience.autoTranslateTitle": "Ativar tradução automática de postagens",
  "settings.experience.autoTranslateHint":
    "Traduz automaticamente publicações em outro idioma. Consome recursos do servidor e pode deixar o carregamento mais lento.",

  "postTranslation.translate": "Traduzir",
  "postTranslation.translating": "Traduzindo…",
  "postTranslation.showOriginal": "Ver original",
  "postTranslation.translatedFrom": "Traduzido do {language}",
  "postTranslation.error": "Não foi possível traduzir este post agora. Tente de novo em instantes.",
  "postTranslation.unavailable": "A tradução de postagens não está disponível neste ambiente.",
  "postTranslation.retry": "Tentar de novo",
  "postTranslation.language.ptBR": "português",
  "postTranslation.language.en": "inglês",
  "postTranslation.language.es": "espanhol",

  "roleplay.voiceMasterOnly": "Só o mestre da campanha pode abrir a voz da mesa.",
  "roleplay.voiceJoinError": "Não foi possível entrar na voz da mesa.",
} as const;
