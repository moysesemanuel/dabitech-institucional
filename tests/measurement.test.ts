// Cenários de consentimento e de dataLayer, de ponta a ponta entre o site e um contêiner SIMULADO.
//
// O que é real: o código do site (src/lib/analytics/client.ts) rodando com um window falso.
// O que é simulado: o GTM (tests/helpers/gtm-simulator.ts), com o modelo de dados e as regras de
// disparo documentadas em docs/medicao.md. Estes testes não substituem um teste com contêiner real.
//
// O navegador falso e as "páginas" ficam em tests/helpers/fake-browser.ts.

import test from "node:test";
import assert from "node:assert/strict";
import { mergeIntoModel, type Hit } from "./helpers/gtm-simulator.ts";
import { CookieJar, newBrowser, openPage } from "./helpers/fake-browser.ts";
import { DENIED, GRANTED, type ConsentChoice } from "../src/lib/analytics/consent.ts";
import { ALLOWED_PARAMS } from "../src/lib/analytics/events.ts";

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
  page.client.markNotFound();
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
  assert.equal(page.client.oncePerPageView("scroll:25"), true);
  assert.equal(page.client.oncePerPageView("scroll:25"), false); // remontagem / Strict Mode
  page.location.pathname = "/sobre";
  assert.equal(page.client.oncePerPageView("scroll:25"), true); // nova página
  page.location.pathname = "/";
  assert.equal(page.client.oncePerPageView("scroll:25"), true); // voltar pelo histórico
  assert.equal(page.client.oncePerPageView("scroll:25"), false);
});

test("v2: UTMs da URL seguem normalizadas nos eventos da sessão", async () => {
  const page = await openPage(newBrowser(GRANTED), "/presenca-digital", "?utm_source=Instagram&utm_medium=Social&utm_campaign=Sites%20Profissionais");
  page.client.track("whatsapp_click", { cta_id: "hero" });
  const [wa] = events(page.dataLayer, "whatsapp_click");
  assert.equal(wa?.campaign_source, "instagram");
  assert.equal(wa?.campaign_name, "sites_profissionais");
});

// ---------- revisão integral: URLs, ordem, 404, campanha, cookies ----------

const SITE = "https://www.dabitech.com.br";
const siteMessages = (dataLayer: unknown[]) =>
  dataLayer.filter(
    (item) => Object.prototype.toString.call(item) !== "[object Arguments]" && typeof (item as { send_analytics?: unknown }).send_analytics === "boolean",
  ) as Array<Record<string, unknown>>;
const kinds = (dataLayer: unknown[]) =>
  dataLayer.map((item) =>
    Object.prototype.toString.call(item) === "[object Arguments]" ? (item as ArrayLike<unknown>)[0] : (item as { event?: string }).event,
  );

test("page_location e page_path saem da mesma regra (caminho com dado pessoal, query e maiúsculas)", async () => {
  const page = await openPage(
    newBrowser(GRANTED),
    "/Contato/fulano%40exemplo.com/",
    "?email=a%40b.com&gclid=GCLIDVALOR&fbclid=FBCLIDVALOR&interno=0&utm_source=Instagram&utm_campaign=Black%20Friday",
  );
  page.client.track("whatsapp_click", { cta_id: "hero", link_domain: "wa.me" });
  for (const message of siteMessages(page.dataLayer)) {
    assert.equal(message.page_path, "/contato/(removido)");
    assert.equal(message.page_location, `${SITE}/contato/(removido)?utm_source=instagram&utm_campaign=black_friday`);
  }
  const serialized = JSON.stringify(page.dataLayer);
  for (const leak of ["fulano", "a%40b", "gclid", "fbclid", "GCLIDVALOR", "FBCLIDVALOR", "interno"]) {
    assert.ok(!serialized.includes(leak), `vazou ${leak}`);
  }
});

test("toda tag do GA4 recebe page_location e page_referrer limpos (nunca a URL crua do navegador)", async () => {
  const page = await openPage(newBrowser(GRANTED), "/presenca-digital", "?utm_source=x&token=segredo", {
    referrer: "https://mail.example.com/u/0/?q=fulano%40x.com",
  });
  page.client.track("cta_click", { cta_id: "hero_ver_exemplos" });
  const ga4 = page.gtm.hits.filter((hit) => hit.destination === "ga4");
  assert.ok(ga4.length >= 3);
  for (const hit of ga4) {
    assert.equal(hit.payload.page_location, `${SITE}/presenca-digital?utm_source=x`, hit.tag);
    assert.equal(hit.payload.page_referrer, "https://mail.example.com/", hit.tag);
  }
});

test("page_referrer: primeira página usa a origem externa; navegação interna usa a página anterior sem query", async () => {
  const page = await openPage(newBrowser(GRANTED), "/", "?utm_source=google", { referrer: "https://www.google.com/search?q=dabi" });
  page.navigate("/presenca-digital");
  page.client.track("scroll_depth", { scroll_percentage: "25" });
  page.navigate("/sobre");
  const views = pageViews(page.dataLayer);
  assert.deepEqual(
    views.map((v) => v.page_referrer),
    ["https://www.google.com/", `${SITE}/`, `${SITE}/presenca-digital`],
  );
  const [scroll] = events(page.dataLayer, "scroll_depth");
  assert.equal(scroll?.page_referrer, `${SITE}/`);
  assert.equal(scroll?.page_location, `${SITE}/presenca-digital`);
  // a UTM da entrada segue como campanha da sessão, mas não no page_location das páginas seguintes
  assert.equal(views[2]?.page_location, `${SITE}/sobre`);
  assert.equal(views[2]?.campaign_source, "google");
});

test("acesso direto: sem referrer, page_referrer fica vazio (undefined)", async () => {
  const page = await openPage(newBrowser(GRANTED), "/");
  const [view] = pageViews(page.dataLayer);
  assert.equal("page_referrer" in view!, true);
  assert.equal(view?.page_referrer, undefined);
});

test("chamador não consegue injetar caminho, URL, link externo nem texto livre", async () => {
  const page = await openPage(newBrowser(GRANTED), "/sobre");
  page.client.track("cta_click", {
    page_path: "/fulano@x.com",
    page_location: "https://evil.example/?email=fulano%40x.com",
    page_referrer: "https://evil.example/a?b=c",
    link_url: "https://evil.example/?q=1",
    cta_text: "https://wa.me/5541988875659?text=Meu%20nome%20%C3%A9%20Fulano",
    faq_question: "fulano@x.com",
    cta_id: "Olá, sou o Fulano",
  });
  const [click] = events(page.dataLayer, "cta_click");
  assert.equal(click?.page_path, "/sobre");
  assert.equal(click?.page_location, `${SITE}/sobre`);
  assert.equal(click?.page_referrer, undefined);
  assert.equal(click?.link_url, undefined);
  assert.equal(click?.cta_text, undefined);
  assert.equal(click?.faq_question, undefined);
  assert.equal(click?.cta_id, undefined);
  assert.ok(!JSON.stringify(page.dataLayer).includes("evil"));
});

test("ordem: evento de componente filho antes dos efeitos do AnalyticsRoot ainda sai depois do consentimento e do gtm.js", async () => {
  const page = await openPage(newBrowser(GRANTED), "/", "", {
    beforeRender: (client) => client.track("section_view", { section_id: "solucoes" }),
  });
  assert.deepEqual(kinds(page.dataLayer), ["consent", "set", "gtm.js", "section_view", "page_view"]);
  assert.equal(count(page.gtm.hits, "GA4 - interações"), 1);
});

test("404: page_not_found sai depois do page_view, uma vez, mesmo com o efeito da página antes do AnalyticsRoot", async () => {
  const page = await openPage(newBrowser(GRANTED), "/contact", "", { beforeRender: (client) => client.markNotFound() });
  assert.deepEqual(kinds(page.dataLayer), ["consent", "set", "gtm.js", "page_view", "page_not_found"]);
  page.client.markNotFound(); // remontagem / Strict Mode
  page.choose(GRANTED); // mesma escolha de novo
  assert.equal(events(page.dataLayer, "page_not_found").length, 1);
});

test("404: autorizar depois, na mesma página, envia page_view e page_not_found; categoria a categoria", async () => {
  const page = await openPage(newBrowser(), "/contact", "", { beforeRender: (client) => client.markNotFound() });
  assert.equal(page.dataLayer.length, 0);
  page.choose({ analytics: true, marketing: false });
  page.choose(GRANTED);
  assert.deepEqual(
    events(page.dataLayer, "page_not_found").map((item) => [item.send_analytics, item.send_marketing]),
    [
      [true, false],
      [false, true],
    ],
  );
  assert.deepEqual(kinds(page.dataLayer).filter((k) => k === "page_view" || k === "page_not_found"), [
    "page_view",
    "page_not_found",
    "page_view",
    "page_not_found",
  ]);
});

test("404: navegar para outra página não leva page_not_found junto", async () => {
  const page = await openPage(newBrowser(GRANTED), "/contact", "", { beforeRender: (client) => client.markNotFound() });
  page.navigate("/sobre");
  assert.equal(events(page.dataLayer, "page_not_found").length, 1);
  assert.equal(pageViews(page.dataLayer).length, 2);
});

test("404: sair e voltar à mesma 404 pelo histórico conta de novo (o efeito da 404 roda antes do AnalyticsRoot)", async () => {
  const page = await openPage(newBrowser(GRANTED), "/contact", "", { beforeRender: (client) => client.markNotFound() });
  page.navigate("/sobre");
  page.location.pathname = "/contact";
  page.client.markNotFound(); // efeito do componente da 404, antes do page_view
  page.navigate("/contact");
  assert.deepEqual(kinds(page.dataLayer).filter((k) => k === "page_view" || k === "page_not_found"), [
    "page_view",
    "page_not_found",
    "page_view",
    "page_view",
    "page_not_found",
  ]);
});

test("404: ao retirar uma categoria, a página recarregada não repete page_not_found na que continua", async () => {
  const browser = newBrowser(GRANTED);
  const before = await openPage(browser, "/contact", "", { beforeRender: (client) => client.markNotFound() });
  before.choose({ analytics: true, marketing: false });
  const after = await openPage(browser, "/contact", "", { beforeRender: (client) => client.markNotFound() });
  assert.equal(events(after.dataLayer, "page_not_found").length, 0);
  assert.equal(pageViews(after.dataLayer).length, 0);
});

test("campanha: antes do consentimento fica só na memória; depois, vai para o sessionStorage", async () => {
  const browser = newBrowser();
  const page = await openPage(browser, "/presenca-digital", "?utm_source=Instagram&utm_medium=social");
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(browser.session.getItem("dabi-campaign"), null);
  page.navigate("/sobre"); // navegação interna, ainda sem escolha
  assert.equal(browser.session.getItem("dabi-campaign"), null);
  page.choose(GRANTED);
  const [view] = pageViews(page.dataLayer);
  assert.equal(view?.campaign_source, "instagram");
  assert.equal(view?.page_location, `${SITE}/sobre`);
  assert.deepEqual(JSON.parse(browser.session.getItem("dabi-campaign") ?? "{}"), {
    campaign_source: "instagram",
    campaign_medium: "social",
  });
});

test("campanha: valor adulterado no sessionStorage é limpo na leitura", async () => {
  const browser = newBrowser(GRANTED);
  browser.session.setItem("dabi-campaign", JSON.stringify({ campaign_source: "fulano@x.com", campaign_name: "Black Friday", outro: "x" }));
  const page = await openPage(browser, "/");
  const [view] = pageViews(page.dataLayer);
  assert.equal(view?.campaign_source, undefined);
  assert.equal(view?.campaign_name, "black_friday");
  assert.ok(!JSON.stringify(page.dataLayer).includes("fulano"));
});

test("retirar consentimento apaga os cookies da categoria retirada (e só deles)", async () => {
  const cookies = new CookieJar();
  for (const name of ["_ga", "_ga_ABC123", "_gcl_au", "_fbp", "outro"]) cookies.jar.set(name, "1");
  const browser = newBrowser(GRANTED);
  const page = await openPage(browser, "/", "", { cookies });
  page.choose({ analytics: false, marketing: true });
  assert.deepEqual([...cookies.jar.keys()].sort(), ["_fbp", "_gcl_au", "outro"]);
  assert.ok(cookies.writes.some((w) => w.includes("Domain=.dabitech.com.br")));
  const again = await openPage(browser, "/", "", { cookies });
  again.choose(DENIED);
  assert.deepEqual([...cookies.jar.keys()], ["outro"]);
});

test("escolha recusada salva: cookies antigos das ferramentas são apagados ao abrir a página", async () => {
  const cookies = new CookieJar();
  cookies.jar.set("_ga", "1");
  cookies.jar.set("_fbp", "1");
  await openPage(newBrowser({ analytics: true, marketing: false }), "/", "", { cookies });
  assert.deepEqual([...cookies.jar.keys()], ["_ga"]);
});

test("sem contêiner configurado: nada vai ao dataLayer, mesmo com escolha salva", async () => {
  const page = await openPage(newBrowser(GRANTED), "/", "", { beforeRender: (client) => client.setMeasurementEnabled(false) });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(page.dataLayer.length, 0);
  assert.equal(page.gtm.loaded, false);
});

test("WhatsApp: a mensagem do link nunca chega ao dataLayer", async () => {
  const page = await openPage(newBrowser(GRANTED), "/presenca-digital");
  page.client.track("whatsapp_click", {
    cta_id: "hero",
    cta_text: "Quero meu site",
    link_domain: "wa.me",
    link_url: "https://wa.me/5541988875659?text=Ol%C3%A1%2C%20quero%20um%20site",
  });
  const serialized = JSON.stringify(page.dataLayer);
  assert.ok(!serialized.includes("text="));
  assert.ok(!serialized.includes("5541988875659"));
  const [wa] = events(page.dataLayer, "whatsapp_click");
  assert.equal(wa?.link_domain, "wa.me");
  assert.equal(wa?.cta_text, "Quero meu site");
});

test("voltar e avançar no histórico: um page_view por página, com referrer da página anterior", async () => {
  const page = await openPage(newBrowser(GRANTED), "/");
  page.navigate("/sobre");
  page.navigate("/"); // voltar
  page.navigate("/sobre"); // avançar
  assert.deepEqual(pageViews(page.dataLayer).map((v) => [v.page_path, v.page_referrer]), [
    ["/", undefined],
    ["/sobre", `${SITE}/`],
    ["/", `${SITE}/sobre`],
    ["/sobre", `${SITE}/`],
  ]);
});

// ---------- escolha feita em outra aba (evento storage) ----------

test("outra aba retira a medição: esta aba para de enviar ao GA4, apaga _ga e recarrega sem contar a página de novo", async () => {
  const cookies = new CookieJar();
  for (const name of ["_ga", "_ga_ABC123", "_fbp"]) cookies.jar.set(name, "1");
  const browser = newBrowser(GRANTED);
  const page = await openPage(browser, "/", "", { cookies });
  page.otherTabChooses({ analytics: false, marketing: true });
  assert.equal(page.location.reloaded, true);
  assert.equal(page.client.getConsent()?.analytics, false);
  assert.deepEqual([...cookies.jar.keys()], ["_fbp"]);
  // Até o recarregamento terminar, nada mais vai para o GA4.
  const before = page.gtm.hits.length;
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.deepEqual(names(page.gtm.hits.slice(before), "ga4"), []);
  assert.equal(pageViews(page.dataLayer).length, 1);
  const after = await openPage(browser, "/", "", { cookies }); // o recarregamento
  assert.equal(pageViews(after.dataLayer).length, 0);
  assert.equal(after.gtm.consent.analytics_storage, "denied");
});

test("outra aba recusa tudo ou apaga a escolha: esta aba para de enviar e recarrega", async () => {
  for (const next of [DENIED, null]) {
    const browser = newBrowser(GRANTED);
    const page = await openPage(browser);
    page.otherTabChooses(next);
    assert.equal(page.location.reloaded, true);
    const sent = page.dataLayer.length;
    page.client.track("whatsapp_click", { cta_id: "hero" });
    assert.equal(page.dataLayer.length, sent);
    const after = await openPage(browser);
    after.client.track("whatsapp_click", { cta_id: "hero" });
    assert.equal(after.dataLayer.length, 0);
    assert.equal(after.gtm.loaded, false);
  }
});

test("outra aba aceita: esta aba fecha o aviso, carrega o GTM e conta a página atual uma vez, sem recarregar", async () => {
  const page = await openPage(newBrowser());
  assert.equal(page.dataLayer.length, 0);
  page.otherTabChooses(GRANTED);
  assert.equal(page.location.reloaded, false);
  assert.equal(page.gtm.loaded, true);
  assert.equal(pageViews(page.dataLayer).length, 1);
  // O mesmo valor gravado de novo (outra aba salvou a mesma escolha) não gera outro page_view.
  page.otherTabChooses(GRANTED);
  assert.equal(pageViews(page.dataLayer).length, 1);
});

// ---- Ferramentas declaradas uma a uma (NEXT_PUBLIC_GA4_ACTIVE / NEXT_PUBLIC_META_PIXEL_ACTIVE) ----

const GA4_ONLY = { analytics: true, marketing: false };
const META_ONLY = { analytics: false, marketing: true };

test("só o GA4 ativo: uma escolha de tudo vale só para medição; nada da Meta", async () => {
  const page = await openPage(newBrowser(GRANTED), "/", "", { beforeRender: (client) => client.setActiveTools(GA4_ONLY) });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.deepEqual(page.client.getConsent(), { analytics: true, marketing: false });
  assert.deepEqual(names(page.gtm.hits, "meta"), []);
  assert.equal(count(page.gtm.hits, "GA4 - page_view"), 1);
  assert.ok(page.dataLayer.every((item) => (item as { send_marketing?: unknown }).send_marketing !== true));
});

test("só o GA4 ativo e o visitante aceitou só publicidade: o GTM nem carrega", async () => {
  const page = await openPage(newBrowser(META_ONLY), "/", "", { beforeRender: (client) => client.setActiveTools(GA4_ONLY) });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(page.gtm.loaded, false);
  assert.equal(page.gtm.hits.length, 0);
});

test("só o Meta Pixel ativo: aceitar só publicidade não envia nada ao GA4", async () => {
  const page = await openPage(newBrowser(META_ONLY), "/", "", { beforeRender: (client) => client.setActiveTools(META_ONLY) });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.deepEqual(names(page.gtm.hits, "ga4"), []);
  assert.deepEqual(names(page.gtm.hits, "meta"), ["Meta - base", "Meta - PageView", "Meta - Contact"]);
});

test("nenhuma ferramenta ativa (só o ID do GTM): nada vai ao dataLayer", async () => {
  const page = await openPage(newBrowser(GRANTED), "/", "", {
    beforeRender: (client) => client.setActiveTools({ analytics: false, marketing: false }),
  });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  assert.equal(page.dataLayer.length, 0);
  assert.equal(page.gtm.loaded, false);
});
