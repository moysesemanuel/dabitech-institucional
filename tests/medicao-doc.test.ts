// Contrato entre o código e a especificação do contêiner em docs/medicao.md (a que o proprietário importa no GTM).
// Se um evento ou parâmetro for criado, renomeado ou removido no código sem atualizar o documento (ou o contrário),
// o GTM real deixaria de disparar ou de repassar o parâmetro sem nenhum erro visível. Este teste pega a divergência.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALLOWED_PARAMS, EVENTS } from "../src/lib/analytics/events.ts";
import { SITE_EVENTS } from "./helpers/gtm-simulator.ts";

const doc = readFileSync(new URL("../docs/medicao.md", import.meta.url), "utf8");
const lines = doc.split(/\r?\n/);
const ALL_EVENTS = Object.values(EVENTS).sort();
const sorted = (values: Iterable<string>) => [...values].sort();

function row(prefix: string): string {
  const line = lines.find((l) => l.startsWith(prefix));
  assert.ok(line, `linha não encontrada em docs/medicao.md: ${prefix}`);
  return line;
}

/** Eventos do regex de um acionador: `^(a\|b\|c)$`. */
function regexEvents(trigger: string): string[] {
  const match = /`\^\((.+?)\)\$`/.exec(row(`| \`${trigger}\``));
  assert.ok(match, `regex não encontrado no acionador ${trigger}`);
  return match[1].split("\\|");
}

/** Lista de nomes entre crases depois de um marcador, até o fim da célula. */
function codeList(text: string): string[] {
  return [...text.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]);
}

test("acionadores do GTM: o regex tem exatamente os eventos que o site envia", () => {
  assert.deepEqual(sorted(SITE_EVENTS), ALL_EVENTS);
  assert.deepEqual(sorted(regexEvents("CE - site → GA4")), ALL_EVENTS);
  assert.deepEqual(sorted(regexEvents("CE - site → Meta")), ALL_EVENTS);
  assert.deepEqual(sorted(regexEvents("CE - interações → GA4")), ALL_EVENTS.filter((e) => e !== "page_view"));
});

test("variáveis do GTM: uma dlv para cada parâmetro que o site envia, e nenhuma a mais", () => {
  const cell = row("| `dlv - <parâmetro>`").split("uma para cada:")[1] ?? "";
  assert.deepEqual(sorted(codeList(cell.split("(versão 2")[0] ?? "")), sorted(ALLOWED_PARAMS));
  assert.ok(row("| `dlv - send_analytics`").includes("`send_analytics`"));
  assert.ok(row("| `dlv - send_marketing`").includes("`send_marketing`"));
});

test("tags do GA4: page_view e interações repassam todos os parâmetros que o site envia", () => {
  const pageView = codeList(row("| `GA4 - page_view`").split("parâmetros")[1] ?? "");
  for (const param of ["page_location", "page_referrer", "page_path", "page_title", "page_type", "event_version"]) {
    assert.ok(pageView.includes(param), `GA4 - page_view sem ${param}`);
  }
  const interactions = row("| `GA4 - interações`");
  const listed = new Set(codeList(interactions.split("parâmetros")[1] ?? ""));
  if (interactions.includes("5 `campaign_*`")) {
    for (const p of ALLOWED_PARAMS) if (p.startsWith("campaign_")) listed.add(p);
  }
  // page_title só vai no page_view (as interações não o enviam).
  for (const param of ALLOWED_PARAMS.filter((p) => p !== "page_title")) {
    assert.ok(listed.has(param), `GA4 - interações sem ${param}`);
  }
});

test("tabela de eventos: cada evento do código tem uma linha, e só com parâmetros permitidos", () => {
  const allowed = new Set<string>([...ALLOWED_PARAMS, "campaign_*"]);
  for (const event of ALL_EVENTS) {
    const line = row(`| \`${event}\` |`);
    const params = (line.split("|")[3] ?? "").match(/`([a-z_*]+)`/g)?.map((p) => p.slice(1, -1)) ?? [];
    for (const param of params) assert.ok(allowed.has(param), `${event}: parâmetro ${param} não existe no código`);
  }
});

test("definições personalizadas do GA4: incluem as que o DaBi Hub consulta e só parâmetros reais", () => {
  const line = lines.find((l) => l.includes("Definições personalizadas") && l.includes("escopo de evento"));
  assert.ok(line);
  const start = lines.indexOf(line);
  const block = lines.slice(start, start + 4).join(" ").split("O plano padrão")[0] ?? "";
  const dims = codeList(block);
  // O hub (provedor ga4) consulta customEvent:cta_type, customEvent:service_id e customEvent:section_id.
  for (const dim of ["cta_type", "service_id", "section_id"]) assert.ok(dims.includes(dim), `falta a dimensão ${dim}`);
  for (const dim of dims) assert.ok((ALLOWED_PARAMS as readonly string[]).includes(dim), `dimensão ${dim} não é parâmetro`);
});
