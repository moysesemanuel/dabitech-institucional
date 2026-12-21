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
  sanitizeParams,
} from "../src/lib/analytics/events.ts";
import {
  CONSENT_PENDING_ATTR,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  consentBootstrapScript,
  DENIED,
  GRANTED,
  googleConsentState,
  hasAnyConsent,
  parseConsent,
  revokesPermission,
  serializeConsent,
  validGtmId,
} from "../src/lib/analytics/consent.ts";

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

