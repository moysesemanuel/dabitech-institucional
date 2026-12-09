// Lado do navegador da medição: guarda a escolha de privacidade, envia eventos ao dataLayer
// e informa o Google Consent Mode. Usado só por componentes cliente.
//
// Regra principal: sem consentimento (medição ou publicidade), nenhum evento vai para o dataLayer
// e o Google Tag Manager não é carregado. Ver docs/medicao.md.

import {
  CONSENT_PENDING_ATTR,
  CONSENT_STORAGE_KEY,
  googleConsentState,
  hasAnyConsent,
  parseConsent,
  revokesPermission,
  serializeConsent,
  type ConsentChoice,
} from "./consent";
import { buildEvent, campaignFromSearch, type DataLayerEvent, type EventParams } from "./events";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  __dabiAnalyticsEvents?: DataLayerEvent[];
};

type Listener = () => void;

const listeners = new Set<Listener>();
// undefined = ainda não lido do localStorage; null = visitante ainda não escolheu.
let consent: ConsentChoice | null | undefined;
let preferencesOpen = false;
let consentDefaultSent = false;

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getConsent(): ConsentChoice | null {
  if (consent === undefined) {
    try {
      consent = parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
    } catch {
      consent = null;
    }
  }
  return consent;
}

/** Valor usado na renderização no servidor: nada escolhido, nada carregado. */
export function getServerConsent(): ConsentChoice | null {
  return null;
}

export function isPreferencesOpen(): boolean {
  return preferencesOpen;
}

/** Abre o painel de privacidade (botão "Preferências de privacidade" no rodapé). */
export function openPreferences(): void {
  preferencesOpen = true;
  emit();
}

export function closePreferences(): void {
  preferencesOpen = false;
  emit();
}

/** O navegador pede para não ser rastreado (Global Privacy Control ou Do Not Track)? */
export function browserOptsOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1";
}

function dataLayer(): unknown[] {
  const w = window as AnalyticsWindow;
  w.dataLayer = w.dataLayer ?? [];
  return w.dataLayer;
}

// O GTM lê comandos (consent, set...) como objetos `arguments`, não como arrays comuns.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- os parâmetros só tipam a chamada
function gtag(..._args: unknown[]): void {
  // eslint-disable-next-line prefer-rest-params
  dataLayer().push(arguments);
}

/** Envia o estado inicial do Consent Mode. Precisa acontecer antes de o GTM carregar. */
export function sendConsentDefault(choice: ConsentChoice): void {
  if (consentDefaultSent) return;
  consentDefaultSent = true;
  gtag("consent", "default", googleConsentState(choice));
  gtag("set", "ads_data_redaction", !choice.marketing);
}

export function saveConsent(choice: ConsentChoice): void {
  const before = getConsent();
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(choice, new Date()));
  } catch {
    // Sem localStorage (modo privado restrito): a escolha vale só nesta página.
  }
  consent = choice;
  preferencesOpen = false;
  document.documentElement.removeAttribute(CONSENT_PENDING_ATTR);
  if (consentDefaultSent) {
    gtag("consent", "update", googleConsentState(choice));
    gtag("set", "ads_data_redaction", !choice.marketing);
  }
  emit();
  // Tags já carregadas não podem ser descarregadas: ao retirar uma permissão, recarrega a página
  // para que o GTM só volte a carregar com o que continua permitido.
  if (revokesPermission(before, choice)) window.location.reload();
}

/** Modo de depuração: `?analytics_debug=1` na URL (vale para a aba) ou NEXT_PUBLIC_ANALYTICS_DEBUG=true. */
export function isDebug(): boolean {
  if (process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === "true") return true;
  try {
    const flag = new URLSearchParams(window.location.search).get("analytics_debug");
    if (flag === "1") window.sessionStorage.setItem("dabi-analytics-debug", "1");
    if (flag === "0") window.sessionStorage.removeItem("dabi-analytics-debug");
    return window.sessionStorage.getItem("dabi-analytics-debug") === "1";
  } catch {
    return false;
  }
}

/**
 * Registra um evento. Só chega ao dataLayer com consentimento; no modo de depuração ele também
 * aparece no console e em window.__dabiAnalyticsEvents, com ou sem consentimento (nada é enviado).
 */
export function track(name: string, params: Record<string, unknown> = {}): void {
  const event = buildEvent(name, { ...sessionCampaign(), page_path: window.location.pathname, ...params });
  if (!event) return;
  const sent = hasAnyConsent(getConsent());
  if (isDebug()) {
    const w = window as AnalyticsWindow;
    (w.__dabiAnalyticsEvents ??= []).push(event);
    console.info(`[medição] ${event.event}${sent ? "" : " (não enviado: sem consentimento)"}`, event);
  }
  if (sent) dataLayer().push(event);
}

/**
 * Parâmetros de campanha (utm_*) da sessão: os da URL atual ou, se ela não tiver, os do primeiro
 * acesso desta aba. Ficam só no sessionStorage, e só seguem nos eventos com consentimento.
 */
export function sessionCampaign(): EventParams {
  const key = "dabi-campaign";
  try {
    const fromUrl = campaignFromSearch(window.location.search);
    if (Object.keys(fromUrl).length > 0) {
      window.sessionStorage.setItem(key, JSON.stringify(fromUrl));
      return fromUrl;
    }
    const saved = window.sessionStorage.getItem(key);
    return saved ? (JSON.parse(saved) as EventParams) : {};
  } catch {
    return {};
  }
}
