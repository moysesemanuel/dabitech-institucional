import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import {
  buildEvent,
  campaignFromSearch,
  cleanValue,
  ctaTextFrom,
  isWhatsappUrl,
  pageLocation,
  sanitizePageUrl,
  sanitizeParams,
  sanitizeReferrer,
} from "../src/lib/analytics/events.ts";
import {
  CONSENT_PENDING_ATTR,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  consentBootstrapScript,
  cookieDomainsFor,
  DENIED,
  GRANTED,
  googleConsentState,
  hasAnyConsent,
  parseConsent,
  revokesPermission,
  serializeConsent,
  toolsFrom,
  trackingCookiesToClear,
  validGtmId,
} from "../src/lib/analytics/consent.ts";

const SITE = "https://www.dabitech.com.br";

describe("eventos", () => {
  it("aceita só os eventos conhecidos", () => {
    assert.equal(buildEvent("whatsapp_click", { cta_id: "hero" })?.event, "whatsapp_click");
    assert.equal(buildEvent("purchase", { value: "797" }), null);
    assert.equal(buildEvent("lead"), null);
  });

  it("descarta parâmetros fora da lista permitida", () => {
    const event = buildEvent("whatsapp_click", { cta_id: "hero", email: "a@b.com", message: "Olá", phone: "41" });
    assert.deepEqual(event, { event: "whatsapp_click", cta_id: "hero", event_version: "2" });
  });

  it("descarta valores que parecem e-mail ou telefone", () => {
    assert.equal(cleanValue("fulano@exemplo.com.br"), undefined);
    assert.equal(cleanValue("(41) 98887-5659"), undefined);
    assert.equal(cleanValue("+55 41 988875659"), undefined);
    assert.equal(cleanValue("123.456.789-09"), undefined);
    assert.equal(cleanValue("Quero meu site"), "Quero meu site");
    assert.equal(cleanValue("3 a 5 dias úteis"), "3 a 5 dias úteis");
  });

  it("limpa espaços, corta em 100 caracteres e ignora vazios", () => {
    assert.equal(cleanValue("  Quero \n  meu   site "), "Quero meu site");
    assert.equal(cleanValue("x".repeat(150))?.length, 100);
    assert.equal(cleanValue("   "), undefined);
    assert.equal(cleanValue(42), undefined);
    assert.deepEqual(sanitizeParams({ cta_id: "", example_segment: undefined }), {});
  });

  it("mantém só os utm_* no page_location", () => {
    assert.equal(
      pageLocation("https://www.dabitech.com.br", "/presenca-digital", "?utm_source=instagram&email=a%40b.com&token=abc"),
      "https://www.dabitech.com.br/presenca-digital?utm_source=instagram",
    );
    assert.equal(pageLocation("https://www.dabitech.com.br", "/sobre", ""), "https://www.dabitech.com.br/sobre");
  });

  it("converte utm_* em parâmetros de campanha", () => {
    assert.deepEqual(campaignFromSearch("?utm_source=meta&utm_medium=cpc&utm_campaign=lancamento&x=1"), {
      campaign_source: "meta",
      campaign_medium: "cpc",
      campaign_name: "lancamento",
    });
    assert.deepEqual(campaignFromSearch("?utm_source=fulano%40exemplo.com"), {});
  });

  it("reconhece links do WhatsApp", () => {
    assert.ok(isWhatsappUrl("https://wa.me/5541988875659?text=Ol%C3%A1"));
    assert.ok(isWhatsappUrl("https://api.whatsapp.com/send?phone=55"));
    assert.ok(!isWhatsappUrl("https://www.dabitech.com.br/presenca-digital"));
    assert.ok(!isWhatsappUrl("/presenca-digital"));
  });

  it("tira o aviso de nova aba do texto do botão", () => {
    assert.equal(ctaTextFrom("Quero meu site (abre em nova aba)"), "Quero meu site");
  });
});

describe("URLs: uma regra só para page_location, page_path, page_referrer e link_url", () => {
  it("page_location usa o mesmo caminho normalizado do page_path", () => {
    assert.equal(pageLocation(SITE, "/Contato/fulano%40exemplo.com/", ""), `${SITE}/contato/(removido)`);
    assert.equal(pageLocation(SITE, "/cliente/41988875659", "?utm_source=X"), `${SITE}/cliente/(removido)?utm_source=x`);
    assert.equal(pageLocation(SITE, "/Sobre/", ""), `${SITE}/sobre`);
  });

  it("page_location: sem fragmento, credenciais, gclid, fbclid nem outros parâmetros; UTMs normalizadas", () => {
    assert.equal(
      sanitizePageUrl(`https://user:senha@www.dabitech.com.br/presenca-digital?gclid=1&fbclid=2&utm_medium=Social&interno=1&utm_source=Insta#topo`),
      `${SITE}/presenca-digital?utm_source=insta&utm_medium=social`,
    );
    assert.equal(sanitizePageUrl(`${SITE}/?utm_source=fulano%40x.com&utm_term=41988875659`), `${SITE}/`);
    assert.equal(sanitizePageUrl("javascript:alert(1)"), undefined);
    assert.equal(sanitizePageUrl("/relativo"), undefined);
  });

  it("page_location com as 5 UTMs não é cortado no meio (limite próprio de URL, não o de 100 de texto)", () => {
    const long = "a".repeat(60);
    const raw = `${SITE}/presenca-digital?utm_source=${long}&utm_medium=${long}&utm_campaign=${long}&utm_term=${long}&utm_content=${long}`;
    const clean = sanitizeParams({ page_location: raw }).page_location;
    assert.ok(clean && clean.length > 100);
    assert.ok(clean?.endsWith(`utm_content=${long}`));
    assert.deepEqual(new URL(clean as string).searchParams.get("utm_source"), long);
  });

  it("page_referrer: do próprio site, só origem + caminho; de outro site, só a origem", () => {
    assert.equal(sanitizeReferrer(`${SITE}/Presenca-Digital?utm_source=x&email=a%40b.com#exemplos`, SITE), `${SITE}/presenca-digital`);
    assert.equal(sanitizeReferrer("https://mail.example.com/inbox/fulano@x.com?q=orcamento", SITE), "https://mail.example.com/");
    assert.equal(sanitizeReferrer("https://www.google.com/search?q=dabi+tech", SITE), "https://www.google.com/");
    assert.equal(sanitizeReferrer("", SITE), undefined);
    assert.equal(sanitizeReferrer("android-app://com.google.android.gm/", SITE), undefined);
  });

  it("na saída, page_referrer nunca leva query nem fragmento, mesmo se o chamador mandar", () => {
    assert.equal(
      sanitizeParams({ page_referrer: "https://www.google.com/url?q=fulano%40x.com#x" }).page_referrer,
      "https://www.google.com/url",
    );
  });

  it("link_url só aceita caminho interno; link_domain só um host", () => {
    assert.deepEqual(sanitizeParams({ link_url: "/Sobre?email=a%40b.com#Contato" }), { link_url: "/sobre#contato" });
    assert.deepEqual(sanitizeParams({ link_url: "https://exemplo.org/a" }), {});
    assert.deepEqual(sanitizeParams({ link_url: "//exemplo.org/a" }), {});
    assert.deepEqual(sanitizeParams({ link_url: "mailto:a@b.com" }), {});
    assert.deepEqual(sanitizeParams({ link_domain: "WA.ME" }), { link_domain: "wa.me" });
    assert.deepEqual(sanitizeParams({ link_domain: "https://wa.me/5541988875659?text=Oi" }), {});
  });
});

describe("parâmetros: nada de texto livre", () => {
  it("rótulos com endereço, query, e-mail ou telefone são descartados", () => {
    assert.deepEqual(
      sanitizeParams({
        cta_text: "https://wa.me/5541988875659?text=Meu%20nome",
        faq_question: "Fale com fulano@exemplo.com",
        page_title: "Acesse www.exemplo.com",
      }),
      {},
    );
    assert.deepEqual(sanitizeParams({ cta_text: "Ver ?token=abc" }), {});
    assert.deepEqual(sanitizeParams({ cta_text: "Quero meu site" }), { cta_text: "Quero meu site" });
  });

  it("identificadores só no formato do catálogo; listas fechadas descartam valores desconhecidos", () => {
    assert.deepEqual(sanitizeParams({ cta_id: "Hero" }), { cta_id: "hero" });
    assert.deepEqual(sanitizeParams({ cta_id: "Olá, meu nome é Fulano" }), {});
    assert.deepEqual(sanitizeParams({ cta_position: "41988875659" }), {});
    assert.deepEqual(sanitizeParams({ example_segment: "beleza" }), { example_segment: "beleza" });
    assert.deepEqual(sanitizeParams({ example_segment: "fulano" }), {});
    assert.deepEqual(sanitizeParams({ page_type: "admin" }), {});
    assert.deepEqual(sanitizeParams({ section_id: "contato", scroll_percentage: "50" }), { section_id: "contato", scroll_percentage: "50" });
    assert.deepEqual(sanitizeParams({ section_id: "secreta", scroll_percentage: "51" }), {});
    assert.deepEqual(sanitizeParams({ destination_type: "whatsapp", cta_type: "quote_request" }), {
      destination_type: "whatsapp",
      cta_type: "quote_request",
    });
    assert.deepEqual(sanitizeParams({ service_id: "emanor", product_id: "outro", social_network: "tiktok" }), { service_id: "emanor" });
  });

  it("campanha é normalizada na saída, venha de onde vier", () => {
    assert.deepEqual(sanitizeParams({ campaign_source: "Instagram Ads", campaign_name: "fulano@x.com" }), {
      campaign_source: "instagram_ads",
    });
  });

  it("page_path é sempre normalizado na saída", () => {
    assert.deepEqual(sanitizeParams({ page_path: "/Contato/fulano@x.com?x=1" }), { page_path: "/contato/(removido)" });
  });
});

describe("cookies das ferramentas depois de recusar", () => {
  const header = "_ga=GA1.1.1; _ga_ABC123=GS1; _gid=1; _gcl_au=1.1; _fbp=fb.1; _fbc=fb.2; dabi_interno=1; outro=1";

  it("só medição retirada: apaga os do GA4, mantém publicidade e cookies do site", () => {
    assert.deepEqual(trackingCookiesToClear(header, { analytics: false, marketing: true }).sort(), ["_ga", "_ga_ABC123", "_gid"]);
  });

  it("só publicidade retirada: apaga Google Ads e Meta", () => {
    assert.deepEqual(trackingCookiesToClear(header, { analytics: true, marketing: false }).sort(), ["_fbc", "_fbp", "_gcl_au"]);
  });

  it("tudo autorizado: nada a apagar; nunca apaga dabi_interno", () => {
    assert.deepEqual(trackingCookiesToClear(header, GRANTED), []);
    assert.ok(!trackingCookiesToClear(header, DENIED).includes("dabi_interno"));
  });

  it("domínios onde o cookie pode estar", () => {
    assert.deepEqual(cookieDomainsFor("www.dabitech.com.br"), [null, ".www.dabitech.com.br", ".dabitech.com.br", ".com.br"]);
    assert.deepEqual(cookieDomainsFor("localhost"), [null]);
    assert.deepEqual(cookieDomainsFor("127.0.0.1"), [null]);
  });
});

describe("consentimento", () => {
  it("sem escolha, tudo negado", () => {
    assert.deepEqual(googleConsentState(null), {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    assert.equal(hasAnyConsent(null), false);
    assert.equal(hasAnyConsent(DENIED), false);
  });

  it("separa medição de publicidade", () => {
    assert.deepEqual(googleConsentState({ analytics: true, marketing: false }), {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    assert.equal(googleConsentState(GRANTED).ad_storage, "granted");
  });

  it("lê de volta o que salvou e ignora versões antigas ou dados inválidos", () => {
    const raw = serializeConsent({ analytics: true, marketing: false }, new Date("2026-12-09T12:00:00Z"));
    assert.deepEqual(parseConsent(raw), { analytics: true, marketing: false });
    assert.equal(parseConsent(JSON.stringify({ version: CONSENT_VERSION - 1, analytics: true, marketing: true })), null);
    assert.equal(parseConsent("granted"), null);
    assert.equal(parseConsent(null), null);
  });

  it("detecta quando uma permissão é retirada", () => {
    assert.equal(revokesPermission(GRANTED, { analytics: true, marketing: false }), true);
    assert.equal(revokesPermission(DENIED, GRANTED), false);
    assert.equal(revokesPermission(null, DENIED), false);
  });

  it("valida o ID do GTM", () => {
    assert.equal(validGtmId(undefined), null);
    assert.equal(validGtmId(""), null);
    assert.equal(validGtmId("G-ABC123"), null);
    assert.equal(validGtmId("GTM-ABC'><script>"), null);
    assert.equal(validGtmId(" gtm-abcd123 "), "GTM-ABCD123");
  });
});

describe("script do <head> que decide se o aviso aparece", () => {
  function run(stored: string | null, nav: Record<string, unknown> = {}): boolean {
    const attrs = new Set<string>();
    runInNewContext(consentBootstrapScript(), {
      localStorage: { getItem: (key: string) => (key === CONSENT_STORAGE_KEY ? stored : null) },
      navigator: nav,
      document: { documentElement: { setAttribute: (name: string) => attrs.add(name) } },
    });
    return attrs.has(CONSENT_PENDING_ATTR);
  }

  it("marca como pendente quando não há escolha", () => {
    assert.equal(run(null), true);
  });

  it("não marca quando já há escolha válida (aceita ou recusada)", () => {
    assert.equal(run(serializeConsent(DENIED, new Date())), false);
    assert.equal(run(serializeConsent(GRANTED, new Date())), false);
  });

  it("marca de novo quando a escolha salva é de outra versão ou está corrompida", () => {
    assert.equal(run(JSON.stringify({ version: CONSENT_VERSION + 1, analytics: true, marketing: true })), true);
    assert.equal(run("{quebrado"), true);
  });

  it("respeita Global Privacy Control e Do Not Track", () => {
    assert.equal(run(null, { globalPrivacyControl: true }), false);
    assert.equal(run(null, { doNotTrack: "1" }), false);
  });
});


describe("ferramentas ativas e escolha apresentada", () => {
  const both = { analytics: true, marketing: true };
  const ga4 = { analytics: true, marketing: false };

  it("o ID do GTM sozinho não ativa nenhuma ferramenta", () => {
    assert.deepEqual(toolsFrom("GTM-5WHSB4PT", undefined, undefined), { analytics: false, marketing: false });
    assert.deepEqual(toolsFrom("GTM-5WHSB4PT", "true", undefined), ga4);
    assert.deepEqual(toolsFrom("GTM-5WHSB4PT", "true", "true"), both);
    assert.deepEqual(toolsFrom(undefined, "true", "true"), { analytics: false, marketing: false });
    assert.deepEqual(toolsFrom("invalido", "true", "true"), { analytics: false, marketing: false });
  });

  it("grava só as categorias apresentadas, sem autorizar o que não existe", () => {
    const stored = JSON.parse(serializeConsent({ analytics: true, marketing: true }, new Date(0), ga4));
    assert.equal(stored.marketing, false);
    assert.deepEqual(stored.offered, ["analytics"]);
  });

  it("escolha antiga (sem 'offered') vale para as duas categorias, limitada ao que está ativo", () => {
    const legacy = JSON.stringify({ version: CONSENT_VERSION, analytics: true, marketing: true, updatedAt: "x" });
    assert.deepEqual(parseConsent(legacy, ga4), ga4);
    assert.deepEqual(parseConsent(legacy, both), both);
  });

  it("ferramenta ativada depois da escolha: o aviso volta (a escolha não é reaproveitada)", () => {
    const onlyGa4 = serializeConsent({ analytics: true, marketing: false }, new Date(0), ga4);
    assert.equal(parseConsent(onlyGa4, both), null);
    assert.deepEqual(parseConsent(onlyGa4, ga4), ga4);
  });

  it("o script do <head> também pede a escolha de novo quando uma ferramenta nova foi ativada", () => {
    const attrs = new Map<string, string>();
    const stored = serializeConsent({ analytics: true, marketing: false }, new Date(0), ga4);
    runInNewContext(consentBootstrapScript(both), {
      localStorage: { getItem: () => stored },
      navigator: {},
      document: { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } },
      JSON,
      Array,
    });
    assert.ok(attrs.has(CONSENT_PENDING_ATTR));
    const again = new Map<string, string>();
    runInNewContext(consentBootstrapScript(ga4), {
      localStorage: { getItem: () => stored },
      navigator: {},
      document: { documentElement: { setAttribute: (k: string, v: string) => again.set(k, v) } },
      JSON,
      Array,
    });
    assert.equal(again.size, 0);
  });
});
