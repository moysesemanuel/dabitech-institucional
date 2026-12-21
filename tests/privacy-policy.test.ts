// Política de privacidade (/privacidade): conteúdo estruturado, links no aviso e nos rodapés, sitemap e
// metadados. Os componentes React não rodam com `node --test` (sem JSX), então os vínculos entre arquivos são
// conferidos no código-fonte; o HTML gerado é conferido quando existe um build (`yarn build` antes de `yarn test`).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CONSENT_STORAGE_KEY } from "../src/lib/analytics/consent.ts";
import { INTERNAL_VISIT_NAME } from "../src/lib/analytics/internal-visit.ts";
import {
  PENDING,
  PRIVACY_DESCRIPTION,
  PRIVACY_PATH,
  PRIVACY_TITLE,
  RIGHTS,
  SECTIONS,
  storageItems,
  tools,
} from "../src/lib/privacy-policy.ts";
import { PRIVACY_POLICY_URL } from "../src/lib/site.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const PLACEHOLDER = /\[confirmar/i;

describe("política de privacidade: conteúdo", () => {
  it("tem as seções obrigatórias, sem ids repetidos", () => {
    const ids = SECTIONS.map((section) => section.id);
    for (const required of [
      "controlador",
      "dados-e-ferramentas",
      "finalidades-e-bases-legais",
      "cookies-e-armazenamento",
      "consentimento",
      "retencao",
      "compartilhamento",
      "transferencias-internacionais",
      "direitos",
      "seguranca",
      "menores",
      "alteracoes",
    ]) {
      assert.ok(ids.includes(required as (typeof ids)[number]), `falta a seção ${required}`);
    }
    assert.equal(new Set(ids).size, ids.length);
  });

  it("a página renderiza todas as seções do sumário", () => {
    const page = read("src/app/privacidade/page.tsx");
    for (const { id } of SECTIONS) {
      assert.ok(page.includes(`<Section id="${id}">`), `a página não renderiza a seção ${id}`);
    }
  });

  it("lista os nove direitos do art. 18 da LGPD", () => {
    assert.equal(RIGHTS.length, 9);
  });

  it("sem GTM, Google Analytics e Meta Pixel aparecem como não ativos", () => {
    const off = tools(false);
    assert.equal(off.find((tool) => tool.name.includes("Google Analytics"))?.status, "inativo");
    assert.equal(off.find((tool) => tool.name === "Meta Pixel")?.status, "inativo");
    const on = tools(true);
    assert.equal(on.find((tool) => tool.name === "Meta Pixel")?.status, "ativo-com-consentimento");
    // Ferramentas que funcionam hoje, com ou sem GTM.
    for (const list of [off, on]) {
      for (const name of ["Hospedagem do site", "Vercel Web Analytics", "Sentry"]) {
        assert.equal(list.find((tool) => tool.name === name)?.status, "ativo", name);
      }
    }
  });

  it("ferramentas adiadas (Clarity, Speed Insights, Google Ads) não aparecem como usadas", () => {
    const names = tools(true).map((tool) => `${tool.name} ${tool.provider}`).join(" ");
    assert.doesNotMatch(names, /clarity|speed insights|google ads/i);
  });

  it("toda base legal fica marcada para revisão jurídica", () => {
    for (const tool of tools(true)) assert.match(tool.legalBasis, /a validar em revisão jurídica/, tool.name);
  });

  it("a tabela de armazenamento usa os nomes reais do código", () => {
    const names = storageItems().map((item) => item.name);
    assert.ok(names.includes(CONSENT_STORAGE_KEY));
    assert.ok(names.includes(INTERNAL_VISIT_NAME));
    for (const item of storageItems()) {
      assert.ok(item.purpose && item.duration && item.provider && item.category, item.name);
      // Cookies de terceiros só com consentimento.
      if (item.category !== "Necessário") assert.equal(item.optional, true, item.name);
    }
  });

  it("todo marcador pendente está no checklist de docs/privacidade.md", () => {
    const doc = read("docs/privacidade.md");
    for (const value of Object.values(PENDING)) {
      assert.match(value, /^\[confirmar: .+\]$/);
      const what = value.slice("[confirmar: ".length, -1);
      assert.ok(doc.includes(what), `docs/privacidade.md não cita "${what}"`);
    }
  });
});

describe("política de privacidade: metadados", () => {
  it("título e descrição não vazam marcadores de pendência", () => {
    assert.doesNotMatch(PRIVACY_TITLE, PLACEHOLDER);
    assert.doesNotMatch(PRIVACY_DESCRIPTION, PLACEHOLDER);
    assert.ok(PRIVACY_DESCRIPTION.length <= 200);
  });

  it("a página usa os metadados e a URL canônica da política", () => {
    const page = read("src/app/privacidade/page.tsx");
    const metadata = page.slice(page.indexOf("export const metadata"), page.indexOf("};", page.indexOf("export const metadata")));
    assert.match(metadata, /canonical: PRIVACY_PATH/);
    assert.doesNotMatch(metadata, PLACEHOLDER);
    assert.equal(PRIVACY_PATH, "/privacidade");
  });
});

describe("política de privacidade: links", () => {
  it("o endereço padrão da política é a página interna", () => {
    assert.equal(PRIVACY_POLICY_URL, PRIVACY_PATH);
  });

  it("o aviso de privacidade aponta para a política", () => {
    const banner = read("src/components/analytics/consent-banner.tsx");
    assert.match(banner, /href=\{PRIVACY_POLICY_URL\}/);
  });

  it("os rodapés do site, da landing e dos exemplos apontam para a política", () => {
    assert.match(read("src/lib/content.ts"), /label: "Política de privacidade", href: PRIVACY_POLICY_URL/);
    assert.match(read("src/components/presenca-digital/sections.tsx"), /href=\{PRIVACY_POLICY_URL\}/);
    assert.match(read("src/components/presenca-digital/example-site.tsx"), /href=\{PRIVACY_POLICY_URL\}/);
  });

  it("o sitemap inclui /privacidade", () => {
    assert.match(read("src/app/sitemap.ts"), /path: "\/privacidade"/);
  });
});

// Só com um build de produção na pasta (yarn build). Sem build, o teste é pulado e diz por quê.
const BUILT_HTML = new URL("../.next/server/app/privacidade.html", import.meta.url);
describe("política de privacidade: HTML gerado", { skip: existsSync(BUILT_HTML) ? false : "sem build (.next)" }, () => {
  const html = () => readFileSync(BUILT_HTML, "utf8");

  it("traz título, canônica e as seções", () => {
    const page = html();
    assert.match(page, /<title>Política de Privacidade \| DaBi Tech<\/title>/);
    assert.match(page, /<link rel="canonical" href="https:\/\/www\.dabitech\.com\.br\/privacidade"\/>/);
    for (const { id } of SECTIONS) assert.ok(page.includes(`id="${id}"`), id);
  });

  it("os metadados do <head> não têm marcadores de pendência", () => {
    const head = html().split("</head>")[0];
    const metas = head.match(/<(title|meta)[^>]*>([^<]*<\/title>)?/g) ?? [];
    for (const tag of metas) assert.doesNotMatch(tag, PLACEHOLDER, tag);
  });

  it("o rodapé do site leva à política", () => {
    assert.match(html(), /<a href="\/privacidade">Política de privacidade<\/a>/);
  });
});
