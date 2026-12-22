// Contrato de UTMs v1 (D-103 do DaBi Hub): os mesmos casos, byte a byte, do hub (src/lib/utm-contract.v1.json).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { normalizeUtm, UTM_CONTRACT_VERSION, UTM_FORMAT } from "../src/lib/analytics/utm.ts";
import { normalizeUtm as catalogNormalizeUtm } from "../src/lib/analytics/catalog.ts";
import { sanitizePageUrl } from "../src/lib/analytics/events.ts";

type Case = { name: string; input: string; expected: string | null };
const contract = JSON.parse(readFileSync(new URL("./fixtures/utm-contract.v1.json", import.meta.url), "utf8")) as {
  version: number;
  cases: Case[];
};

describe("contrato de UTMs v1", () => {
  it("é a versão que o código implementa", () => {
    assert.equal(contract.version, UTM_CONTRACT_VERSION);
  });

  for (const c of contract.cases) {
    it(c.name, () => {
      assert.equal(normalizeUtm(c.input) ?? null, c.expected);
      assert.equal(catalogNormalizeUtm(c.input) ?? null, c.expected);
    });
  }

  it("todo resultado respeita o formato e é idempotente", () => {
    for (const { expected } of contract.cases) {
      if (expected === null) continue;
      assert.match(expected, UTM_FORMAT);
      assert.equal(normalizeUtm(expected), expected);
    }
  });

  it("idempotente em entradas aleatórias", () => {
    const alphabet = "aAbBçÇãÃé É0123456789 _-.+/|\\%@!#🎄ＣＰ";
    let seed = 20261222;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 3000; i++) {
      const len = Math.floor(next() * 90);
      const input = Array.from({ length: len }, () => alphabet[Math.floor(next() * alphabet.length)]).join("");
      const once = normalizeUtm(input);
      if (once === undefined) continue;
      assert.match(once, UTM_FORMAT);
      assert.equal(normalizeUtm(once), once);
    }
  });

  it("page_location e campaign_* enviados ao GTM usam o contrato", () => {
    const url = sanitizePageUrl("https://www.dabitech.com.br/?utm_source=Instagram&utm_campaign=Promo%C3%A7%C3%A3o%20Ver%C3%A3o&gclid=Cj0KCQiA4NWrBhD_ARIsAFkgakiJ2sPQq9X1bV8kLmN&utm_term=fulano%40exemplo.com");
    assert.equal(url, "https://www.dabitech.com.br/?utm_source=instagram&utm_campaign=promocao_verao");
  });
});
