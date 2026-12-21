// Camada de eventos do site: nomes, parâmetros permitidos e limpeza dos valores.
// Sem dependências do navegador nem do Next, para poder ser testada com `node --test`.
// A tabela completa (quando dispara, parâmetros e configuração no GTM) está em docs/medicao.md.

import { CATALOG_VERSION, normalizeUtm } from "./catalog.ts";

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

/** Mantém só os parâmetros permitidos, já limpos. */
export function sanitizeParams(params: Record<string, unknown>): EventParams {
  const out: EventParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED.has(key)) continue;
    const clean = cleanValue(value);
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

/**
 * URL da página para o page_view: origem + caminho + apenas os utm_*.
 * Outros parâmetros da query (que podem trazer e-mail, tokens etc.) e o fragmento são removidos.
 */
export function pageLocation(origin: string, pathname: string, search: string): string {
  const query = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const utm of Object.keys(CAMPAIGN_PARAMS)) {
    const clean = normalizeUtm(query.get(utm));
    if (clean !== undefined) kept.set(utm, clean);
  }
  const qs = kept.toString();
  return `${origin}${pathname}${qs ? `?${qs}` : ""}`;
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
  return cleanValue(raw.replace(/\(abre em nova aba\)/gi, ""));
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
