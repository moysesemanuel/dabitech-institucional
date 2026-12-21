// Lado do navegador da medição: guarda a escolha de privacidade, envia eventos ao dataLayer
// e informa o Google Consent Mode. Usado só por componentes cliente.
//
// Regras principais (ver docs/medicao.md):
// - sem consentimento (medição ou publicidade), nenhum evento vai para o dataLayer e o Google Tag
//   Manager não é carregado;
// - todo evento diz para quais categorias vale (send_analytics / send_marketing), e as tags do GTM
//   de cada categoria só disparam quando a sua chave é true;
// - cada página gera no máximo um page_view por categoria, mesmo que a escolha mude nela.

import {
  CATEGORIES,
  CONSENT_PENDING_ATTR,
  CONSENT_STORAGE_KEY,
  googleConsentState,
  hasAnyConsent,
  hasTargets,
  pageViewTargets,
  parseConsent,
  revokesPermission,
  serializeConsent,
  targetsFor,
  type Category,
  type ConsentChoice,
  type Targets,
} from "./consent.ts";
import {
  buildEvent,
  campaignFromSearch,
  EVENTS,
  toDataLayerMessage,
  type DataLayerMessage,
  type EventParams,
} from "./events.ts";
import { isInternalVisit } from "./internal-visit.ts";
import { normalizePath, pageTypeFor } from "./catalog.ts";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  __dabiAnalyticsEvents?: DataLayerMessage[];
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

let gtmStarted = false;

/**
 * Com alguma categoria autorizada: envia o estado do Consent Mode e o evento que o contêiner do GTM
 * espera encontrar ao carregar (equivale ao snippet oficial), nessa ordem e uma vez por página.
 * Retorna se o gtm.js pode ser carregado. Deve rodar antes do page_view da página.
 */
export function startMeasurement(): boolean {
  if (isInternalVisit()) return false;
  const choice = getConsent();
  if (!choice || !hasAnyConsent(choice)) return false;
  sendConsentDefault(choice);
  if (!gtmStarted) {
    gtmStarted = true;
    dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" });
  }
  return true;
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
  // para que o GTM só volte a carregar com o que continua permitido. A categoria que continua
  // autorizada já recebeu o page_view desta página; isso passa pelo recarregamento para não duplicar.
  if (revokesPermission(before, choice)) {
    carryPageView(choice);
    window.location.reload();
  }
}

// ---- page_view: no máximo um por página e por categoria ----

let pageKey: string | null = null;
let pageSent = new Set<Category>();
let pageDebugLogged = false;
const CARRY_KEY = "dabi-pageview-carry";

function carryPageView(choice: ConsentChoice): void {
  try {
    const sent = [...pageSent].filter((category) => choice[category]);
    window.sessionStorage.setItem(CARRY_KEY, JSON.stringify({ key: pageKey, sent }));
  } catch {
    // Sem sessionStorage: no pior caso, a página recarregada conta uma visualização a mais.
  }
}

function takeCarried(key: string): Set<Category> {
  try {
    const raw = window.sessionStorage.getItem(CARRY_KEY);
    window.sessionStorage.removeItem(CARRY_KEY);
    const data = raw ? (JSON.parse(raw) as { key?: unknown; sent?: unknown }) : null;
    if (!data || data.key !== key || !Array.isArray(data.sent)) return new Set();
    return new Set(CATEGORIES.filter((category) => (data.sent as unknown[]).includes(category)));
  } catch {
    return new Set();
  }
}

/**
 * Registra a visualização da página atual para as categorias autorizadas que ainda não a
 * receberam. Chamado ao abrir cada caminho e sempre que a escolha de privacidade muda.
 */
export function trackPageView(pathname: string, search: string, params: Record<string, unknown>): void {
  const key = `${pathname}${search}`;
  if (key !== pageKey) {
    pageKey = key;
    pageSent = takeCarried(key);
    pageDebugLogged = false;
  }
  const targets = pageViewTargets(getConsent(), pageSent);
  if (!hasTargets(targets)) {
    // No modo de depuração, a visita aparece uma vez no console mesmo sem consentimento.
    if (pageSent.size === 0 && !pageDebugLogged && isDebug()) {
      pageDebugLogged = true;
      send(EVENTS.pageView, params, targets);
    }
    return;
  }
  for (const category of CATEGORIES) if (targets[category]) pageSent.add(category);
  send(EVENTS.pageView, params, targets);
}

// ---- Uma vez por visualização de página (rolagem, seções, 404) ----

let onceKey: string | null = null;
let onceSent = new Set<string>();

/**
 * Retorna true só na primeira vez que `id` é marcado na visualização atual (caminho + query). Sobrevive a remontagens
 * de componentes (Strict Mode, hidratação) porque fica no módulo; muda de página, recomeça. Voltar a uma página pelo
 * histórico é uma nova visualização (o page_view também é enviado de novo).
 */
export function beginPageView(): void {
  onceKey = `${window.location.pathname}${window.location.search}`;
  onceSent = new Set();
}

export function oncePerPageView(id: string): boolean {
  const key = `${window.location.pathname}${window.location.search}`;
  if (key !== onceKey) {
    onceKey = key;
    onceSent = new Set();
  }
  if (onceSent.has(id)) return false;
  onceSent.add(id);
  return true;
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
 * Registra uma interação para as categorias autorizadas agora. Só chega ao dataLayer com
 * consentimento; no modo de depuração ela também aparece no console e em
 * window.__dabiAnalyticsEvents, com ou sem consentimento (sem consentimento nada é enviado).
 */
export function track(name: string, params: Record<string, unknown> = {}): void {
  send(name, params, targetsFor(getConsent()));
}

function send(name: string, params: Record<string, unknown>, targets: Targets): void {
  const pathname = window.location.pathname;
  const event = buildEvent(name, {
    ...sessionCampaign(),
    page_path: normalizePath(pathname),
    page_type: pageTypeFor(pathname),
    ...params,
  });
  if (!event) return;
  const message = toDataLayerMessage(event, targets);
  const sent = hasTargets(targets) && !isInternalVisit();
  if (isDebug()) {
    const w = window as AnalyticsWindow;
    (w.__dabiAnalyticsEvents ??= []).push(message);
    console.info(`[medição] ${event.event}${sent ? "" : isInternalVisit() ? " (não enviado: visita interna)" : " (não enviado: sem consentimento)"}`, message);
  }
  if (sent) dataLayer().push(message);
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
