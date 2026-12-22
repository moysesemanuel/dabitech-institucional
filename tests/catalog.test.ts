// Catálogo v2 da medição: funções puras (tipos de página, caminhos, cliques, rolagem, UTMs e intenção do CTA).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CATALOG_VERSION,
  classifyClick,
  internalLinkPath,
  safeHash,
  ctaTypeFor,
  newScrollMarks,
  normalizePath,
  normalizeUtm,
  pageTypeFor,
  scrollPercent,
  SERVICE_IDS,
  TRACKED_SECTIONS,
} from "../src/lib/analytics/catalog.ts";
import { ALLOWED_PARAMS, buildEvent, campaignFromSearch, EVENT_NAMES, pageLocation } from "../src/lib/analytics/events.ts";

const ORIGIN = "https://www.dabitech.com.br";
const click = (href: string, extra: Partial<Parameters<typeof classifyClick>[0]> = {}) =>
  classifyClick({ href, origin: ORIGIN, region: "pagina", inNav: false, ...extra });

describe("páginas", () => {
  it("normaliza caminhos sem query, fragmento, barra final ou maiúsculas", () => {
    assert.equal(normalizePath("/Presenca-Digital/?utm_source=x#exemplos"), "/presenca-digital");
    assert.equal(normalizePath("//sobre//"), "/sobre");
    assert.equal(normalizePath(""), "/");
    assert.equal(normalizePath("/" + "a".repeat(300)).length, 100);
  });

  it("trechos com cara de dado pessoal viram (removido), o resto do caminho fica", () => {
    assert.equal(normalizePath("/contato/fulano@exemplo.com"), "/contato/(removido)");
    assert.equal(normalizePath("/cliente/41988875659"), "/cliente/(removido)");
    assert.equal(normalizePath("/contato/fulano%40exemplo.com"), "/contato/(removido)");
    assert.equal(normalizePath("/cpf/123.456.789-09/editar"), "/cpf/(removido)/editar");
    assert.equal(normalizePath("/empresa/12.345.678%2F0001-90"), "/empresa/(removido)");
    // número longo dividido entre trechos com espaço: o caminho inteiro sai
    assert.equal(normalizePath("/ligar/41 98887 5659"), "/ligar/(removido)");
  });

  it("tokens e identificadores no caminho viram (removido); slugs comuns ficam", () => {
    assert.equal(normalizePath("/reset/3f2504e0-4f89-11d3-9a0c-0305e82c3301"), "/reset/(removido)");
    assert.equal(normalizePath("/convite/a1b2c3d4e5f6a7b8c9d0"), "/convite/(removido)");
    assert.equal(normalizePath("/k/x7Gk2LmQ9pR4sT8vW1zY"), "/k/(removido)");
    assert.equal(normalizePath("/presenca-digital/exemplos/residencial"), "/presenca-digital/exemplos/residencial");
    assert.equal(normalizePath("/blog/sites-profissionais-2026"), "/blog/sites-profissionais-2026");
  });

  it("sem parâmetros de matriz (;jsessionid=...)", () => {
    assert.equal(normalizePath("/sobre;jsessionid=ABC123"), "/sobre");
  });

  it("tipo de página: só as rotas reais; o resto é not_found", () => {
    assert.equal(pageTypeFor("/"), "home");
    assert.equal(pageTypeFor("/sobre"), "about");
    assert.equal(pageTypeFor("/presenca-digital/"), "landing");
    assert.equal(pageTypeFor("/presenca-digital/exemplos/beleza"), "example");
    assert.equal(pageTypeFor("/presenca-digital/exemplos/inventado"), "not_found");
    for (const probe of ["/contact", "/contact-us", "/contacts", "/contactus", "/get-in-touch", "/sitemap-index.xml", "/carreiras"]) {
      assert.equal(pageTypeFor(probe), "not_found", probe);
    }
  });
});

describe("cliques: um único evento por clique, sem dados pessoais", () => {
  it("WhatsApp, e-mail e telefone", () => {
    assert.equal(click("https://wa.me/5541988875659?text=Ol%C3%A1")?.event, "whatsapp_click");
    const email = click("mailto:contato@dabitech.com.br");
    assert.deepEqual(email, { event: "email_click", destination_type: "email" });
    const phone = click("tel:+5541988875659");
    assert.deepEqual(phone, { event: "phone_click", destination_type: "phone" });
    // nenhum valor do resultado traz o endereço ou o número
    assert.ok(!JSON.stringify([email, phone]).match(/dabitech\.com\.br|98887|5541/));
  });

  it("redes sociais, inclusive com www, m. e l. e o perfil do fundador", () => {
    assert.deepEqual(click("https://www.linkedin.com/company/dabi-tech-digital-solutions"), {
      event: "social_click",
      destination_type: "social",
      social_network: "linkedin",
    });
    assert.equal(click("https://www.instagram.com/dabitech.br/")?.event, "social_click");
    assert.equal(click("https://m.facebook.com/profile.php?id=1")?.event, "social_click");
    assert.equal(click("https://www.linkedin.com/in/fundador")?.event, "social_click");
  });

  it("produtos próprios são product_click, outros domínios outbound_click só com o domínio", () => {
    assert.deepEqual(click("https://emanor.dabitech.com.br/"), { event: "product_click", destination_type: "product", product_id: "emanor" });
    assert.deepEqual(click("https://dabi-price-3d.vercel.app/"), { event: "product_click", destination_type: "product", product_id: "dabi_price" });
    assert.deepEqual(click("https://exemplo.org/caminho?email=a%40b.com"), {
      event: "outbound_click",
      destination_type: "external",
      link_domain: "exemplo.org",
    });
  });

  it("internos: card de serviço, navegação; âncoras comuns não geram evento", () => {
    assert.deepEqual(click(`${ORIGIN}/presenca-digital`, { solutionId: "presenca" }), {
      event: "service_click",
      destination_type: "internal",
      service_id: "presenca_digital",
      link_url: "/presenca-digital",
    });
    assert.deepEqual(click(`${ORIGIN}/#solucoes`, { inNav: true }), {
      event: "navigation_click",
      destination_type: "internal",
      link_url: "/#solucoes",
    });
    assert.equal(click(`${ORIGIN}/#solucoes`), null);
    // link interno: nunca a query, e só âncora simples
    assert.deepEqual(click(`${ORIGIN}/Sobre/?email=a%40b.com#Contato`, { inNav: true }), {
      event: "navigation_click",
      destination_type: "internal",
      link_url: "/sobre#contato",
    });
    assert.equal(
      (click(`${ORIGIN}/sobre#token=abc&email=a@b.com`, { inNav: true }) as { link_url: string }).link_url,
      "/sobre",
    );
    assert.equal(click("javascript:void(0)"), null);
    assert.equal(click("não é url"), null);
  });

  it("todo serviço do catálogo tem service_id estável", () => {
    assert.deepEqual(Object.values(SERVICE_IDS).sort(), ["dabi_price", "emanor", "presenca_digital", "sistema_sob_medida"]);
  });
});

describe("links internos", () => {
  it("internalLinkPath: caminho normalizado e âncora simples", () => {
    assert.equal(internalLinkPath(new URL(`${ORIGIN}/presenca-digital/?x=1#exemplos`)), "/presenca-digital#exemplos");
    assert.equal(internalLinkPath(new URL(`${ORIGIN}/cliente/41988875659`)), "/cliente/(removido)");
    assert.equal(safeHash("#contato"), "#contato");
    assert.equal(safeHash("#a@b.com"), "");
    assert.equal(safeHash("#" + "a".repeat(60)), "");
    assert.equal(safeHash(""), "");
  });
});

describe("rolagem", () => {
  it("percentual com tolerância no fim e páginas sem rolagem", () => {
    assert.equal(scrollPercent(0, 800, 800), 100);
    assert.equal(scrollPercent(0, 800, 4000), 0);
    assert.equal(scrollPercent(1600, 800, 4000), 50);
    assert.equal(scrollPercent(3198, 800, 4000), 100);
  });

  it("marcos novos só uma vez", () => {
    assert.deepEqual(newScrollMarks(60, new Set()), [25, 50]);
    assert.deepEqual(newScrollMarks(95, new Set([25, 50])), [75, 90]);
    assert.deepEqual(newScrollMarks(100, new Set([25, 50, 75, 90, 100])), []);
    assert.deepEqual(newScrollMarks(10, new Set()), []);
  });
});

describe("campanhas", () => {
  it("normaliza UTMs: minúsculas, sem acento, separador _, 60 caracteres", () => {
    assert.equal(normalizeUtm("  Instagram "), "instagram");
    assert.equal(normalizeUtm("Sites Profissionais / Dezembro"), "sites_profissionais_dezembro");
    assert.equal(normalizeUtm("Promoção%20Verão"), "promocao_verao"); // contrato v1 decodifica %XX
    assert.equal(normalizeUtm("x".repeat(90))?.length, 60);
    assert.equal(normalizeUtm("<script>"), "script");
    assert.equal(normalizeUtm("___"), undefined);
    assert.equal(normalizeUtm(null), undefined);
  });

  it("descarta UTMs com e-mail ou número longo", () => {
    assert.equal(normalizeUtm("fulano@exemplo.com"), undefined);
    assert.equal(normalizeUtm("41 98887-5659"), undefined);
  });

  it("campaignFromSearch e page_location usam os valores normalizados", () => {
    assert.deepEqual(campaignFromSearch("?utm_source=Google&utm_medium=Business%20Profile&utm_campaign=Contato"), {
      campaign_source: "google",
      campaign_medium: "business_profile",
      campaign_name: "contato",
    });
    assert.equal(
      pageLocation(ORIGIN, "/", "?utm_source=LinkedIn&utm_campaign=Sistemas%20Personalizados&gclid=abc"),
      `${ORIGIN}/?utm_source=linkedin&utm_campaign=sistemas_personalizados`,
    );
  });
});

describe("intenção do CTA de WhatsApp", () => {
  it("landing = pedido de orçamento; exemplos = interesse no modelo; sob medida = orçamento; resto = contato", () => {
    assert.equal(ctaTypeFor({ pageType: "landing", ctaId: "investimento" }), "quote_request");
    assert.equal(ctaTypeFor({ pageType: "landing", ctaId: "exemplos_quero_assim", segment: "beleza" }), "example_interest");
    assert.equal(ctaTypeFor({ pageType: "example", ctaId: "exemplo_contato", segment: "beleza" }), "example_interest");
    assert.equal(ctaTypeFor({ pageType: "home", ctaId: "solucoes", solutionId: "custom" }), "quote_request");
    assert.equal(ctaTypeFor({ pageType: "home", ctaId: "como-trabalhamos" }), "quote_request");
    assert.equal(ctaTypeFor({ pageType: "home", ctaId: "cabecalho" }), "contact");
    assert.equal(ctaTypeFor({ pageType: "about", ctaId: "contato" }), "contact");
  });
});

describe("catálogo de eventos", () => {
  it("todo evento leva event_version", () => {
    assert.equal(buildEvent("scroll_depth", { scroll_percentage: "50" })?.event_version, CATALOG_VERSION);
  });

  it("eventos v2 conhecidos; eventos de formulário e lead não existem (o site não tem formulário)", () => {
    for (const name of ["section_view", "contact_view", "scroll_depth", "navigation_click", "service_click", "product_click", "outbound_click", "social_click", "email_click", "phone_click", "page_not_found"]) {
      assert.ok(EVENT_NAMES.has(name), name);
    }
    for (const name of ["generate_lead", "form_start", "form_submit_attempt", "purchase", "lead"]) {
      assert.equal(buildEvent(name), null, name);
    }
  });

  it("nenhum parâmetro permitido carrega conteúdo livre de formulário ou dado pessoal por nome", () => {
    for (const forbidden of ["email", "phone", "name", "cpf", "cnpj", "message", "text", "url", "token", "ip"]) {
      assert.ok(!(ALLOWED_PARAMS as readonly string[]).includes(forbidden), forbidden);
    }
  });

  it("seções acompanhadas existem e não repetem", () => {
    assert.equal(new Set(TRACKED_SECTIONS).size, TRACKED_SECTIONS.length);
    assert.ok(TRACKED_SECTIONS.includes("contato"));
  });
});
