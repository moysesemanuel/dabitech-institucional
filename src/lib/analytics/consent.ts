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

/** Categorias apresentadas no aviso quando a escolha foi feita (escolhas antigas, sem o campo, viram as duas). */
export type StoredConsent = ConsentChoice & { version: number; updatedAt: string; offered?: Category[] };

export const DENIED: ConsentChoice = { analytics: false, marketing: false };
export const GRANTED: ConsentChoice = { analytics: true, marketing: true };

/**
 * Ferramentas efetivamente configuradas, por categoria. O ID do GTM sozinho não diz nada: o contêiner pode ter só o
 * GA4, só a Meta ou nenhuma tag publicada. Cada categoria só existe para o visitante (no aviso, na política, no
 * dataLayer e no Consent Mode) quando a sua ferramenta foi declarada ativa.
 */
export type Tools = { analytics: boolean; marketing: boolean };
export const NO_TOOLS: Tools = { analytics: false, marketing: false };
export const ALL_TOOLS: Tools = { analytics: true, marketing: true };

const ON = /^(1|true|on|sim)$/i;

/**
 * Lê a configuração: `NEXT_PUBLIC_GTM_ID` válido e, por ferramenta, `NEXT_PUBLIC_GA4_ACTIVE` (GA4 publicado no
 * contêiner) e `NEXT_PUBLIC_META_PIXEL_ACTIVE` (Meta Pixel publicado, com o ID real). Sem GTM válido, nada fica ativo.
 */
export function toolsFrom(gtmId: string | undefined, ga4Active: string | undefined, metaActive: string | undefined): Tools {
  if (!validGtmId(gtmId)) return NO_TOOLS;
  return { analytics: ON.test(ga4Active?.trim() ?? ""), marketing: ON.test(metaActive?.trim() ?? "") };
}

export function hasAnyTool(tools: Tools): boolean {
  return tools.analytics || tools.marketing;
}

export function offeredCategories(tools: Tools): Category[] {
  return CATEGORIES.filter((category) => tools[category]);
}

/** A escolha limitada às ferramentas ativas: categoria sem ferramenta nunca vale como autorizada. */
export function limitToTools(choice: ConsentChoice, tools: Tools): ConsentChoice {
  return { analytics: choice.analytics && tools.analytics, marketing: choice.marketing && tools.marketing };
}

export function serializeConsent(choice: ConsentChoice, now: Date, tools: Tools = ALL_TOOLS): string {
  const limited = limitToTools(choice, tools);
  const stored: StoredConsent = {
    version: CONSENT_VERSION,
    analytics: limited.analytics,
    marketing: limited.marketing,
    offered: offeredCategories(tools),
    updatedAt: now.toISOString(),
  };
  return JSON.stringify(stored);
}

/**
 * Lê a escolha salva. Retorna null (o aviso volta) se não houver escolha válida para a versão atual ou se uma
 * ferramenta ativa hoje não tinha sido apresentada quando a pessoa escolheu (ex.: o Meta Pixel foi ativado depois).
 * O resultado já vem limitado às ferramentas ativas.
 */
export function parseConsent(raw: string | null, tools: Tools = ALL_TOOLS): ConsentChoice | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredConsent>;
    if (data.version !== CONSENT_VERSION) return null;
    if (typeof data.analytics !== "boolean" || typeof data.marketing !== "boolean") return null;
    const offered = Array.isArray(data.offered) ? data.offered : CATEGORIES;
    if (offeredCategories(tools).some((category) => !offered.includes(category))) return null;
    return limitToTools({ analytics: data.analytics, marketing: data.marketing }, tools);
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

/** Categorias de consentimento; cada uma tem os seus destinos (tags) no GTM. */
export const CATEGORIES = ["analytics", "marketing"] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * Para quais categorias um envio ao dataLayer vale. Vai em todo evento como send_analytics e
 * send_marketing, e as tags do GTM só disparam quando a chave da sua categoria é true.
 */
export type Targets = { analytics: boolean; marketing: boolean };

export const NO_TARGETS: Targets = { analytics: false, marketing: false };

export function hasTargets(targets: Targets): boolean {
  return targets.analytics || targets.marketing;
}

/** Destinos de um evento comum: as categorias autorizadas agora. */
export function targetsFor(choice: ConsentChoice | null): Targets {
  return { analytics: Boolean(choice?.analytics), marketing: Boolean(choice?.marketing) };
}

/**
 * Destinos do page_view da página atual: as categorias autorizadas que ainda não receberam a
 * visualização desta página. Assim, quem autoriza a segunda categoria sem trocar de página faz a
 * página atual chegar só a ela, sem duplicar a visualização na categoria já autorizada.
 */
export function pageViewTargets(choice: ConsentChoice | null, alreadySent: ReadonlySet<Category>): Targets {
  return {
    analytics: Boolean(choice?.analytics) && !alreadySent.has("analytics"),
    marketing: Boolean(choice?.marketing) && !alreadySent.has("marketing"),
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
 * ainda não escolheu, ou escolheu antes de uma ferramenta ativa hoje existir (e o navegador não pede para não ser
 * rastreado). Assim o aviso, que já vem no
 * HTML do servidor, aparece sem esperar o JavaScript da página e não pisca para quem já escolheu.
 */
export function consentBootstrapScript(tools: Tools = ALL_TOOLS): string {
  const offered = JSON.stringify(offeredCategories(tools));
  return `try{var c=null,n=navigator,a=${offered};try{c=JSON.parse(localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)})||"null")}catch(e){}var o=c&&Array.isArray(c.offered)?c.offered:["analytics","marketing"];if(!(c&&c.version===${CONSENT_VERSION}&&typeof c.analytics==="boolean"&&typeof c.marketing==="boolean"&&a.every(function(k){return o.indexOf(k)>=0}))&&n.globalPrivacyControl!==true&&n.doNotTrack!=="1")document.documentElement.setAttribute(${JSON.stringify(CONSENT_PENDING_ATTR)},"")}catch(e){}`;
}

// ---- Cookies das ferramentas depois de uma recusa ----

// Cookies primários que o GA4 (medição) e o Google Ads/Meta (publicidade) gravam no domínio do site.
const COOKIE_PATTERNS: Record<Category, RegExp[]> = {
  analytics: [/^_ga$/, /^_ga_/, /^_gid$/, /^_gat/],
  marketing: [/^_gcl_/, /^_gac_/, /^_fbp$/, /^_fbc$/],
};

/**
 * Nomes dos cookies de ferramentas cujas categorias não estão autorizadas na escolha. Retirar o consentimento também
 * apaga o que já tinha sido gravado (o `dabi_interno` e outros cookies do site não entram aqui).
 */
export function trackingCookiesToClear(cookieHeader: string, choice: ConsentChoice): string[] {
  const names = cookieHeader
    .split(";")
    .map((part) => part.split("=")[0]?.trim() ?? "")
    .filter(Boolean);
  const denied = CATEGORIES.filter((category) => !choice[category]);
  return [...new Set(names.filter((name) => denied.some((category) => COOKIE_PATTERNS[category].some((re) => re.test(name)))))];
}

/**
 * Domínios em que um cookie pode ter sido gravado: sem domínio (só o host) e o host e cada domínio pai com o ponto
 * (o GA4 grava no domínio mais alto possível, ex.: `.dabitech.com.br`). Domínios públicos (`.com.br`) são recusados
 * pelo navegador sem erro.
 */
export function cookieDomainsFor(hostname: string): Array<string | null> {
  const labels = hostname.split(".");
  const out: Array<string | null> = [null];
  if (labels.length < 2 || /^[\d.]+$/.test(hostname)) return out;
  for (let i = 0; i < labels.length - 1; i++) out.push(`.${labels.slice(i).join(".")}`);
  return out;
}
