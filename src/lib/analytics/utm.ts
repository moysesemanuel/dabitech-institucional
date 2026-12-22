/**
 * Contrato de normalização de UTMs, versão 1 (mesma regra do DaBi Hub, `src/lib/utm.ts` lá, decisão D-103).
 *
 * Aplicada antes de montar o `page_location` e os `campaign_*` enviados ao GTM, para o GA4 receber valores já
 * normalizados e o hub (gerador de campanhas, CRM, histórico, recomendações) chegar ao mesmo valor. Pura,
 * determinística e idempotente; sem dependências do navegador nem do Next, para ser testada com `node --test`.
 *
 * Os casos de contrato ficam em `tests/fixtures/utm-contract.v1.json` e são **cópia byte a byte** do arquivo
 * `src/lib/utm-contract.v1.json` do hub. Mudar a regra exige nova versão do contrato nos dois repositórios ao mesmo
 * tempo. Regra completa: `docs/medicao.md`, "Contrato de UTMs".
 */

export const UTM_CONTRACT_VERSION = 1;
/** Tamanho máximo do valor normalizado (o mesmo que o CHECK do banco exige). */
export const UTM_MAX = 60;
/** Entrada maior que isso é descartada: nenhum valor legítimo de campanha chega perto. */
export const UTM_INPUT_MAX = 500;
export const UTM_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmParam = (typeof UTM_PARAMS)[number];

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
/** Oito dígitos ou mais, com ou sem separadores: telefone, CPF, CNPJ, cartão. */
const LONG_NUMBER_RE = /\d(?:[\s().-]*\d){7,}/;
/** UUID com hífens (sem hífens, cai no hexadecimal ou no trecho opaco). */
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
/** Hexadecimal longo sem separadores, com letras e dígitos (hash, identificador de sessão). */
const HEX_RE = /^(?=[^\d]*\d)(?=.*[a-f])[0-9a-f]{16,}$/i;
/**
 * Token opaco: algum trecho de 20+ letras e dígitos sem separador, misturando os dois (gclid, fbclid, identificador
 * de usuário). Nomes de campanha com separador (`black_friday_2026`, `BlackFriday2026_Stories`) não casam.
 */
function hasOpaqueRun(value: string): boolean {
  return value.split(/[^A-Za-z0-9]+/).some((run) => run.length >= 20 && /\d/.test(run) && /[a-z]/i.test(run));
}

/** Texto com cara de dado pessoal ou de identificador (e-mail, número longo, UUID, hash, token). */
export function looksPersonal(value: string): boolean {
  const compact = value.trim();
  return (
    EMAIL_RE.test(compact) ||
    LONG_NUMBER_RE.test(compact) ||
    UUID_RE.test(compact) ||
    HEX_RE.test(compact) ||
    hasOpaqueRun(compact)
  );
}

/**
 * Decodifica `%XX` até duas vezes (links que passaram por encurtador ou redirecionador chegam com codificação dupla).
 * Sequência inválida mantém o texto como está.
 */
function decodePercent(value: string): string {
  let out = value;
  for (let i = 0; i < 2 && out.includes("%"); i++) {
    try {
      out = decodeURIComponent(out);
    } catch {
      break;
    }
  }
  return out;
}

function trimSeparators(value: string): string {
  return value.replace(/^[_.-]+|[_.-]+$/g, "");
}

/**
 * Normaliza um valor de UTM. Regras, nesta ordem:
 * 1. não texto ou entrada com mais de 500 caracteres → ausente;
 * 2. `%XX` decodificado (até duas vezes); espaços nas pontas saem; vazio → ausente;
 * 3. e-mail, número longo, UUID, hash ou token → ausente (nunca vira campanha);
 * 4. sem acentos (NFKD), minúsculas;
 * 5. espaços, `+`, `/`, `|` e `\` viram `_`; o resto fora de `[a-z0-9_.-]` sai; `_` repetido vira um;
 * 6. sem `_`, `.` ou `-` nas pontas; até 60 caracteres (cortando de novo as pontas depois do corte);
 * 7. resultado vazio, ou que passou a ter cara de dado pessoal depois da limpeza → ausente.
 */
export function normalizeUtm(value: string | null | undefined): string | undefined {
  if (typeof value !== "string" || value.length > UTM_INPUT_MAX) return undefined;
  const raw = decodePercent(value).trim();
  if (!raw || looksPersonal(raw)) return undefined;
  const clean = trimSeparators(
    raw
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[\s+/|\\]+/g, "_")
      .replace(/[^a-z0-9_.-]/g, "")
      .replace(/_{2,}/g, "_"),
  );
  const cut = trimSeparators(clean.slice(0, UTM_MAX));
  // A limpeza pode juntar trechos ("1234!5678" vira "12345678"): o resultado passa pela mesma checagem, o que
  // também garante a idempotência.
  return cut && !looksPersonal(cut) ? cut : undefined;
}

/** Formato de um valor já normalizado (o mesmo que o CHECK do banco exige). */
export const UTM_FORMAT = /^[a-z0-9_.-]{1,60}$/;
