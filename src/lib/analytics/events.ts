// Camada de eventos do site: nomes, parâmetros permitidos e limpeza dos valores.
// Sem dependências do navegador nem do Next, para poder ser testada com `node --test`.
// A tabela completa (quando dispara, parâmetros e configuração no GTM) está em docs/medicao.md.

import {
  CATALOG_VERSION,
  CTA_TYPES,
  DESTINATION_TYPES,
  EXAMPLE_SLUGS,
  normalizePath,
  normalizeUtm,
  PAGE_TYPES,
  safeHash,
  SCROLL_THRESHOLDS,
  SERVICE_IDS,
  SOCIAL_NETWORKS,
  TRACKED_SECTIONS,
} from "./catalog.ts";

export const EVENTS = {
  pageView: "page_view",
  whatsappClick: "whatsapp_click",
  ctaClick: "cta_click",
  exampleSelect: "example_select",
  exampleOpen: "example_open",
  faqOpen: "faq_open",
  // Catálogo v2 (ver catalog.ts e docs/medicao.md)
  sectionView: "section_view",
  contactView: "contact_view",
  scrollDepth: "scroll_depth",
  navigationClick: "navigation_click",
  serviceClick: "service_click",
  productClick: "product_click",
  outboundClick: "outbound_click",
  socialClick: "social_click",
  emailClick: "email_click",
  phoneClick: "phone_click",
  pageNotFound: "page_not_found",
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

export const EVENT_NAMES: ReadonlySet<string> = new Set(Object.values(EVENTS));

// Únicos parâmetros que podem sair do site. Qualquer outro é descartado.
export const ALLOWED_PARAMS = [
  "page_path",
  "page_location",
  "page_referrer",
  "page_title",
  "cta_id",
  "cta_text",
  "link_url",
  "link_domain",
  "example_segment",
  "ui_location",
  "faq_question",
  "campaign_source",
  "campaign_medium",
  "campaign_name",
  "campaign_term",
  "campaign_content",
  // Catálogo v2
  "event_version",
  "page_type",
  "service_id",
  "product_id",
  "section_id",
  "cta_position",
  "cta_type",
  "destination_type",
  "social_network",
  "scroll_percentage",
] as const;

export type ParamName = (typeof ALLOWED_PARAMS)[number];
export type EventParams = Partial<Record<ParamName, string>>;

const ALLOWED = new Set<string>(ALLOWED_PARAMS);
const MAX_LENGTH = 100;

// Parâmetros de campanha aceitos na URL e o nome com que seguem nos eventos.
export const CAMPAIGN_PARAMS = {
  utm_source: "campaign_source",
  utm_medium: "campaign_medium",
  utm_campaign: "campaign_name",
  utm_term: "campaign_term",
  utm_content: "campaign_content",
} as const satisfies Record<string, ParamName>;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// Sequência de 8 ou mais dígitos, com ou sem separadores: telefone, CPF, cartão...
const LONG_NUMBER = /\d(?:[\s().-]*\d){7,}/;

/** Indica se o texto parece trazer um dado pessoal (e-mail ou número longo). */
export function looksPersonal(value: string): boolean {
  return EMAIL.test(value) || LONG_NUMBER.test(value);
}

/** Normaliza espaços, corta no limite e descarta valores vazios ou que pareçam dados pessoais. */
export function cleanValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH);
  if (!text || looksPersonal(text)) return undefined;
  return text;
}

// Texto que parece endereço ou query (`https://`, `www.`, `?token=`): não é rótulo de botão, é descartado.
const URL_LIKE = /:\/\/|\bwww\.|[?&][a-z0-9_]+=/i;

/** Rótulo visível (cta_text, faq_question, page_title): texto curto do próprio site, sem dado pessoal nem endereço. */
export function cleanLabel(value: unknown): string | undefined {
  const text = cleanValue(value);
  return text && !URL_LIKE.test(text) ? text : undefined;
}

/** Identificador de catálogo (cta_id, cta_position, ui_location...): minúsculas, letras, números, `_`, `-` e `.`. */
export function cleanToken(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const token = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_.-]{0,59}$/.test(token) && !looksPersonal(token) ? token : undefined;
}

function oneOf(values: readonly string[]) {
  const set = new Set(values);
  return (value: unknown) => {
    const token = cleanToken(value);
    return token !== undefined && set.has(token) ? token : undefined;
  };
}

const MAX_URL = 500;

function parseHttpUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Mantém só os utm_* (normalizados), na ordem de CAMPAIGN_PARAMS. gclid, fbclid e qualquer outro parâmetro saem. */
function campaignQuery(search: string): string {
  const query = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const utm of Object.keys(CAMPAIGN_PARAMS)) {
    const clean = normalizeUtm(query.get(utm));
    if (clean !== undefined) kept.set(utm, clean);
  }
  const qs = kept.toString();
  return qs ? `?${qs}` : "";
}

/**
 * URL de página como sai nos eventos (`page_location`): origem + caminho normalizado (mesma regra do `page_path`) +
 * apenas os utm_* normalizados. Sem fragmento, sem credenciais, sem gclid/fbclid, sem outros parâmetros.
 */
export function sanitizePageUrl(raw: unknown): string | undefined {
  const url = parseHttpUrl(raw);
  if (!url) return undefined;
  return `${url.origin}${normalizePath(url.pathname)}${campaignQuery(url.search)}`.slice(0, MAX_URL);
}

/**
 * Página de origem (`page_referrer`). Do próprio site: origem + caminho normalizado, sem query. De outro site: só a
 * origem (`https://www.google.com/`), nunca o caminho nem a query de terceiros. Vazio ou não-http(s): nada.
 */
export function sanitizeReferrer(raw: unknown, siteOrigin: string): string | undefined {
  const url = parseHttpUrl(raw);
  if (!url) return undefined;
  if (url.origin !== siteOrigin) return `${url.origin}/`;
  return `${url.origin}${normalizePath(url.pathname)}`.slice(0, MAX_URL);
}

/** Na saída, o `page_referrer` nunca leva query nem fragmento, e o caminho segue a regra comum. */
function cleanReferrer(raw: unknown): string | undefined {
  const url = parseHttpUrl(raw);
  return url ? `${url.origin}${normalizePath(url.pathname)}`.slice(0, MAX_URL) : undefined;
}

/** `link_url`: só caminhos internos (`/sobre`, `/#contato`), normalizados; URLs completas e queries são descartadas. */
export function cleanLinkPath(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return undefined;
  const hashAt = raw.indexOf("#");
  const path = hashAt >= 0 ? raw.slice(0, hashAt) : raw;
  return `${normalizePath(path)}${hashAt >= 0 ? safeHash(raw.slice(hashAt)) : ""}`;
}

/** `link_domain`: só um nome de host. */
export function cleanHost(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const host = raw.trim().toLowerCase();
  return host.length <= 100 && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) ? host : undefined;
}

const campaign = (value: unknown) => (typeof value === "string" ? normalizeUtm(value) : undefined);

/**
 * Regra de limpeza de cada parâmetro permitido. É aplicada na saída (buildEvent), seja qual for a origem do valor:
 * nenhum parâmetro sai como texto livre. URLs seguem uma regra só; rótulos são texto curto sem dado pessoal;
 * identificadores e listas fechadas do catálogo descartam qualquer valor fora do formato.
 */
const PARAM_RULES: Record<ParamName, (value: unknown) => string | undefined> = {
  page_path: (value) => (typeof value === "string" ? normalizePath(value) : undefined),
  page_location: sanitizePageUrl,
  page_referrer: cleanReferrer,
  page_title: cleanLabel,
  cta_id: cleanToken,
  cta_text: cleanLabel,
  link_url: cleanLinkPath,
  link_domain: cleanHost,
  example_segment: oneOf(EXAMPLE_SLUGS),
  ui_location: cleanToken,
  faq_question: cleanLabel,
  campaign_source: campaign,
  campaign_medium: campaign,
  campaign_name: campaign,
  campaign_term: campaign,
  campaign_content: campaign,
  event_version: cleanToken,
  page_type: oneOf(PAGE_TYPES),
  service_id: oneOf(Object.values(SERVICE_IDS)),
  product_id: oneOf(Object.values(SERVICE_IDS)),
  section_id: oneOf(TRACKED_SECTIONS),
  cta_position: cleanToken,
  cta_type: oneOf(CTA_TYPES),
  destination_type: oneOf(DESTINATION_TYPES),
  social_network: oneOf(SOCIAL_NETWORKS),
  scroll_percentage: oneOf(SCROLL_THRESHOLDS.map(String)),
};

/** Mantém só os parâmetros permitidos, cada um limpo pela sua regra. */
export function sanitizeParams(params: Record<string, unknown>): EventParams {
  const out: EventParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED.has(key)) continue;
    const clean = PARAM_RULES[key as ParamName](value);
    if (clean !== undefined) out[key as ParamName] = clean;
  }
  return out;
}

/** Lê os parâmetros de campanha (utm_*) de uma query string. */
export function campaignFromSearch(search: string): EventParams {
  const query = new URLSearchParams(search);
  const out: EventParams = {};
  for (const [utm, param] of Object.entries(CAMPAIGN_PARAMS)) {
    const clean = normalizeUtm(query.get(utm));
    if (clean !== undefined) out[param] = clean;
  }
  return out;
}

/** URL da página para os eventos (`page_location`), a partir das partes de `window.location`. */
export function pageLocation(origin: string, pathname: string, search: string): string {
  return sanitizePageUrl(`${origin}${pathname}${search}`) ?? `${origin}${normalizePath(pathname)}`;
}

const WHATSAPP_HOSTS = new Set(["wa.me", "api.whatsapp.com", "web.whatsapp.com", "whatsapp.com", "www.whatsapp.com"]);

/** Indica se o link abre uma conversa no WhatsApp. */
export function isWhatsappUrl(href: string): boolean {
  try {
    return WHATSAPP_HOSTS.has(new URL(href).hostname);
  } catch {
    return false;
  }
}

/** Texto visível do botão, sem o aviso de nova aba lido só por leitores de tela. */
export function ctaTextFrom(raw: string): string | undefined {
  return cleanLabel(raw.replace(/\(abre em nova aba\)/gi, ""));
}

export type DataLayerEvent = { event: EventName } & EventParams;

/**
 * Mensagem que vai para o dataLayer: o evento, todos os parâmetros permitidos e os destinos.
 *
 * O GTM guarda um único "modelo" do dataLayer e cada push só sobrescreve as chaves que traz: um
 * example_segment enviado antes continuaria valendo nos eventos seguintes. Por isso toda mensagem
 * traz todas as chaves, com `undefined` nas que não se aplicam (o que apaga o valor anterior), e
 * nunca usa objetos aninhados (que o GTM mescla em vez de substituir).
 */
export type DataLayerMessage = { event: EventName } & Record<ParamName, string | undefined> & {
  send_analytics: boolean;
  send_marketing: boolean;
};

export function toDataLayerMessage(
  event: DataLayerEvent,
  targets: { analytics: boolean; marketing: boolean },
): DataLayerMessage {
  const params = Object.fromEntries(ALLOWED_PARAMS.map((key) => [key, event[key]])) as Record<
    ParamName,
    string | undefined
  >;
  return {
    event: event.event,
    ...params,
    send_analytics: targets.analytics,
    send_marketing: targets.marketing,
  };
}

/**
 * Monta o objeto enviado ao dataLayer, com a versão do catálogo (`event_version`). Retorna null para nomes de evento
 * desconhecidos.
 */
export function buildEvent(name: string, params: Record<string, unknown> = {}): DataLayerEvent | null {
  if (!EVENT_NAMES.has(name)) return null;
  return { event: name as EventName, ...sanitizeParams(params), event_version: CATALOG_VERSION };
}
