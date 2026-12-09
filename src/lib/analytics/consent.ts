// Escolhas de privacidade do visitante e sua tradução para o Google Consent Mode.
// Sem dependências do navegador, para poder ser testado com `node --test`.

export const CONSENT_STORAGE_KEY = "dabi-consent";
// Aumente a versão quando as categorias ou os textos mudarem de forma relevante:
// escolhas salvas com versão antiga são ignoradas e o aviso volta a aparecer.
export const CONSENT_VERSION = 1;

export type ConsentChoice = {
  /** Medição de uso do site (Google Analytics 4). */
  analytics: boolean;
  /** Medição de campanhas e publicidade (Meta Pixel e afins). */
  marketing: boolean;
};

export type StoredConsent = ConsentChoice & { version: number; updatedAt: string };

export const DENIED: ConsentChoice = { analytics: false, marketing: false };
export const GRANTED: ConsentChoice = { analytics: true, marketing: true };

export function serializeConsent(choice: ConsentChoice, now: Date): string {
  const stored: StoredConsent = {
    version: CONSENT_VERSION,
    analytics: choice.analytics,
    marketing: choice.marketing,
    updatedAt: now.toISOString(),
  };
  return JSON.stringify(stored);
}

/** Lê a escolha salva. Retorna null se não houver escolha válida para a versão atual. */
export function parseConsent(raw: string | null): ConsentChoice | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredConsent>;
    if (data.version !== CONSENT_VERSION) return null;
    if (typeof data.analytics !== "boolean" || typeof data.marketing !== "boolean") return null;
    return { analytics: data.analytics, marketing: data.marketing };
  } catch {
    return null;
  }
}

export function hasAnyConsent(choice: ConsentChoice | null): boolean {
  return Boolean(choice && (choice.analytics || choice.marketing));
}

type ConsentValue = "granted" | "denied";
export type GoogleConsentState = {
  analytics_storage: ConsentValue;
  ad_storage: ConsentValue;
  ad_user_data: ConsentValue;
  ad_personalization: ConsentValue;
};

/** Estado do Consent Mode v2 correspondente à escolha. Sem escolha, tudo negado. */
export function googleConsentState(choice: ConsentChoice | null): GoogleConsentState {
  const analytics: ConsentValue = choice?.analytics ? "granted" : "denied";
  const marketing: ConsentValue = choice?.marketing ? "granted" : "denied";
  return {
    analytics_storage: analytics,
    ad_storage: marketing,
    ad_user_data: marketing,
    ad_personalization: marketing,
  };
}

/** Uma escolha retira permissão dada antes? (nesse caso a página é recarregada para descarregar as tags). */
export function revokesPermission(before: ConsentChoice | null, after: ConsentChoice): boolean {
  if (!before) return false;
  return (before.analytics && !after.analytics) || (before.marketing && !after.marketing);
}

const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/;

/** Valida o ID do contêiner do GTM. IDs malformados são ignorados (nada é carregado). */
export function validGtmId(value: string | undefined): string | null {
  const id = value?.trim().toUpperCase();
  return id && GTM_ID.test(id) ? id : null;
}

/** Atributo no <html> que indica "ainda sem escolha": mostra o aviso já na primeira pintura. */
export const CONSENT_PENDING_ATTR = "data-consent-pending";

/**
 * Script mínimo para o <head>: roda antes da primeira pintura e marca o <html> quando o visitante
 * ainda não escolheu (e o navegador não pede para não ser rastreado). Assim o aviso, que já vem no
 * HTML do servidor, aparece sem esperar o JavaScript da página e não pisca para quem já escolheu.
 */
export function consentBootstrapScript(): string {
  return `try{var c=null,n=navigator;try{c=JSON.parse(localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)})||"null")}catch(e){}if(!(c&&c.version===${CONSENT_VERSION}&&typeof c.analytics==="boolean"&&typeof c.marketing==="boolean")&&n.globalPrivacyControl!==true&&n.doNotTrack!=="1")document.documentElement.setAttribute(${JSON.stringify(CONSENT_PENDING_ATTR)},"")}catch(e){}`;
}
