import type { MessageKey } from "@/types/i18n/message-key";

/** Traducción española de la interfaz, hecha en desarrollo (nunca en tiempo de ejecución). */
export const esMessages = {
  "navigation.items.feed": "Inicio",
  "navigation.items.network": "Red",
  "navigation.items.communities": "Comunidades",
  "navigation.items.messages": "Mensajes",
  "navigation.items.saved": "Guardados",
  "navigation.items.blogs": "Blogs",
  "navigation.items.stickers": "Figuritas",
  "navigation.items.jobs": "Empleos",
  "navigation.items.companies": "Empresas",
  "navigation.items.mentoring": "Mentoría",
  "navigation.items.events": "Eventos",
  "navigation.items.groups": "Grupos",
  "navigation.items.studyPairs": "Parejas de estudio",
  "navigation.items.freelances": "Freelances",
  "navigation.items.services": "Contratar servicios",
  "navigation.items.professionalProfile": "Perfil profesional",
  "navigation.items.explore": "Explorar",

  "settings.title": "Configuración",
  "settings.navLabel": "Secciones de configuración",
  "settings.back": "Configuración",
  "settings.nav.overview": "Resumen",
  "settings.nav.appearance": "Apariencia",
  "settings.nav.profile": "Perfil",
  "settings.nav.experience": "Experiencia",
  "settings.nav.wellbeing": "Bienestar",
  "settings.nav.notifications": "Notificaciones",
  "settings.nav.privacy": "Privacidad",
  "settings.nav.cooperative": "Red cooperativa",
  "settings.nav.account": "Cuenta",

  "settings.experience.title": "Experiencia",
  "settings.experience.description":
    "Elige lo que quieres ver, los temas que prefieres evitar, las áreas que no quieres ver, el idioma de la interfaz y la traducción automática.",
  "settings.experience.loadError": "No se pudieron cargar tus preferencias de contenido.",
  "settings.experience.retry": "Intentar de nuevo",
  "settings.experience.save": "Guardar preferencias",
  "settings.experience.saving": "Guardando...",
  "settings.experience.saved": "Preferencias guardadas.",
  "settings.experience.saveError": "No se pudieron guardar las preferencias. Inténtalo de nuevo.",
  "settings.experience.whatsNewTitle": "Novedades",
  "settings.experience.whatsNewHint":
    "El resumen de lo que cambió en Énóis es opcional y está desactivado por defecto.",
  "settings.experience.whatsNewToggle": "Mostrar las novedades",
  "settings.experience.whatsNewToggleHint":
    "Si está activado, muestra un aviso con las novedades de la versión una vez por cada actualización publicada.",
  "settings.experience.languageTitle": "Idioma y traducción",
  "settings.experience.languageHint":
    "El idioma de la interfaz se aplica a los textos de la app. La traducción de publicaciones usa el motor interno de Énóis (LibreTranslate).",
  "settings.experience.languageLabel": "Idioma de la interfaz",
  "settings.experience.languageAuto": "Automático (idioma del dispositivo)",
  "settings.experience.languagePtBr": "Português (Brasil)",
  "settings.experience.languageEn": "English",
  "settings.experience.languageEs": "Español",
  "settings.experience.autoTranslateTitle": "Activar traducción automática de publicaciones",
  "settings.experience.autoTranslateHint":
    "Traduce automáticamente publicaciones en otro idioma. Consume recursos del servidor y puede hacer que las páginas carguen más despacio.",

  "postTranslation.translate": "Traducir",
  "postTranslation.translating": "Traduciendo…",
  "postTranslation.showOriginal": "Ver original",
  "postTranslation.translatedFrom": "Traducido del {language}",
  "postTranslation.error":
    "No se pudo traducir esta publicación ahora. Inténtalo de nuevo en unos instantes.",
  "postTranslation.unavailable":
    "La traducción de publicaciones no está disponible en este entorno.",
  "postTranslation.retry": "Intentar de nuevo",
  "postTranslation.language.ptBR": "portugués",
  "postTranslation.language.en": "inglés",
  "postTranslation.language.es": "español",

  "roleplay.voiceMasterOnly": "Solo el máster de la campaña puede abrir la voz de la mesa.",
  "roleplay.voiceJoinError": "No se pudo entrar en la voz de la mesa.",
} as const satisfies Record<MessageKey, string>;
