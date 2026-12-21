// Inst-2 (experiência e conversão): mensagens do WhatsApp por serviço, parâmetros do whatsapp_click (um evento por
// clique, sem a mensagem) e estrutura do HTML gerado pelo build (um H1, sem saltos de título, CTAs identificáveis).
//
// Os testes de HTML leem o resultado de `next build` (.next/server/app). Sem build, eles são pulados.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { whatsappClickParams } from "../src/lib/analytics/catalog.ts";
import { buildEvent, toDataLayerMessage } from "../src/lib/analytics/events.ts";
import { WHATSAPP_MESSAGES, whatsappLink, whatsappUrl, type WhatsappContext } from "../src/lib/whatsapp.ts";
import { WHATSAPP_URL } from "../src/lib/site.ts";

const ALL_TARGETS = { analytics: true, marketing: true };

describe("mensagens do WhatsApp por serviço", () => {
  const NAMES: Partial<Record<WhatsappContext, string>> = {
    emanor: "Emanor",
    dabi_price: "DaBi Price",
    dabi_price_demo: "DaBi Price",
    presenca_digital: "DaBi Presença Digital",
    presenca_digital_preco: "DaBi Presença Digital",
    sistema_sob_medida: "sistema sob medida",
  };

  it("cada serviço tem uma mensagem que nomeia o serviço", () => {
    for (const [context, name] of Object.entries(NAMES)) {
      assert.ok(WHATSAPP_MESSAGES[context as WhatsappContext].includes(name), `${context} deveria citar ${name}`);
    }
  });

  it("mensagens são texto fixo, curto e sem dado pessoal", () => {
    for (const [context, message] of Object.entries(WHATSAPP_MESSAGES)) {
      assert.ok(message.startsWith("Olá!"), context);
      assert.ok(message.length <= 140, `${context}: ${message.length} caracteres`);
      assert.doesNotMatch(message, /@|\d{4,}/, context);
    }
  });

  it("o link abre o número da DaBi Tech com a mensagem codificada", () => {
    const link = whatsappLink("emanor");
    assert.ok(link.startsWith(`${WHATSAPP_URL}?text=`));
    assert.equal(new URL(link).searchParams.get("text"), WHATSAPP_MESSAGES.emanor);
    assert.equal(whatsappUrl("a b&c"), `${WHATSAPP_URL}?text=a%20b%26c`);
  });
});

describe("whatsapp_click: parâmetros", () => {
  const base = { href: whatsappLink("geral"), text: "Conversar pelo WhatsApp" };

  it("hero da home no celular: cta_id=hero, posição topo, contato geral", () => {
    const params = whatsappClickParams({ ...base, pageType: "home", region: "topo", declaredCta: "hero" });
    assert.equal(params.cta_id, "hero");
    assert.equal(params.cta_position, "topo");
    assert.equal(params.cta_type, "contact");
    assert.equal(params.service_id, undefined);
    assert.equal(params.link_domain, "wa.me");
  });

  it("barra fixa: região declarada vira cta_position", () => {
    const params = whatsappClickParams({ ...base, pageType: "about", region: "barra_fixa", declaredCta: "barra_fixa" });
    assert.equal(params.cta_id, "barra_fixa");
    assert.equal(params.cta_position, "barra_fixa");
  });

  it("card de serviço: service_id do card; sob medida é pedido de orçamento", () => {
    const custom = whatsappClickParams({ ...base, href: whatsappLink("sistema_sob_medida"), pageType: "home", region: "solucoes", declaredCta: "solucoes", solutionId: "custom" });
    assert.equal(custom.service_id, "sistema_sob_medida");
    assert.equal(custom.cta_type, "quote_request");
    const emanor = whatsappClickParams({ ...base, href: whatsappLink("emanor"), pageType: "home", region: "solucoes", declaredCta: "solucoes_duvidas", solutionId: "agendai" });
    assert.equal(emanor.service_id, "emanor");
    assert.equal(emanor.cta_id, "solucoes_duvidas");
    const price = whatsappClickParams({ ...base, href: whatsappLink("dabi_price"), pageType: "home", region: "solucoes", declaredCta: "solucoes_duvidas", solutionId: "price" });
    assert.equal(price.service_id, "dabi_price");
  });

  it("landing e exemplos: service_id=presenca_digital sem precisar de card", () => {
    const landing = whatsappClickParams({ ...base, pageType: "landing", region: "topo", declaredCta: "hero" });
    assert.equal(landing.service_id, "presenca_digital");
    assert.equal(landing.cta_type, "quote_request");
    const example = whatsappClickParams({ ...base, pageType: "example", region: "contato", declaredCta: "exemplo_contato", segment: "beleza" });
    assert.equal(example.service_id, "presenca_digital");
    assert.equal(example.cta_type, "example_interest");
  });

  it("data-service só aceita service_id do catálogo", () => {
    assert.equal(whatsappClickParams({ ...base, pageType: "home", region: "x", declaredService: "emanor" }).service_id, "emanor");
    assert.equal(whatsappClickParams({ ...base, pageType: "home", region: "x", declaredService: "qualquer" }).service_id, undefined);
  });

  it("sem data-cta, o cta_id é a região (compatível com a v2)", () => {
    assert.equal(whatsappClickParams({ ...base, pageType: "home", region: "rodape" }).cta_id, "rodape");
  });

  it("nenhuma mensagem, número ou query chega ao dataLayer", () => {
    for (const [context, message] of Object.entries(WHATSAPP_MESSAGES)) {
      const href = whatsappLink(context as WhatsappContext);
      const params = whatsappClickParams({ href, pageType: "home", region: "topo", declaredCta: "hero", text: "Conversar pelo WhatsApp" });
      // Mesmo que alguém tente mandar a URL completa em campos de link, ela é descartada ou reduzida ao host.
      const event = buildEvent("whatsapp_click", { ...params, link_url: href, page_location: href });
      assert.ok(event, context);
      const json = JSON.stringify(toDataLayerMessage(event, ALL_TARGETS));
      assert.ok(!json.includes(message), `${context}: mensagem no evento`);
      assert.ok(!json.includes(encodeURIComponent(message)), `${context}: mensagem codificada no evento`);
      assert.ok(!json.includes("text="), `${context}: query no evento`);
      assert.ok(!json.includes("5541988875659"), `${context}: número no evento`);
    }
  });
});

// ---------- HTML do build ----------

const APP = join(import.meta.dirname, "..", ".next", "server", "app");
const PAGES: Record<string, string> = {
  "/": "index.html",
  "/sobre": "sobre.html",
  "/presenca-digital": "presenca-digital.html",
  "404": "_not-found.html",
  "/presenca-digital/exemplos/beleza": "presenca-digital/exemplos/beleza.html",
  "/presenca-digital/exemplos/confeitaria": "presenca-digital/exemplos/confeitaria.html",
  "/presenca-digital/exemplos/automotivo": "presenca-digital/exemplos/automotivo.html",
  "/presenca-digital/exemplos/residencial": "presenca-digital/exemplos/residencial.html",
};
const built = existsSync(join(APP, "index.html"));
const html = (page: string) => readFileSync(join(APP, PAGES[page]!), "utf8").replace(/<script[\s\S]*?<\/script>/g, "");

describe("HTML gerado: títulos e CTAs", { skip: built ? false : "rode `yarn build` antes para testar o HTML" }, () => {
  for (const page of Object.keys(PAGES)) {
    it(`${page}: um H1, que é o primeiro título, e nenhum salto de nível`, () => {
      const levels = [...html(page).matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
      assert.equal(levels.filter((level) => level === 1).length, 1, `títulos: ${levels.join(",")}`);
      assert.equal(levels[0], 1, `primeiro título: H${levels[0]}`);
      for (let i = 1; i < levels.length; i++) {
        assert.ok(levels[i]! <= levels[i - 1]! + 1, `salto de H${levels[i - 1]} para H${levels[i]} (${levels.join(",")})`);
      }
    });

    it(`${page}: todo link de WhatsApp declara data-cta e abre em nova aba avisando o leitor de tela`, () => {
      const links = [...html(page).matchAll(/<a\b[^>]*href="https:\/\/wa\.me\/[^"]*"[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]);
      assert.ok(links.length > 0);
      for (const link of links) {
        assert.match(link, /data-cta="[a-z0-9_-]+"/, link.slice(0, 160));
        assert.match(link, /target="_blank"/, link.slice(0, 160));
        assert.match(link, /abre em nova aba/, link.slice(0, 160));
      }
    });
  }

  it("idioma pt-BR e link para pular ao conteúdo em todas as páginas", () => {
    for (const page of Object.keys(PAGES)) {
      const raw = readFileSync(join(APP, PAGES[page]!), "utf8");
      assert.match(raw, /<html[^>]*lang="pt-BR"/, page);
      assert.match(raw, /href="#conteudo"/, page);
      assert.match(raw, /id="conteudo"/, page);
    }
  });

  it("toda imagem tem alt (vazio só nas decorativas)", () => {
    for (const page of Object.keys(PAGES)) {
      for (const img of html(page).matchAll(/<img\b[^>]*>/g)) assert.match(img[0], /\balt="/, `${page}: ${img[0].slice(0, 120)}`);
    }
  });

  it("home: WhatsApp no hero (cta_id=hero) e botão fixo do celular (barra_fixa)", () => {
    const home = html("/");
    assert.match(home, /href="https:\/\/wa\.me\/[^"]*"[^>]*data-cta="hero"/);
    assert.match(home, /data-region="barra_fixa"/);
    assert.match(home, /data-cta="barra_fixa"/);
  });

  it("exemplos voltam para a landing e para a home; landing volta para a home", () => {
    for (const slug of ["beleza", "confeitaria", "automotivo", "residencial"]) {
      const page = html(`/presenca-digital/exemplos/${slug}`);
      assert.match(page, /href="\/presenca-digital#exemplos"/, slug);
      assert.match(page, /href="\/"/, slug);
    }
    assert.match(html("/presenca-digital"), /href="\/"/);
  });

  it("botões só com ícone têm nome acessível", () => {
    for (const page of Object.keys(PAGES)) {
      for (const button of html(page).matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)) {
        const text = button[1]!.replace(/<[^>]+>/g, "").replace(/[☰✕\s]/g, "");
        if (!text) assert.match(button[0], /aria-label="[^"]+"/, `${page}: ${button[0].slice(0, 120)}`);
      }
    }
  });
});
