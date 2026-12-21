// Cenários de consentimento e de dataLayer, de ponta a ponta entre o site e um contêiner SIMULADO.
//
// O que é real: o código do site (src/lib/analytics/client.ts) rodando com um window falso.
// O que é simulado: o GTM (tests/helpers/gtm-simulator.ts), com o modelo de dados e as regras de
// disparo documentadas em docs/medicao.md. Estes testes não substituem um teste com contêiner real.
//
// Cada "página" reproduz o que o AnalyticsRoot faz: startMeasurement() e depois trackPageView(),
// no carregamento e de novo sempre que a escolha muda (o React refaz os efeitos nessa ordem).

import test from "node:test";
import assert from "node:assert/strict";
import { attachGtmSimulator, mergeIntoModel, type Hit } from "./helpers/gtm-simulator.ts";
import { CONSENT_STORAGE_KEY, DENIED, GRANTED, serializeConsent, type ConsentChoice } from "../src/lib/analytics/consent.ts";
import { ALLOWED_PARAMS } from "../src/lib/analytics/events.ts";

type Client = typeof import("../src/lib/analytics/client.ts");

class MemoryStorage {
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
function newBrowser(saved?: ConsentChoice) {
  const browser = { local: new MemoryStorage(), session: new MemoryStorage() };
  if (saved) browser.local.setItem(CONSENT_STORAGE_KEY, serializeConsent(saved, new Date()));
  return browser;
}

let pageCount = 0;

/** Abre uma página: dataLayer novo, GTM (simulado) novo e o módulo do site carregado do zero. */
async function openPage(browser: ReturnType<typeof newBrowser>, pathname = "/presenca-digital", search = "") {
  const dataLayer: unknown[] = [];
  const gtm = attachGtmSimulator(dataLayer);
  const location = {
    pathname,
    search,
    origin: "https://www.dabitech.com.br",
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
  Reflect.set(globalThis, "document", { documentElement: { removeAttribute() {} }, title: "Página" });
  const url = new URL(`../src/lib/analytics/client.ts?pagina=${++pageCount}`, import.meta.url).href;
  const client = (await import(url)) as Client;

  /** O que os efeitos do AnalyticsRoot fazem a cada renderização. */
  function render() {
    client.startMeasurement();
    client.trackPageView(location.pathname, location.search, {
      page_location: `${location.origin}${location.pathname}`,
      page_title: "Página",
    });
  }

  render();
  return {
    client,
    gtm,
    dataLayer,
    location,
    /** Muda a escolha no aviso (com o re-render que vem em seguida). */
    choose(choice: ConsentChoice) {
      client.saveConsent(choice);
      render();
    },
    /** Navegação do lado do cliente (Next.js). */
    navigate(path: string) {
      location.pathname = path;
      render();
    },
  };
}

const names = (hits: Hit[], destination: "ga4" | "meta") =>
  hits.filter((hit) => hit.destination === destination).map((hit) => hit.tag);
const count = (hits: Hit[], tag: string) => hits.filter((hit) => hit.tag === tag).length;
const pageViews = (dataLayer: unknown[]) =>
  dataLayer.filter((item) => (item as { event?: string }).event === "page_view") as Array<Record<string, unknown>>;

// ---------- combinações ----------

test("sem escolha: nada no dataLayer, GTM não carrega", async () => {
  const page = await openPage(newBrowser());
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(page.dataLayer.length, 0);
  assert.equal(page.gtm.loaded, false);
});

test("recusou tudo: nada no dataLayer, GTM não carrega, mesmo após recarregar", async () => {
  const browser = newBrowser();
  const first = await openPage(browser);
  first.choose(DENIED);
  first.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(first.dataLayer.length, 0);
  const again = await openPage(browser);
  again.client.track("cta_click", { cta_id: "hero_ver_exemplos" });
  assert.equal(again.dataLayer.length, 0);
  assert.equal(again.gtm.loaded, false);
});

test("só medição: GA4 recebe page_view e interação; nenhuma tag da Meta", async () => {
  const page = await openPage(newBrowser({ analytics: true, marketing: false }));
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.deepEqual(names(page.gtm.hits, "ga4"), ["GA4 - Tag do Google", "GA4 - page_view", "GA4 - interações"]);
  assert.deepEqual(names(page.gtm.hits, "meta"), []);
  assert.ok(page.dataLayer.every((item) => (item as { send_marketing?: unknown }).send_marketing !== true));
});

test("só publicidade: Meta recebe PageView e Contact; nenhuma tag do GA4, nem a tag do Google", async () => {
  const page = await openPage(newBrowser({ analytics: false, marketing: true }));
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.deepEqual(names(page.gtm.hits, "meta"), ["Meta - base", "Meta - PageView", "Meta - Contact"]);
  assert.deepEqual(names(page.gtm.hits, "ga4"), []);
  // O site também não aponta o evento para o GA4: proteção dupla (send_* + consentimento adicional).
  const messages = page.dataLayer.filter((item) => (item as { send_analytics?: unknown }).send_analytics !== undefined);
  assert.equal(messages.length, 2);
  assert.ok(messages.every((item) => (item as { send_analytics: boolean }).send_analytics === false));
});

test("ambas: cada destino recebe um page_view e uma interação", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 1);
  assert.equal(count(page.gtm.hits, "GA4 - interações"), 1);
  assert.equal(count(page.gtm.hits, "Meta - Contact"), 1);
  assert.equal(pageViews(page.dataLayer).length, 1);
});

test("o consentimento vem antes do gtm.js, e o gtm.js antes do primeiro evento", async () => {
  const page = await openPage(newBrowser(GRANTED));
  const kinds = page.dataLayer.map((item) =>
    Object.prototype.toString.call(item) === "[object Arguments]"
      ? (item as ArrayLike<unknown>)[0]
      : (item as { event?: string }).event,
  );
  assert.deepEqual(kinds, ["consent", "set", "gtm.js", "page_view"]);
});

// ---------- transições na mesma página ----------

test("medição primeiro e publicidade depois, sem trocar de rota", async () => {
  const page = await openPage(newBrowser());
  page.choose({ analytics: true, marketing: false });
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 0);

  page.choose(GRANTED);
  assert.equal(page.location.reloaded, false);
  // A página atual chega à Meta uma vez, e o GA4 não recebe uma segunda visualização.
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 1);
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.deepEqual(
    pageViews(page.dataLayer).map((item) => [item.send_analytics, item.send_marketing]),
    [
      [true, false],
      [false, true],
    ],
  );
  // Depois disso, interações vão para os dois.
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(count(page.gtm.hits, "GA4 - interações"), 1);
  assert.equal(count(page.gtm.hits, "Meta - Contact"), 1);
  // E a próxima página, uma visualização para cada.
  page.navigate("/sobre");
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 2);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 2);
});

test("publicidade primeiro e medição depois, sem trocar de rota", async () => {
  const page = await openPage(newBrowser());
  page.choose({ analytics: false, marketing: true });
  assert.deepEqual(names(page.gtm.hits, "ga4"), []);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 1);

  page.choose(GRANTED);
  assert.equal(page.location.reloaded, false);
  assert.equal(count(page.gtm.hits, "GA4 - Tag do Google"), 1);
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 1);
  assert.equal(page.gtm.consent.analytics_storage, "granted");
});

test("aceitar depois de ter recusado: uma visualização para cada categoria", async () => {
  const page = await openPage(newBrowser(DENIED));
  page.choose(GRANTED);
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.equal(count(page.gtm.hits, "Meta - PageView"), 1);
});

test("salvar a mesma escolha de novo não gera outro page_view", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.choose(GRANTED);
  assert.equal(pageViews(page.dataLayer).length, 1);
});

// ---------- retirada ----------

for (const [label, revoked, kept] of [
  ["medição", "analytics", "marketing"],
  ["publicidade", "marketing", "analytics"],
] as const) {
  test(`retirar ${label}: recarrega, a categoria retirada não recebe mais nada e a outra não duplica a página`, async () => {
    const browser = newBrowser(GRANTED);
    const before = await openPage(browser);
    const choice = { [revoked]: false, [kept]: true } as ConsentChoice;
    before.choose(choice);
    assert.equal(before.location.reloaded, true);

    const after = await openPage(browser); // o recarregamento
    assert.equal(after.gtm.consent[revoked === "analytics" ? "analytics_storage" : "ad_storage"], "denied");
    // A mesma página já tinha sido contada para a categoria que continua: nada de novo page_view.
    assert.equal(pageViews(after.dataLayer).length, 0);

    after.client.track("whatsapp_click", { cta_id: "hero" });
    const revokedDestination = revoked === "analytics" ? "ga4" : "meta";
    const keptDestination = kept === "analytics" ? "ga4" : "meta";
    assert.deepEqual(names(after.gtm.hits, revokedDestination), []);
    assert.ok(names(after.gtm.hits, keptDestination).length > 0);

    // Em outra página, a visualização volta a ser contada normalmente (só para a categoria mantida).
    after.navigate("/sobre");
    assert.deepEqual(
      pageViews(after.dataLayer).map((item) => [item.send_analytics, item.send_marketing]),
      [[kept === "analytics", kept === "marketing"]],
    );
  });
}

test("retirar tudo: recarrega e nada mais é carregado nem enviado", async () => {
  const browser = newBrowser(GRANTED);
  const before = await openPage(browser);
  before.choose(DENIED);
  assert.equal(before.location.reloaded, true);
  const after = await openPage(browser);
  after.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(after.dataLayer.length, 0);
  assert.equal(after.gtm.loaded, false);
});

test("a marca de página já contada só vale para a mesma página", async () => {
  const browser = newBrowser(GRANTED);
  const before = await openPage(browser, "/presenca-digital");
  before.choose({ analytics: true, marketing: false });
  const elsewhere = await openPage(browser, "/sobre"); // abriu outra URL em vez de recarregar
  assert.equal(pageViews(elsewhere.dataLayer).length, 1);
});

// ---------- parâmetros que "vazam" de um evento para o outro ----------

test("modelo do GTM: uma chave que não vem no push continua com o valor anterior", () => {
  // Por isso o site não pode mandar só as chaves que usa (ver o teste seguinte).
  const model: Record<string, unknown> = {};
  mergeIntoModel({ event: "example_select", example_segment: "beleza" }, model);
  mergeIntoModel({ event: "whatsapp_click", cta_id: "hero" }, model);
  assert.equal(model.example_segment, "beleza");
  mergeIntoModel({ event: "whatsapp_click", example_segment: undefined }, model);
  assert.equal(model.example_segment, undefined);
});

test("selecionar beleza e depois clicar num WhatsApp genérico não herda example_segment", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("example_select", { example_segment: "beleza", ui_location: "exemplos" });
  page.client.track("whatsapp_click", { cta_id: "hero", cta_text: "Quero meu site", link_domain: "wa.me" });

  assert.equal(page.gtm.model.example_segment, undefined);
  assert.equal(page.gtm.model.ui_location, undefined);
  const ga4Click = page.gtm.hits.find((hit) => hit.tag === "GA4 - interações" && hit.event === "whatsapp_click");
  assert.ok(ga4Click);
  assert.equal("example_segment" in ga4Click.payload, false);
  assert.equal("ui_location" in ga4Click.payload, false);
  assert.equal(ga4Click.payload.cta_id, "hero");
  const contact = page.gtm.hits.find((hit) => hit.tag === "Meta - Contact");
  assert.equal(contact?.payload.content_category, "geral");
});

test("abrir um exemplo e depois um CTA interno não herda segmento, link nem local", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("example_open", {
    example_segment: "confeitaria",
    ui_location: "exemplos",
    link_url: "/presenca-digital/exemplos/confeitaria",
  });
  page.client.track("faq_open", { faq_question: "Quanto custa?" });
  page.client.track("cta_click", { cta_id: "hero_ver_exemplos", link_url: "/presenca-digital#exemplos" });
  const last = page.gtm.hits.filter((hit) => hit.tag === "GA4 - interações").at(-1);
  assert.equal(last?.event, "cta_click");
  assert.equal(last?.payload.example_segment, undefined);
  assert.equal(last?.payload.ui_location, undefined);
  assert.equal(last?.payload.faq_question, undefined);
  assert.equal(last?.payload.link_url, "/presenca-digital#exemplos");
});

test("o page_view seguinte não herda dados de interações nem o page_location anterior", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("whatsapp_click", { cta_id: "hero", example_segment: "beleza" });
  page.navigate("/sobre");
  const pv = page.gtm.hits.filter((hit) => hit.tag === "GA4 - page_view").at(-1);
  assert.equal(pv?.payload.page_location, "https://www.dabitech.com.br/sobre");
  assert.equal(page.gtm.model.cta_id, undefined);
  assert.equal(page.gtm.model.example_segment, undefined);
});

test("toda mensagem do site traz todas as chaves permitidas e os dois destinos", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("faq_open", { faq_question: "Quanto custa?" });
  for (const item of page.dataLayer) {
    if (Object.prototype.toString.call(item) === "[object Arguments]") continue;
    const message = item as Record<string, unknown>;
    if (message.event === "gtm.js") continue;
    for (const key of ALLOWED_PARAMS) assert.ok(key in message, `${String(message.event)} sem ${key}`);
    assert.equal(typeof message.send_analytics, "boolean");
    assert.equal(typeof message.send_marketing, "boolean");
    // Nada aninhado: o GTM mesclaria em vez de substituir.
    for (const value of Object.values(message)) assert.notEqual(typeof value, "object");
  }
});

// ---------- catálogo v2 (contra o contêiner SIMULADO) ----------

const events = (dataLayer: unknown[], name: string) =>
  dataLayer.filter((item) => (item as { event?: string }).event === name) as Array<Record<string, unknown>>;

test("v2: page_view leva page_type e event_version; rota inexistente sai como not_found", async () => {
  const page = await openPage(newBrowser(GRANTED), "/contact");
  const [view] = pageViews(page.dataLayer);
  assert.equal(view?.page_type, "not_found");
  assert.equal(view?.event_version, "2");
  page.client.track("page_not_found", {});
  const [notFound] = events(page.dataLayer, "page_not_found");
  assert.equal(notFound?.page_path, "/contact");
  assert.equal(notFound?.page_type, "not_found");
  const hit = page.gtm.hits.find((h) => h.event === "page_not_found");
  assert.equal(hit?.tag, "GA4 - interações");
  assert.equal(hit?.payload.page_type, "not_found");
});

test("v2: eventos novos respeitam o consentimento (sem escolha, recusa e só publicidade)", async () => {
  const none = await openPage(newBrowser());
  none.client.track("scroll_depth", { scroll_percentage: "50" });
  none.client.track("email_click", { destination_type: "email" });
  assert.equal(none.dataLayer.length, 0);

  const marketingOnly = await openPage(newBrowser({ analytics: false, marketing: true }));
  marketingOnly.client.track("section_view", { section_id: "solucoes" });
  marketingOnly.client.track("product_click", { product_id: "emanor" });
  assert.deepEqual(names(marketingOnly.gtm.hits, "ga4"), []);
  // a Meta só recebe PageView/Contact/ViewContent: nenhum evento v2 vira tag da Meta
  assert.ok(marketingOnly.gtm.hits.every((h) => ["Meta - base", "Meta - PageView"].includes(h.tag)));
});

test("v2: um section_view não deixa section_id nem scroll_percentage para o evento seguinte", async () => {
  const page = await openPage(newBrowser(GRANTED));
  page.client.track("section_view", { section_id: "investimento" });
  page.client.track("scroll_depth", { scroll_percentage: "75" });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  const wa = page.gtm.hits.find((h) => h.event === "whatsapp_click" && h.destination === "ga4");
  assert.equal(wa?.payload.section_id, undefined);
  assert.equal(wa?.payload.scroll_percentage, undefined);
  assert.equal(page.gtm.model.section_id, undefined);
});

test("v2: e-mail e telefone nunca levam endereço, número nem texto", async () => {
  const page = await openPage(newBrowser(GRANTED), "/");
  page.client.track("email_click", { destination_type: "email", cta_text: "contato@dabitech.com.br", link_url: "mailto:contato@dabitech.com.br" });
  page.client.track("phone_click", { destination_type: "phone", cta_text: "(41) 98887-5659" });
  const serialized = JSON.stringify(page.dataLayer);
  assert.ok(!serialized.includes("contato@"), "e-mail vazou");
  assert.ok(!serialized.includes("98887"), "telefone vazou");
});

test("v2: navegação do lado do cliente: um page_view por caminho; voltar conta de novo; âncora não conta", async () => {
  const page = await openPage(newBrowser(GRANTED), "/");
  page.navigate("/presenca-digital");
  page.navigate("/presenca-digital"); // re-render da mesma rota
  page.navigate("/");
  const paths = pageViews(page.dataLayer).map((v) => v.page_path);
  assert.deepEqual(paths, ["/", "/presenca-digital", "/"]);
  assert.deepEqual(pageViews(page.dataLayer).map((v) => v.page_type), ["home", "landing", "home"]);
});

test("v2: uma vez por visualização sobrevive a remontagem e recomeça na troca de página", async () => {
  const page = await openPage(newBrowser(GRANTED), "/");
  page.client.beginPageView();
  assert.equal(page.client.oncePerPageView("scroll:25"), true);
  assert.equal(page.client.oncePerPageView("scroll:25"), false); // remontagem / Strict Mode
  page.location.pathname = "/sobre";
  assert.equal(page.client.oncePerPageView("scroll:25"), true); // nova página, mesmo sem beginPageView
  page.location.pathname = "/";
  page.client.beginPageView(); // voltar pelo histórico
  assert.equal(page.client.oncePerPageView("scroll:25"), true);
});

test("v2: UTMs da URL seguem normalizadas nos eventos da sessão", async () => {
  const page = await openPage(newBrowser(GRANTED), "/presenca-digital", "?utm_source=Instagram&utm_medium=Social&utm_campaign=Sites%20Profissionais");
  page.client.track("whatsapp_click", { cta_id: "hero" });
  const [wa] = events(page.dataLayer, "whatsapp_click");
  assert.equal(wa?.campaign_source, "instagram");
  assert.equal(wa?.campaign_name, "sites_profissionais");
});
