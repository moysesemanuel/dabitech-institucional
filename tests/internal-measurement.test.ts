// Visita interna (cookie dabi_interno=1) contra o contêiner SIMULADO: fica fora de toda a medição comercial.
// Arquivo próprio porque src/lib/analytics/internal-visit.ts decide uma vez por processo (cache do módulo), e o
// node --test roda cada arquivo de teste num processo separado.

import test from "node:test";
import assert from "node:assert/strict";
import { CookieJar, newBrowser, openPage } from "./helpers/fake-browser.ts";
import { GRANTED } from "../src/lib/analytics/consent.ts";

const cookies = new CookieJar();
cookies.jar.set("dabi_interno", "1");

test("visita interna com tudo autorizado: GTM não carrega e nada vai ao dataLayer", async () => {
  const browser = newBrowser(GRANTED);
  const page = await openPage(browser, "/presenca-digital", "?utm_source=instagram", {
    cookies,
    beforeRender: (client) => client.markNotFound(),
  });
  page.client.track("whatsapp_click", { cta_id: "hero" });
  page.client.track("scroll_depth", { scroll_percentage: "50" });
  page.navigate("/sobre");
  assert.equal(page.client.startMeasurement(), false);
  assert.equal(page.dataLayer.length, 0);
  assert.equal(page.gtm.loaded, false);
  // nem a campanha é guardada para a sessão
  assert.equal(browser.session.getItem("dabi-campaign"), null);
});

test("visita interna: aceitar no aviso também não envia nada", async () => {
  const page = await openPage(newBrowser(), "/", "", { cookies });
  page.choose(GRANTED);
  page.client.track("cta_click", { cta_id: "hero_ver_exemplos" });
  assert.equal(page.dataLayer.length, 0);
  // o cookie de visita interna nunca é apagado pela limpeza de cookies das ferramentas
  assert.equal(cookies.jar.get("dabi_interno"), "1");
});
