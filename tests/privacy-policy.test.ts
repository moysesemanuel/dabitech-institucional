// Política de privacidade (/privacidade): conteúdo estruturado, links no aviso e nos rodapés, sitemap e
// metadados. Os componentes React não rodam com `node --test` (sem JSX), então os vínculos entre arquivos são
// conferidos no código-fonte; o HTML gerado é conferido quando existe um build (`yarn build` antes de `yarn test`).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CONSENT_STORAGE_KEY } from "../src/lib/analytics/consent.ts";
import { INTERNAL_VISIT_NAME } from "../src/lib/analytics/internal-visit.ts";
import {
  COMPANY,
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

  const NONE = { analytics: false, marketing: false };
  const GA4 = { analytics: true, marketing: false };
  const BOTH = { analytics: true, marketing: true };
  const status = (list: ReturnType<typeof tools>, name: string) => list.find((tool) => tool.name === name)?.status;

  it("GA4 e Meta Pixel têm estado próprio; o GTM só aparece ativo com alguma das duas", () => {
    assert.equal(status(tools(NONE), "Google Analytics 4"), "inativo");
    assert.equal(status(tools(NONE), "Meta Pixel"), "inativo");
    assert.equal(status(tools(NONE), "Google Tag Manager"), "inativo");
    assert.equal(status(tools(GA4), "Google Analytics 4"), "ativo-com-consentimento");
    assert.equal(status(tools(GA4), "Meta Pixel"), "inativo");
    assert.equal(status(tools(GA4), "Google Tag Manager"), "ativo-com-consentimento");
    assert.equal(status(tools(BOTH), "Meta Pixel"), "ativo-com-consentimento");
    for (const list of [tools(NONE), tools(BOTH)]) {
      for (const name of ["Hospedagem do site", "Vercel Web Analytics", "Sentry"]) assert.equal(status(list, name), "ativo", name);
    }
  });

  it("ferramentas adiadas (Clarity, Speed Insights, Google Ads) não aparecem como usadas", () => {
    const names = tools(BOTH).map((tool) => `${tool.name} ${tool.provider}`).join(" ");
    assert.doesNotMatch(names, /clarity|speed insights|google ads/i);
  });

  it("identifica a base de cada ferramenta e mantém a análise jurídica no guia interno", () => {
    for (const tool of tools(BOTH)) {
      assert.match(tool.legalBasis, tool.status === "ativo" ? /art. 7º, IX/ : /art. 7º, I\)/, tool.name);
      assert.doesNotMatch(tool.legalBasis, /validar|revisão jurídica/i);
    }
    assert.match(read("docs/privacidade.md"), /Pendências jurídicas reais/);
  });

  it("separa medição opcional e backup e evita prometer exclusão imediata", () => {
    const page = read("src/app/privacidade/page.tsx");
    assert.match(page, /Google Drive/);
    assert.match(page, /lixeira por mais 30 dias/);
    assert.match(page, /reaplicar as exclusões/);
    assert.doesNotMatch(page, /revisão jurídica|PENDING\.vigencia|apagadas pelo próprio ciclo/);
    assert.match(page, /CONFIG\.effectiveDate &&/);
  });

  it("clique no WhatsApp nunca é descrito como venda ou lead confirmado", () => {
    const text = JSON.stringify(tools(BOTH)) + read("src/app/privacidade/page.tsx");
    assert.doesNotMatch(text, /lead confirmado|venda confirmada|conversão confirmada/i);
    assert.match(tools(BOTH).find((tool) => tool.name === "Meta Pixel")?.purpose ?? "", /não como venda/);
  });

  it("a tabela de armazenamento usa os nomes reais do código", () => {
    const names = storageItems(BOTH).map((item) => item.name);
    assert.ok(names.includes(CONSENT_STORAGE_KEY));
    assert.ok(names.includes(INTERNAL_VISIT_NAME));
    for (const item of storageItems(BOTH)) {
      assert.ok(item.purpose && item.provider && item.category, item.name);
      // Cookies de terceiros só com consentimento.
      if (item.category !== "Necessário") assert.equal(item.optional, true, item.name);
    }
  });

  it("cookie de ferramenta inativa não mostra marcador pendente (não bloqueia a publicação)", () => {
    for (const item of storageItems(NONE)) assert.doesNotMatch(item.duration, PLACEHOLDER, item.name);
    for (const item of storageItems(GA4)) assert.doesNotMatch(item.duration, PLACEHOLDER, item.name);
    const meta = storageItems(BOTH).filter((item) => item.category === "Publicidade");
    assert.ok(meta.length >= 2);
    for (const item of meta) assert.ok(item.duration, item.name);
  });

  it("controlador com os dados confirmados e sem endereço residencial", () => {
    assert.equal(COMPANY.cnpj, "57.936.721/0001-25");
    assert.match(COMPANY.city, /^Curitiba\/PR/);
    const page = read("src/app/privacidade/page.tsx") + read("src/lib/privacy-policy.ts");
    assert.doesNotMatch(page, /\b(rua|avenida|av\.|alameda|travessa|cep)\b[^\n]*\d/i);
    assert.doesNotMatch(page, /\d{5}-\d{3}/, "CEP no texto da política");
  });

  it("não inventa encarregado nem afirma dispensa automática", () => {
    const page = read("src/app/privacidade/page.tsx");
    assert.doesNotMatch(page, /dispensad[ao] de indicar|não precisa de encarregado/i);
    assert.match(page, /canal de privacidade acima recebe solicitações/);
  });

  it("não afirma conformidade jurídica", () => {
    const page = read("src/app/privacidade/page.tsx");
    assert.doesNotMatch(page, /em conformidade com a LGPD|totalmente adequad|100% LGPD/i);
  });

  it("Sentry: o código não liga o envio de dados pessoais padrão (o SDK 10 deixa o IP de fora sem estas opções)", () => {
    for (const file of ["src/instrumentation-client.ts", "src/sentry.server.config.ts", "src/sentry.edge.config.ts"]) {
      const code = read(file);
      assert.doesNotMatch(code, /sendDefaultPii\s*:\s*true/, file);
      assert.doesNotMatch(code, /dataCollection/, `${file}: dataCollection muda os padrões para coletar tudo`);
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
