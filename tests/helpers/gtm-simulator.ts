// Simulador do contêiner do GTM descrito em docs/medicao.md ("Configuração no Google Tag Manager").
//
// NÃO é o GTM. Serve para testar o contrato entre o site e o contêiner: a ordem das mensagens no
// dataLayer, o modelo de dados (com a mesma regra de mesclagem do GTM) e as condições de disparo
// documentadas (acionador + chave send_* + consentimento adicional). Se a configuração do
// documento mudar, mude aqui também. A validação de verdade só acontece num contêiner real
// (modo Visualizar do GTM, DebugView do GA4 e Eventos de teste da Meta).

export const SITE_EVENTS = [
  "page_view",
  "whatsapp_click",
  "cta_click",
  "example_select",
  "example_open",
  "faq_open",
  // Catálogo v2
  "section_view",
  "contact_view",
  "scroll_depth",
  "navigation_click",
  "service_click",
  "product_click",
  "outbound_click",
  "social_click",
  "email_click",
  "phone_click",
  "page_not_found",
] as const;

type ConsentType = "analytics_storage" | "ad_storage" | "ad_user_data" | "ad_personalization";
type Model = Record<string, unknown>;
type Dlv = (key: string) => unknown;

type Tag = {
  name: string;
  destination: "ga4" | "meta";
  /** Acionador: evento personalizado + condições sobre variáveis da camada de dados. */
  trigger: (event: string, dlv: Dlv) => boolean;
  /** "Exigir consentimento adicional para disparar a tag". */
  consent: ConsentType[];
  /** Opção de disparo "Uma vez por página". */
  oncePerPage?: boolean;
  /** O que a tag envia (parâmetros com valor indefinido não são enviados). */
  payload: (event: string, dlv: Dlv) => Record<string, unknown>;
};

const isSiteEvent = (event: string) => (SITE_EVENTS as readonly string[]).includes(event);
const toAnalytics = (dlv: Dlv) => dlv("send_analytics") === true;
const toMarketing = (dlv: Dlv) => dlv("send_marketing") === true;
const pick = (dlv: Dlv, keys: string[]) => Object.fromEntries(keys.map((key) => [key, dlv(key)]));

const CAMPAIGN = ["campaign_source", "campaign_medium", "campaign_name", "campaign_term", "campaign_content"];

// Mesma ordem de prioridade do documento: a tag do Google e a base da Meta antes das demais.
export const TAGS: Tag[] = [
  {
    name: "GA4 - Tag do Google",
    destination: "ga4",
    trigger: (event, dlv) => isSiteEvent(event) && toAnalytics(dlv),
    consent: ["analytics_storage"],
    oncePerPage: true,
    // page_location e page_referrer da camada de dados: sem eles, a tag usaria a URL crua do navegador.
    payload: (_event, dlv) => ({ send_page_view: false, ...pick(dlv, ["page_location", "page_referrer"]) }),
  },
  {
    name: "GA4 - page_view",
    destination: "ga4",
    trigger: (event, dlv) => event === "page_view" && toAnalytics(dlv),
    consent: ["analytics_storage"],
    payload: (_event, dlv) => ({
      event_name: "page_view",
      ...pick(dlv, ["page_location", "page_referrer", "page_path", "page_title", "page_type", "event_version", ...CAMPAIGN]),
    }),
  },
  {
    name: "GA4 - interações",
    destination: "ga4",
    trigger: (event, dlv) => isSiteEvent(event) && event !== "page_view" && toAnalytics(dlv),
    consent: ["analytics_storage"],
    payload: (event, dlv) => ({
      event_name: event,
      ...pick(dlv, [
        "cta_id",
        "cta_text",
        "link_url",
        "link_domain",
        "example_segment",
        "ui_location",
        "faq_question",
        "page_location",
        "page_referrer",
        "page_path",
        "page_type",
        "event_version",
        "service_id",
        "product_id",
        "section_id",
        "cta_position",
        "cta_type",
        "destination_type",
        "social_network",
        "scroll_percentage",
        ...CAMPAIGN,
      ]),
    }),
  },
  {
    name: "Meta - base",
    destination: "meta",
    trigger: (event, dlv) => isSiteEvent(event) && toMarketing(dlv),
    consent: ["ad_storage"],
    oncePerPage: true,
    payload: () => ({ init: true }),
  },
  {
    name: "Meta - PageView",
    destination: "meta",
    trigger: (event, dlv) => event === "page_view" && toMarketing(dlv),
    consent: ["ad_storage"],
    payload: () => ({ event_name: "PageView" }),
  },
  {
    name: "Meta - Contact",
    destination: "meta",
    trigger: (event, dlv) => event === "whatsapp_click" && toMarketing(dlv),
    consent: ["ad_storage"],
    // Igual ao HTML da tag: {{dlv - example_segment}} || 'geral'
    payload: (_event, dlv) => ({ event_name: "Contact", content_category: dlv("example_segment") || "geral" }),
  },
  {
    name: "Meta - ViewContent",
    destination: "meta",
    trigger: (event, dlv) => event === "example_open" && toMarketing(dlv),
    consent: ["ad_storage"],
    payload: (_event, dlv) => ({ event_name: "ViewContent", content_name: dlv("example_segment") }),
  },
];

export type Hit = { tag: string; destination: "ga4" | "meta"; event: string; payload: Record<string, unknown> };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

/** Mesma regra do GTM (google/data-layer-helper, `merge_`): objetos e arrays são mesclados; o resto, substituído. */
export function mergeIntoModel(from: Record<string, unknown> | unknown[], to: Record<string, unknown> | unknown[]) {
  const target = to as Record<string, unknown>;
  for (const [key, value] of Object.entries(from)) {
    if (Array.isArray(value)) {
      if (!Array.isArray(target[key])) target[key] = [];
      mergeIntoModel(value, target[key] as unknown[]);
    } else if (isPlainObject(value)) {
      if (!isPlainObject(target[key])) target[key] = {};
      mergeIntoModel(value, target[key] as Record<string, unknown>);
    } else {
      target[key] = value;
    }
  }
}

const isArguments = (value: unknown) => Object.prototype.toString.call(value) === "[object Arguments]";

/**
 * Prende o simulador a um dataLayer. Como o GTM real, ele só "carrega" quando aparece o evento
 * gtm.js e então processa a fila desde o início, na ordem; depois, cada push na hora.
 */
export function attachGtmSimulator(dataLayer: unknown[]) {
  const model: Model = {};
  const consent: Record<ConsentType, "granted" | "denied" | undefined> = {
    analytics_storage: undefined,
    ad_storage: undefined,
    ad_user_data: undefined,
    ad_personalization: undefined,
  };
  const hits: Hit[] = [];
  const firedOnce = new Set<string>();
  let loaded = false;
  let processed = 0;

  function process(message: unknown) {
    if (isArguments(message)) {
      const [command, action, state] = Array.from(message as ArrayLike<unknown>);
      if (command === "consent" && (action === "default" || action === "update") && isPlainObject(state)) {
        Object.assign(consent, state);
      }
      return;
    }
    if (!isPlainObject(message)) return;
    mergeIntoModel(message, model);
    const event = message.event;
    if (typeof event !== "string") return;
    const dlv: Dlv = (key) => model[key];
    for (const tag of TAGS) {
      if (!tag.trigger(event, dlv)) continue;
      if (!tag.consent.every((type) => consent[type] === "granted")) continue;
      if (tag.oncePerPage && firedOnce.has(tag.name)) continue;
      firedOnce.add(tag.name);
      const payload = Object.fromEntries(
        Object.entries(tag.payload(event, dlv)).filter(([, value]) => value !== undefined),
      );
      hits.push({ tag: tag.name, destination: tag.destination, event, payload });
    }
  }

  function drain() {
    if (!loaded) {
      if (!dataLayer.some((item) => isPlainObject(item) && item.event === "gtm.js")) return;
      loaded = true;
    }
    while (processed < dataLayer.length) process(dataLayer[processed++]);
  }

  const originalPush = dataLayer.push.bind(dataLayer);
  dataLayer.push = (...items: unknown[]) => {
    const length = originalPush(...items);
    drain();
    return length;
  };
  drain();

  return {
    hits,
    model,
    consent,
    get loaded() {
      return loaded;
    },
  };
}
