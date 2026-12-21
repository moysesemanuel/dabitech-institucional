// Catálogo de medição do site: versão dos eventos, tipos de página, serviços, produtos, redes sociais, seções e a
// classificação de cada clique. Funções puras (sem navegador nem Next) para poder ser testado com `node --test`.
// Documentação: docs/medicao.md ("Catálogo v2") e, no DaBi Hub, docs/measurement-plan.md.

/**
 * Versão do catálogo de eventos. Vai em todo evento como `event_version`. Aumente quando o significado de um evento
 * ou de um parâmetro mudar (renomear, mudar quando dispara): assim relatórios conseguem separar as duas definições.
 * v1: catálogo da PR #16. v2: tipos de página, serviços, produtos, rolagem, seções, destinos de clique, 404.
 */
export const CATALOG_VERSION = "2";

// ---- Páginas ----

export const PAGE_TYPES = ["home", "about", "landing", "example", "not_found"] as const;
export type PageType = (typeof PAGE_TYPES)[number];

/** Slugs das páginas de exemplo que existem (`src/lib/presenca-exemplos.ts`). */
export const EXAMPLE_SLUGS = ["beleza", "confeitaria", "automotivo", "residencial"] as const;

const MAX_PATH = 100;

const EMAIL_RE = /[^\s@/]+@[^\s@/]+\.[^\s@/]+/;
// 8 ou mais dígitos, com ou sem separadores: telefone, CPF, CNPJ, CEP, cartão...
const LONG_NUMBER_RE = /\d(?:[\s().-]*\d){7,}/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG_RE = /^[a-z]+(?:[-_][a-z]+)*(?:[-_]\d{1,4})*$/;
/** Marca que substitui um trecho do caminho com cara de dado pessoal ou de identificador. */
export const REMOVED_SEGMENT = "(removido)";

/** Um trecho do caminho parece dado pessoal (e-mail, número longo) ou identificador/token (UUID, hash, chave)? */
function sensitiveSegment(segment: string): boolean {
  if (EMAIL_RE.test(segment) || LONG_NUMBER_RE.test(segment) || UUID_RE.test(segment)) return true;
  if (!/^[a-z0-9_-]{16,}$/.test(segment) || SLUG_RE.test(segment)) return false;
  return (segment.match(/\d/g)?.length ?? 0) >= 4;
}

/**
 * Caminho normalizado: minúsculas, sem query, sem fragmento, sem parâmetros de matriz (`;jsessionid=`), sem barra
 * final, sem barras repetidas e com no máximo 100 caracteres. Trechos com cara de dado pessoal ou de token (e-mail,
 * número longo, UUID, chave) viram `(removido)`; se ainda sobrar algo assim no caminho inteiro, ele vira `/(removido)`.
 * É a única regra de caminho da medição: `page_path`, `page_location`, `page_referrer` e `link_url` passam por ela.
 */
export function normalizePath(raw: string): string {
  let path = (raw || "/").split(/[?#;]/)[0] ?? "/";
  path = path.replace(/\/{2,}/g, "/");
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, "");
  // Cada trecho é decodificado sozinho: um `%2F` dentro dele (ex.: CNPJ) não vira um novo trecho.
  path = path
    .split("/")
    .map((encoded) => {
      let segment = encoded;
      try {
        segment = decodeURIComponent(encoded);
      } catch {
        // Sequência % inválida: segue como veio.
      }
      segment = segment.toLowerCase();
      return segment && sensitiveSegment(segment) ? REMOVED_SEGMENT : segment;
    })
    .join("/");
  if (EMAIL_RE.test(path) || LONG_NUMBER_RE.test(path)) return `/${REMOVED_SEGMENT}`;
  return path.slice(0, MAX_PATH);
}

/** Fragmento aceito em `link_url`: só âncoras simples do próprio site (`#contato`); o resto é descartado. */
export function safeHash(hash: string): string {
  const value = hash.toLowerCase();
  return /^#[a-z0-9][a-z0-9_-]{0,39}$/.test(value) ? value : "";
}

/** `link_url` de um link interno: caminho normalizado e, no máximo, uma âncora simples. Nunca leva a query. */
export function internalLinkPath(url: URL): string {
  return `${normalizePath(url.pathname)}${safeHash(url.hash)}`;
}

/** Tipo da página a partir do caminho. Qualquer caminho fora das rotas reais é `not_found`. */
export function pageTypeFor(pathname: string): PageType {
  const path = normalizePath(pathname);
  if (path === "/") return "home";
  if (path === "/sobre") return "about";
  if (path === "/presenca-digital") return "landing";
  const example = /^\/presenca-digital\/exemplos\/([^/]+)$/.exec(path);
  if (example && (EXAMPLE_SLUGS as readonly string[]).includes(example[1] ?? "")) return "example";
  return "not_found";
}

// ---- Serviços e produtos (do catálogo real em src/lib/content.ts) ----

/** `id` de SOLUTIONS → `service_id` estável usado na medição e no Hub. */
export const SERVICE_IDS = {
  agendai: "emanor",
  price: "dabi_price",
  presenca: "presenca_digital",
  custom: "sistema_sob_medida",
} as const;
export type ServiceId = (typeof SERVICE_IDS)[keyof typeof SERVICE_IDS];

/** Produtos próprios com site externo. O clique para eles é `product_click`, não `outbound_click`. */
export const PRODUCT_HOSTS: Record<string, ServiceId> = {
  "emanor.dabitech.com.br": "emanor",
  "dabi-price-3d.vercel.app": "dabi_price",
};

/** Perfis oficiais (rodapé) e o perfil profissional do fundador (página /sobre). */
const SOCIAL_HOSTS: Record<string, string> = {
  "linkedin.com": "linkedin",
  "instagram.com": "instagram",
  "facebook.com": "facebook",
};

/** Seções acompanhadas por `section_view` (ids reais das páginas). Outras seções são ignoradas. */
export const TRACKED_SECTIONS = [
  // home
  "solucoes",
  "o-que-fazemos",
  "como-trabalhamos",
  "projetos",
  "sobre",
  // landing /presenca-digital
  "exemplos",
  "incluido",
  "como-funciona",
  "quem-faz",
  "investimento",
  "duvidas",
  // contato (home, /sobre e landing): vira `contact_view`
  "contato",
] as const;

// ---- Rolagem ----

export const SCROLL_THRESHOLDS = [25, 50, 75, 90, 100] as const;

/** Percentual rolado da página (0–100), com tolerância de 2 px no fim. Página sem rolagem conta 100. */
export function scrollPercent(scrollTop: number, viewport: number, total: number): number {
  const scrollable = total - viewport;
  if (scrollable <= 2) return 100;
  const ratio = (scrollTop + 2) / scrollable;
  return Math.max(0, Math.min(100, Math.floor(ratio * 100)));
}

/** Marcos atingidos agora que ainda não foram enviados nesta visualização de página. */
export function newScrollMarks(percent: number, alreadySent: ReadonlySet<number>): number[] {
  return SCROLL_THRESHOLDS.filter((mark) => percent >= mark && !alreadySent.has(mark));
}

// ---- Cliques ----

export type ClickDescriptor = {
  /** href absoluto do link (já resolvido pelo navegador). */
  href: string;
  /** origem da página atual. */
  origin: string;
  /** região do link: cabecalho, rodape, menu ou o id da seção. */
  region: string;
  /** `data-track` declarado no elemento, se houver. */
  declared?: string;
  /** o link é um item de navegação (cabeçalho, menu mobile, rodapé)? */
  inNav: boolean;
  /** `id` da solução do card onde o link está (SOLUTIONS), se houver. */
  solutionId?: keyof typeof SERVICE_IDS;
};

export type ClickClass =
  | { event: "whatsapp_click"; destination_type: "whatsapp" }
  | { event: "email_click"; destination_type: "email" }
  | { event: "phone_click"; destination_type: "phone" }
  | { event: "social_click"; destination_type: "social"; social_network: string }
  | { event: "product_click"; destination_type: "product"; product_id: ServiceId }
  | { event: "service_click"; destination_type: "internal"; service_id: ServiceId; link_url: string }
  | { event: "navigation_click"; destination_type: "internal"; link_url: string }
  | { event: "outbound_click"; destination_type: "external"; link_domain: string }
  | null;

/** Valores possíveis de `destination_type` e `social_network` (qualquer outro valor é descartado na saída). */
export const DESTINATION_TYPES = ["whatsapp", "email", "phone", "social", "product", "internal", "external"] as const;
export const SOCIAL_NETWORKS: readonly string[] = [...new Set(Object.values(SOCIAL_HOSTS))];

const WHATSAPP = new Set(["wa.me", "api.whatsapp.com", "web.whatsapp.com", "whatsapp.com", "www.whatsapp.com"]);

function bareHost(host: string): string {
  return host.replace(/^www\./, "").replace(/^m\./, "").replace(/^l\./, "");
}

/**
 * Classifica um clique em link em um único evento (ou nenhum). A ordem garante que um clique nunca gera dois
 * eventos: WhatsApp > e-mail > telefone > rede social > produto próprio > serviço interno > navegação > saída.
 * Links com `data-track="cta_click"` ou `"example_open"` são tratados antes, pelo próprio chamador.
 * Endereços de e-mail e números de telefone nunca entram no resultado.
 */
export function classifyClick(d: ClickDescriptor): ClickClass {
  const href = d.href.trim();
  if (/^mailto:/i.test(href)) return { event: "email_click", destination_type: "email" };
  if (/^tel:/i.test(href)) return { event: "phone_click", destination_type: "phone" };
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (WHATSAPP.has(host)) return { event: "whatsapp_click", destination_type: "whatsapp" };
  const social = SOCIAL_HOSTS[bareHost(host)];
  if (social) return { event: "social_click", destination_type: "social", social_network: social };
  const product = PRODUCT_HOSTS[host];
  if (product) return { event: "product_click", destination_type: "product", product_id: product };
  if (url.origin === d.origin) {
    const linkUrl = internalLinkPath(url);
    if (d.solutionId) return { event: "service_click", destination_type: "internal", service_id: SERVICE_IDS[d.solutionId], link_url: linkUrl };
    if (d.inNav) return { event: "navigation_click", destination_type: "internal", link_url: linkUrl };
    return null; // âncoras e links internos comuns: já aparecem como page_view / section_view
  }
  return { event: "outbound_click", destination_type: "external", link_domain: host.slice(0, 100) };
}

// ---- Intenção do CTA de WhatsApp ----

export const CTA_TYPES = ["contact", "quote_request", "demo_request", "example_interest"] as const;
export type CtaType = (typeof CTA_TYPES)[number];

/**
 * Intenção declarada pelo botão, sem ler a mensagem do WhatsApp: na landing, todos os botões levam a mensagens de
 * pedido de site (orçamento); os de exemplo, a interesse num modelo; o card "Sistema sob medida" e o link do processo,
 * a conversa sobre projeto (orçamento); no site institucional, os demais são contato geral.
 * Um clique continua sendo **intenção**, nunca lead (ver docs/medicao.md).
 */
export function ctaTypeFor(input: { pageType: PageType; ctaId?: string; segment?: string; solutionId?: string }): CtaType {
  if (input.segment || input.ctaId?.startsWith("exemplo")) return "example_interest";
  if (input.pageType === "landing") return "quote_request";
  if (input.solutionId === "custom" || input.ctaId === "como-trabalhamos") return "quote_request";
  return "contact";
}

// ---- Clique no WhatsApp ----

const SERVICE_ID_VALUES: readonly string[] = Object.values(SERVICE_IDS);

export type WhatsappClickInput = {
  /** href absoluto do link (com a mensagem `?text=`, que nunca sai daqui). */
  href: string;
  pageType: PageType;
  /** região do link (`data-region`, cabecalho, rodape, menu ou o id da seção). */
  region: string;
  /** `data-cta` declarado no link. Sem ele, o `cta_id` é a região. */
  declaredCta?: string;
  /** `data-segment` (botões ligados a um exemplo). */
  segment?: string;
  /** card de solução (SOLUTIONS) onde o link está. */
  solutionId?: keyof typeof SERVICE_IDS;
  /** `data-service` declarado no link (um `service_id`), para CTAs de serviço fora dos cards. */
  declaredService?: string;
  /** texto visível do botão (já limpo pelo chamador). */
  text?: string;
};

/**
 * Parâmetros do `whatsapp_click`: um evento por clique, com `cta_id`, `cta_position`, `cta_type` e `service_id`.
 * Da URL só sai o host (`link_domain`): a mensagem pré-preenchida (`?text=`) e o número nunca entram no evento.
 * `service_id`: card de solução > `data-service` > landing e exemplos (`presenca_digital`).
 */
export function whatsappClickParams(input: WhatsappClickInput) {
  let host: string | undefined;
  try {
    host = new URL(input.href).hostname.toLowerCase();
  } catch {
    host = undefined;
  }
  const ctaId = input.declaredCta || input.region;
  const declared = input.declaredService && SERVICE_ID_VALUES.includes(input.declaredService) ? input.declaredService : undefined;
  const serviceId = input.solutionId
    ? SERVICE_IDS[input.solutionId]
    : declared ?? (input.pageType === "landing" || input.pageType === "example" ? SERVICE_IDS.presenca : undefined);
  return {
    cta_id: ctaId,
    cta_text: input.text,
    cta_position: input.region,
    cta_type: ctaTypeFor({ pageType: input.pageType, ctaId, segment: input.segment, solutionId: input.solutionId }),
    destination_type: "whatsapp" as const,
    example_segment: input.segment,
    service_id: serviceId,
    link_domain: host,
  };
}

// ---- Campanhas ----

const MAX_UTM = 60;

/**
 * Normaliza um valor de UTM: minúsculas, espaços e separadores viram `_`, só letras, números, `_`, `-` e `.`,
 * no máximo 60 caracteres. Valores com cara de dado pessoal são descartados.
 */
export function normalizeUtm(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const raw = value.trim();
  if (!raw || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(raw) || LONG_NUMBER_RE.test(raw)) return undefined;
  const clean = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s+/|]+/g, "_")
    .replace(/[^a-z0-9_.-]/g, "")
    .replace(/_{2,}/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, MAX_UTM);
  return clean || undefined;
}
