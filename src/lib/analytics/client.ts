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
  ALL_TOOLS,
  CATEGORIES,
  CONSENT_PENDING_ATTR,
  CONSENT_STORAGE_KEY,
  cookieDomainsFor,
  DENIED,
  googleConsentState,
  hasAnyConsent,
  hasAnyTool,
  limitToTools,
  hasTargets,
  pageViewTargets,
  parseConsent,
  revokesPermission,
  serializeConsent,
  targetsFor,
  trackingCookiesToClear,
  type Category,
  type ConsentChoice,
  type Targets,
  type Tools,
} from "./consent.ts";
import {
  buildEvent,
  campaignFromSearch,
  CAMPAIGN_PARAMS,
  EVENTS,
  pageLocation,
  sanitizeReferrer,
  toDataLayerMessage,
  type DataLayerMessage,
  type EventParams,
} from "./events.ts";
import { isInternalVisit } from "./internal-visit.ts";
import { normalizePath, normalizeUtm, pageTypeFor } from "./catalog.ts";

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
      consent = parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), tools);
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
// false quando o site não tem contêiner do GTM configurado: nada vai ao dataLayer, mesmo com uma escolha salva antes.
let measurementEnabled = true;
let cookiesCheckedFor: ConsentChoice | null = null;

// Ferramentas ativas (GA4 = medição, Meta Pixel = publicidade). O AnalyticsRoot informa as do build.
let tools: Tools = ALL_TOOLS;

/**
 * Informa as ferramentas ativas. Sem nenhuma (GTM ausente ou nenhuma ferramenta declarada), nada vai ao dataLayer,
 * nem com uma escolha salva antes; a escolha lida passa a valer só para as categorias com ferramenta.
 */
export function setActiveTools(next: Tools): void {
  tools = next;
  measurementEnabled = hasAnyTool(next);
  consent = undefined;
}

/** Liga ou desliga o envio ao dataLayer sem mudar as ferramentas (usado em testes). */
export function setMeasurementEnabled(enabled: boolean): void {
  measurementEnabled = enabled;
}

/** Ferramentas ativas no momento (o aviso e a política mostram só estas). */
export function getActiveTools(): Tools {
  return tools;
}

/**
 * Com alguma categoria autorizada: envia o estado do Consent Mode e o evento que o contêiner do GTM
 * espera encontrar ao carregar (equivale ao snippet oficial), nessa ordem e uma vez por página.
 * Retorna se o gtm.js pode ser carregado. Deve rodar antes do page_view da página.
 */
export function startMeasurement(): boolean {
  if (!measurementEnabled || isInternalVisit()) return false;
  const choice = getConsent();
  if (choice && choice !== cookiesCheckedFor) {
    cookiesCheckedFor = choice;
    clearDeniedCookies(choice);
  }
  if (!choice || !hasAnyConsent(choice)) return false;
  sendConsentDefault(choice);
  if (!gtmStarted) {
    gtmStarted = true;
    dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" });
  }
  return true;
}

export function saveConsent(requested: ConsentChoice): void {
  const before = getConsent();
  // Categoria sem ferramenta ativa nunca é gravada como autorizada ("Aceitar" vale só para o que foi apresentado).
  const choice = limitToTools(requested, tools);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(choice, new Date(), tools));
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
    clearDeniedCookies(choice);
    carryPageView(choice);
    window.location.reload();
  }
}

/**
 * Escolha alterada em **outra aba** do mesmo site (evento `storage` do `localStorage`, ligado pelo AnalyticsRoot).
 * Sem isto, uma aba aberta antes continuaria enviando eventos com a escolha antiga depois de o visitante recusar ou
 * retirar a permissão na outra aba. Aplica a escolha nova como se tivesse sido feita aqui, sem gravar de novo: fecha o
 * aviso, informa o Consent Mode e, se alguma permissão foi retirada (ou a escolha apagada), apaga os cookies e
 * recarrega a página, sem contar outro `page_view`.
 */
export function syncConsentFromStorage(): void {
  const before = getConsent();
  let next: ConsentChoice | null;
  try {
    next = parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), tools);
  } catch {
    next = null;
  }
  if (before?.analytics === next?.analytics && before?.marketing === next?.marketing) return;
  consent = next;
  preferencesOpen = false;
  if (next) document.documentElement.removeAttribute(CONSENT_PENDING_ATTR);
  if (consentDefaultSent && next) {
    gtag("consent", "update", googleConsentState(next));
    gtag("set", "ads_data_redaction", !next.marketing);
  }
  emit();
  const after = next ?? DENIED;
  if (revokesPermission(before, after)) {
    clearDeniedCookies(after);
    carryPageView(after);
    window.location.reload();
  }
}

/** Apaga cookies já gravados por ferramentas de categorias que a escolha não autoriza (ex.: `_ga` depois de retirar). */
function clearDeniedCookies(choice: ConsentChoice): void {
  try {
    const names = trackingCookiesToClear(document.cookie ?? "", choice);
    if (names.length === 0) return;
    const domains = cookieDomainsFor(window.location.hostname);
    for (const name of names) {
      for (const domain of domains) {
        document.cookie = `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${domain ? `; Domain=${domain}` : ""}`;
      }
    }
  } catch {
    // Sem acesso a cookies: nada a apagar.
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

function currentKey(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/**
 * Registra a visualização da página atual (`window.location`) para as categorias autorizadas que ainda não a
 * receberam. Chamado ao abrir cada caminho e sempre que a escolha de privacidade muda.
 */
export function trackPageView(params: Record<string, unknown> = {}): void {
  const key = currentKey();
  if (key !== pageKey) {
    pageKey = key;
    pageCarried = takeCarried(key);
    pageSent = new Set(pageCarried);
    pageDebugLogged = false;
    // Nova visualização: o page_not_found pode sair de novo (ex.: voltar à mesma 404 pelo histórico). A marca só
    // continua se o componente da 404 desta página já a fez (ele monta antes do AnalyticsRoot).
    notFoundSent = new Set();
    if (notFoundKey !== key) notFoundKey = null;
  }
  const targets = pageViewTargets(getConsent(), pageSent);
  if (!hasTargets(targets)) {
    // No modo de depuração, a visita aparece uma vez no console mesmo sem consentimento.
    if (pageSent.size === 0 && !pageDebugLogged && isDebug()) {
      pageDebugLogged = true;
      send(EVENTS.pageView, params, targets);
    }
    flushNotFound();
    return;
  }
  for (const category of CATEGORIES) if (targets[category]) pageSent.add(category);
  send(EVENTS.pageView, params, targets);
  flushNotFound();
}

// ---- page_not_found: acompanha o page_view da página 404 ----

let pageCarried = new Set<Category>();
let notFoundKey: string | null = null;
let notFoundSent = new Set<Category>();

/**
 * Marca a página atual como 404. O `page_not_found` sai logo depois do `page_view` desta página, para as mesmas
 * categorias e uma vez por categoria, qualquer que seja a ordem em que os componentes montam: autorizar depois, na
 * mesma página, também envia o `page_not_found`.
 */
export function markNotFound(): void {
  const key = currentKey();
  // Página ainda não registrada pelo trackPageView: é uma visualização nova. Já registrada (remontagem, Strict Mode):
  // mantém o que já foi enviado, para não duplicar.
  if (key !== pageKey) notFoundSent = new Set();
  notFoundKey = key;
  flushNotFound();
}

function flushNotFound(): void {
  if (notFoundKey === null || notFoundKey !== pageKey || notFoundKey !== currentKey()) return;
  const choice = getConsent();
  const targets: Targets = { analytics: false, marketing: false };
  for (const category of CATEGORIES) {
    targets[category] =
      Boolean(choice?.[category]) && pageSent.has(category) && !pageCarried.has(category) && !notFoundSent.has(category);
  }
  if (!hasTargets(targets)) return;
  for (const category of CATEGORIES) if (targets[category]) notFoundSent.add(category);
  send(EVENTS.pageNotFound, {}, targets);
}

// ---- Uma vez por visualização de página (rolagem, seções) ----

let onceKey: string | null = null;
let onceSent = new Set<string>();

/**
 * Retorna true só na primeira vez que `id` é marcado na visualização atual (caminho + query). Sobrevive a remontagens
 * de componentes (Strict Mode, hidratação) porque fica no módulo; muda de página (inclusive voltar ou avançar no
 * histórico para outra página), recomeça. Não depende da ordem dos efeitos: o caminho vem de `window.location`.
 */
export function oncePerPageView(id: string): boolean {
  const key = currentKey();
  if (key !== onceKey) {
    onceKey = key;
    onceSent = new Set();
  }
  if (onceSent.has(id)) return false;
  onceSent.add(id);
  return true;
}

// ---- Contexto da página: page_path, page_location e page_referrer saem do mesmo lugar ----

let contextKey: string | null = null;
let contextLocation: string | undefined;
let contextReferrer: string | undefined;

/**
 * URL e origem da página atual, já limpas. Na primeira página, a origem é o `document.referrer` (de outro site, só o
 * domínio); nas navegações internas, a página anterior (o `document.referrer` não muda numa SPA).
 */
function pageContext(): { page_path: string; page_location: string; page_referrer: string | undefined; page_type: string } {
  const { origin, pathname, search } = window.location;
  const key = currentKey();
  if (key !== contextKey) {
    contextReferrer =
      contextKey === null ? sanitizeReferrer(document.referrer, origin) : sanitizeReferrer(contextLocation, origin);
    contextKey = key;
    contextLocation = pageLocation(origin, pathname, search);
  }
  return {
    page_path: normalizePath(pathname),
    page_location: contextLocation ?? pageLocation(origin, pathname, search),
    page_referrer: contextReferrer,
    page_type: pageTypeFor(pathname),
  };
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
  const internal = isInternalVisit();
  const sent = measurementEnabled && hasTargets(targets) && !internal;
  // O contexto da página vem por último: nenhum chamador consegue mandar um caminho ou URL sem a limpeza comum.
  const event = buildEvent(name, { ...sessionCampaign(sent), ...params, ...pageContext() });
  if (!event) return;
  const message = toDataLayerMessage(event, targets);
  if (isDebug()) {
    const w = window as AnalyticsWindow;
    (w.__dabiAnalyticsEvents ??= []).push(message);
    const reason = sent ? "" : internal ? " (não enviado: visita interna)" : !measurementEnabled ? " (não enviado: GTM não configurado)" : " (não enviado: sem consentimento)";
    console.info(`[medição] ${event.event}${reason}`, message);
  }
  if (!sent) return;
  // Garante a ordem consentimento → gtm.js → eventos mesmo quando um componente filho envia antes do AnalyticsRoot.
  startMeasurement();
  dataLayer().push(message);
}

const CAMPAIGN_KEY = "dabi-campaign";
let memoryCampaign: EventParams | null = null;

function readSavedCampaign(): EventParams {
  try {
    const raw = window.sessionStorage.getItem(CAMPAIGN_KEY);
    const data = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const out: EventParams = {};
    for (const param of Object.values(CAMPAIGN_PARAMS)) {
      const value = typeof data[param] === "string" ? normalizeUtm(data[param] as string) : undefined;
      if (value !== undefined) out[param] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Parâmetros de campanha (utm_*) da sessão: os da URL atual ou, se ela não tiver, os do primeiro acesso com UTM nesta
 * aba. Antes do consentimento ficam só na memória da página (seguem nas navegações internas); só com consentimento
 * (`persist`) vão para o sessionStorage, para valer depois de um recarregamento.
 */
export function sessionCampaign(persist = false): EventParams {
  const fromUrl = campaignFromSearch(window.location.search);
  if (Object.keys(fromUrl).length > 0) memoryCampaign = fromUrl;
  const campaign = memoryCampaign ?? readSavedCampaign();
  if (persist && memoryCampaign) {
    try {
      window.sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(memoryCampaign));
    } catch {
      // Sem sessionStorage: vale só nesta página.
    }
  }
  return campaign;
}
