import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cookieDomainFor, decideInternalVisit } from "../src/lib/analytics/internal-visit.ts";

const base = { param: null, stored: false, cookie: false, webdriver: false };

describe("visita interna", () => {
  it("visitante comum conta e nada é gravado", () => {
    assert.deepEqual(decideInternalVisit(base), { internal: false, write: null });
  });
  it("?interno=1 marca o navegador", () => {
    assert.deepEqual(decideInternalVisit({ ...base, param: "1" }), { internal: true, write: true });
  });
  it("?interno=0 desmarca, mesmo já marcado", () => {
    assert.deepEqual(decideInternalVisit({ ...base, param: "0", stored: true, cookie: true }), { internal: false, write: false });
  });
  it("marcado nos dois lugares não grava de novo", () => {
    assert.deepEqual(decideInternalVisit({ ...base, stored: true, cookie: true }), { internal: true, write: null });
  });
  it("marcado só no cookie (outro subdomínio) grava também no armazenamento", () => {
    assert.deepEqual(decideInternalVisit({ ...base, cookie: true }), { internal: true, write: true });
  });
  it("navegador automatizado nunca conta, mesmo com ?interno=0", () => {
    assert.equal(decideInternalVisit({ ...base, webdriver: true }).internal, true);
    assert.equal(decideInternalVisit({ ...base, param: "0", webdriver: true }).internal, true);
  });
  it("cookie vale para todos os subdomínios só em dabitech.com.br", () => {
    assert.equal(cookieDomainFor("dabitech.com.br"), "dabitech.com.br");
    assert.equal(cookieDomainFor("price.dabitech.com.br"), "dabitech.com.br");
    assert.equal(cookieDomainFor("localhost"), null);
    assert.equal(cookieDomainFor("dabi-price.vercel.app"), null);
    assert.equal(cookieDomainFor("evildabitech.com.br"), null);
  });
});
