// Navegador falso para os testes da medição: window, document, localStorage, sessionStorage e cookies, com o módulo
// do site (src/lib/analytics/client.ts) carregado do zero a cada página e o contêiner SIMULADO do GTM preso ao
// dataLayer. Cada "página" reproduz o que o AnalyticsRoot faz: startMeasurement() e depois trackPageView(), no
// carregamento e de novo sempre que a escolha muda (o React refaz os efeitos nessa ordem).
//
// Atenção: src/lib/analytics/internal-visit.ts decide uma vez por processo (cache do módulo). Cenários de visita
// interna ficam num arquivo de teste próprio (o node --test roda cada arquivo num processo).

import { attachGtmSimulator } from "./gtm-simulator.ts";
import { CONSENT_STORAGE_KEY, serializeConsent, type ConsentChoice } from "../../src/lib/analytics/consent.ts";

export type Client = typeof import("../../src/lib/analytics/client.ts");

export class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

/** Um navegador: o localStorage e o sessionStorage sobrevivem aos recarregamentos. */
export function newBrowser(saved?: ConsentChoice) {
  const browser = { local: new MemoryStorage(), session: new MemoryStorage() };
  if (saved) browser.local.setItem(CONSENT_STORAGE_KEY, serializeConsent(saved, new Date()));
  return browser;
}

let pageCount = 0;

/** Cookies do navegador falso: lê "a=1; b=2"; gravar com Max-Age=0 apaga (o domínio é ignorado). */
export class CookieJar {
  jar = new Map<string, string>();
  writes: string[] = [];
  get cookie() {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }
  set cookie(raw: string) {
    this.writes.push(raw);
    const [pair = "", ...attrs] = raw.split(";");
    const [name = "", value = ""] = pair.split("=");
    if (attrs.some((attr) => /^\s*max-age=0\s*$/i.test(attr))) this.jar.delete(name.trim());
    else this.jar.set(name.trim(), value);
  }
}

export type PageOptions = {
  referrer?: string;
  cookies?: CookieJar;
  /** Roda antes do primeiro render (ex.: um componente filho cujo efeito roda antes dos efeitos do AnalyticsRoot). */
  beforeRender?: (client: Client) => void;
};

/** Abre uma página: dataLayer novo, GTM (simulado) novo e o módulo do site carregado do zero. */
export async function openPage(
  browser: ReturnType<typeof newBrowser>,
  pathname = "/presenca-digital",
  search = "",
  options: PageOptions = {},
) {
  const dataLayer: unknown[] = [];
  const gtm = attachGtmSimulator(dataLayer);
  const cookies = options.cookies ?? new CookieJar();
  const location = {
    pathname,
    search,
    origin: "https://www.dabitech.com.br",
    hostname: "www.dabitech.com.br",
    protocol: "https:",
    reloaded: false,
    reload() {
      location.reloaded = true;
    },
  };
  Reflect.set(globalThis, "window", {
    localStorage: browser.local,
    sessionStorage: browser.session,
    location,
    dataLayer,
  });
  const doc = {
    documentElement: { removeAttribute() {} },
    title: "Página",
    referrer: options.referrer ?? "",
    get cookie() {
      return cookies.cookie;
    },
    set cookie(raw: string) {
      cookies.cookie = raw;
    },
  };
  Reflect.set(globalThis, "document", doc);
  const url = new URL(`../../src/lib/analytics/client.ts?pagina=${++pageCount}`, import.meta.url).href;
  const client = (await import(url)) as Client;

  /** O que os efeitos do AnalyticsRoot fazem a cada renderização. */
  function render() {
    client.startMeasurement();
    client.trackPageView({ page_title: "Página" });
  }

  options.beforeRender?.(client);
  render();
  return {
    client,
    gtm,
    dataLayer,
    location,
    cookies,
    /** Muda a escolha no aviso (com o re-render que vem em seguida). */
    choose(choice: ConsentChoice) {
      client.saveConsent(choice);
      render();
    },
    /**
     * Outra aba do mesmo navegador grava (ou apaga, com `null`) a escolha no localStorage: o navegador avisa esta aba
     * com o evento `storage`, que o AnalyticsRoot repassa a `syncConsentFromStorage` (e o React refaz os efeitos).
     */
    otherTabChooses(choice: ConsentChoice | null) {
      if (choice) browser.local.setItem(CONSENT_STORAGE_KEY, serializeConsent(choice, new Date()));
      else browser.local.removeItem(CONSENT_STORAGE_KEY);
      client.syncConsentFromStorage();
      render();
    },
    /** Navegação do lado do cliente (Next.js). */
    navigate(path: string, query = "") {
      location.pathname = path;
      location.search = query;
      render();
    },
  };
}

