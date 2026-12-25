export type AppLanguage = "en-GB" | "en-US" | "fr" | "es" | "de" | "nl" | "pt";

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  short: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en-GB", label: "English (UK)", short: "EN-GB" },
  { code: "en-US", label: "English (US)", short: "EN-US" },
  { code: "fr", label: "Français", short: "FR" },
  { code: "es", label: "Español", short: "ES" },
  { code: "de", label: "Deutsch", short: "DE" },
  { code: "nl", label: "Nederlands", short: "NL" },
  { code: "pt", label: "Português", short: "PT" },
];

export type TranslationKey =
  | "nav.home"
  | "nav.features"
  | "nav.jobs"
  | "nav.sponsorship"
  | "nav.pricing"
  | "nav.resources"
  | "nav.about"
  | "nav.signin"
  | "nav.getstarted"
  | "app.dashboard"
  | "app.resumeStudio"
  | "app.jobMatch"
  | "app.findJobs"
  | "app.applications"
  | "app.interviewCentre"
  | "app.interviewCoach"
  | "app.careerGrowth"
  | "app.network"
  | "app.community"
  | "app.messages"
  | "app.notifications"
  | "app.careerProfile"
  | "app.advertising"
  | "app.templates"
  | "app.jobAlerts"
  | "app.subscription"
  | "app.security"
  | "app.privacyCentre"
  | "app.regional"
  | "app.settings"
  | "app.help"
  | "app.newApplication"
  | "app.searchPlaceholder"
  | "chat.title"
  | "chat.aiCoach";

const BASE_EN: Record<TranslationKey, string> = {
  "nav.home": "Home",
  "nav.features": "Features",
  "nav.jobs": "Jobs",
  "nav.sponsorship": "Sponsorship",
  "nav.pricing": "Pricing",
  "nav.resources": "Resources",
  "nav.about": "About",
  "nav.signin": "Sign In",
  "nav.getstarted": "Get Started",
  "app.dashboard": "Dashboard",
  "app.resumeStudio": "Resume Studio",
  "app.jobMatch": "Job Match",
  "app.findJobs": "Find Jobs",
  "app.applications": "Applications",
  "app.interviewCentre": "Interview Centre",
  "app.interviewCoach": "Interview Coach",
  "app.careerGrowth": "My Career Growth",
  "app.network": "Network",
  "app.community": "Community",
  "app.messages": "Messages",
  "app.notifications": "Notifications",
  "app.careerProfile": "Career Profile",
  "app.advertising": "Advertising Manager",
  "app.templates": "Templates",
  "app.jobAlerts": "Job Alerts",
  "app.subscription": "Subscription",
  "app.security": "Security & MFA",
  "app.privacyCentre": "Privacy Centre",
  "app.regional": "Regional Preferences",
  "app.settings": "Account & Settings",
  "app.help": "Help Centre",
  "app.newApplication": "New application",
  "app.searchPlaceholder": "Search UpwardRole...",
  "chat.title": "Messages",
  "chat.aiCoach": "UR Coach",
};

export const TRANSLATIONS: Record<AppLanguage, Record<TranslationKey, string>> = {
  "en-GB": BASE_EN,
  "en-US": {
    ...BASE_EN,
    "app.interviewCentre": "Interview Center",
    "app.help": "Help Center",
    "app.privacyCentre": "Privacy Center",
  },
  fr: {
    "nav.home": "Accueil",
    "nav.features": "Fonctionnalités",
    "nav.jobs": "Emplois",
    "nav.sponsorship": "Parrainage",
    "nav.pricing": "Tarifs",
    "nav.resources": "Ressources",
    "nav.about": "À propos",
    "nav.signin": "Connexion",
    "nav.getstarted": "Commencer",
    "app.dashboard": "Tableau de bord",
    "app.resumeStudio": "Studio CV",
    "app.jobMatch": "Compatibilité",
    "app.findJobs": "Trouver un emploi",
    "app.applications": "Candidatures",
    "app.interviewCentre": "Centre d'entretiens",
    "app.interviewCoach": "Coach entretien",
    "app.careerGrowth": "Ma progression",
    "app.network": "Réseau",
    "app.community": "Communauté",
    "app.messages": "Messages",
    "app.notifications": "Notifications",
    "app.careerProfile": "Profil carrière",
    "app.advertising": "Publicité",
    "app.templates": "Modèles",
    "app.jobAlerts": "Alertes emploi",
    "app.subscription": "Abonnement",
    "app.security": "Sécurité & MFA",
    "app.privacyCentre": "Confidentialité",
    "app.regional": "Préférences régionales",
    "app.settings": "Compte & Paramètres",
    "app.help": "Centre d'aide",
    "app.newApplication": "Nouvelle candidature",
    "app.searchPlaceholder": "Rechercher...",
    "chat.title": "Messages",
    "chat.aiCoach": "Coach IA",
  },
  es: {
    "nav.home": "Inicio",
    "nav.features": "Funciones",
    "nav.jobs": "Empleos",
    "nav.sponsorship": "Patrocinio",
    "nav.pricing": "Precios",
    "nav.resources": "Recursos",
    "nav.about": "Acerca de",
    "nav.signin": "Iniciar sesión",
    "nav.getstarted": "Empezar",
    "app.dashboard": "Panel",
    "app.resumeStudio": "Estudio de CV",
    "app.jobMatch": "Ajuste laboral",
    "app.findJobs": "Buscar empleos",
    "app.applications": "Postulaciones",
    "app.interviewCentre": "Centro de entrevistas",
    "app.interviewCoach": "Coach de entrevistas",
    "app.careerGrowth": "Mi crecimiento",
    "app.network": "Red",
    "app.community": "Comunidad",
    "app.messages": "Mensajes",
    "app.notifications": "Notificaciones",
    "app.careerProfile": "Perfil profesional",
    "app.advertising": "Publicidad",
    "app.templates": "Plantillas",
    "app.jobAlerts": "Alertas de empleo",
    "app.subscription": "Suscripción",
    "app.security": "Seguridad y MFA",
    "app.privacyCentre": "Privacidad",
    "app.regional": "Preferencias regionales",
    "app.settings": "Cuenta y ajustes",
    "app.help": "Centro de ayuda",
    "app.newApplication": "Nueva postulación",
    "app.searchPlaceholder": "Buscar en UpwardRole...",
    "chat.title": "Mensajes",
    "chat.aiCoach": "Coach IA",
  },
  de: {
    "nav.home": "Startseite",
    "nav.features": "Funktionen",
    "nav.jobs": "Jobs",
    "nav.sponsorship": "Sponsoring",
    "nav.pricing": "Preise",
    "nav.resources": "Ressourcen",
    "nav.about": "Über uns",
    "nav.signin": "Anmelden",
    "nav.getstarted": "Loslegen",
    "app.dashboard": "Übersicht",
    "app.resumeStudio": "Lebenslauf-Studio",
    "app.jobMatch": "Job-Match",
    "app.findJobs": "Jobs finden",
    "app.applications": "Bewerbungen",
    "app.interviewCentre": "Interview-Zentrum",
    "app.interviewCoach": "Interview-Coach",
    "app.careerGrowth": "Karrierewachstum",
    "app.network": "Netzwerk",
    "app.community": "Community",
    "app.messages": "Nachrichten",
    "app.notifications": "Benachrichtigungen",
    "app.careerProfile": "Karriereprofil",
    "app.advertising": "Werbung",
    "app.templates": "Vorlagen",
    "app.jobAlerts": "Job-Alerts",
    "app.subscription": "Abonnement",
    "app.security": "Sicherheit & MFA",
    "app.privacyCentre": "Datenschutz",
    "app.regional": "Regionale Optionen",
    "app.settings": "Konto & Einstellungen",
    "app.help": "Hilfe-Center",
    "app.newApplication": "Neue Bewerbung",
    "app.searchPlaceholder": "UpwardRole durchsuchen...",
    "chat.title": "Nachrichten",
    "chat.aiCoach": "KI-Coach",
  },
  nl: {
    "nav.home": "Home",
    "nav.features": "Functies",
    "nav.jobs": "Vacatures",
    "nav.sponsorship": "Sponsoring",
    "nav.pricing": "Prijzen",
    "nav.resources": "Bronnen",
    "nav.about": "Over ons",
    "nav.signin": "Inloggen",
    "nav.getstarted": "Starten",
    "app.dashboard": "Dashboard",
    "app.resumeStudio": "CV Studio",
    "app.jobMatch": "Job Match",
    "app.findJobs": "Vacatures zoeken",
    "app.applications": "Sollicitaties",
    "app.interviewCentre": "Interviewcentrum",
    "app.interviewCoach": "Interview Coach",
    "app.careerGrowth": "Mijn groei",
    "app.network": "Netwerk",
    "app.community": "Community",
    "app.messages": "Berichten",
    "app.notifications": "Meldingen",
    "app.careerProfile": "Carrièreprofiel",
    "app.advertising": "Advertenties",
    "app.templates": "Sjablonen",
    "app.jobAlerts": "Vacaturemeldingen",
    "app.subscription": "Abonnement",
    "app.security": "Beveiliging & MFA",
    "app.privacyCentre": "Privacycentrum",
    "app.regional": "Regio-instellingen",
    "app.settings": "Account & Instellingen",
    "app.help": "Helpcentrum",
    "app.newApplication": "Nieuwe sollicitatie",
    "app.searchPlaceholder": "Zoek in UpwardRole...",
    "chat.title": "Berichten",
    "chat.aiCoach": "UR Coach",
  },
  pt: {
    "nav.home": "Início",
    "nav.features": "Recursos",
    "nav.jobs": "Vagas",
    "nav.sponsorship": "Patrocínio",
    "nav.pricing": "Preços",
    "nav.resources": "Conteúdos",
    "nav.about": "Sobre",
    "nav.signin": "Entrar",
    "nav.getstarted": "Começar",
    "app.dashboard": "Painel",
    "app.resumeStudio": "Estúdio de CV",
    "app.jobMatch": "Compatibilidade",
    "app.findJobs": "Buscar vagas",
    "app.applications": "Candidaturas",
    "app.interviewCentre": "Centro de entrevistas",
    "app.interviewCoach": "Coach de entrevista",
    "app.careerGrowth": "Meu crescimento",
    "app.network": "Rede",
    "app.community": "Comunidade",
    "app.messages": "Mensagens",
    "app.notifications": "Notificações",
    "app.careerProfile": "Perfil profissional",
    "app.advertising": "Publicidade",
    "app.templates": "Modelos",
    "app.jobAlerts": "Alertas de vagas",
    "app.subscription": "Assinatura",
    "app.security": "Segurança & MFA",
    "app.privacyCentre": "Privacidade",
    "app.regional": "Preferências regionais",
    "app.settings": "Conta e ajustes",
    "app.help": "Central de ajuda",
    "app.newApplication": "Nova candidatura",
    "app.searchPlaceholder": "Pesquisar...",
    "chat.title": "Mensagens",
    "chat.aiCoach": "Coach IA",
  },
};
