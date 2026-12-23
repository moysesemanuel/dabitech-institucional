// Dados estruturados da política de privacidade (/privacidade): metadados, seções, ferramentas e
// armazenamento no navegador. Sem dependências do React nem de aliases, para ser testado com `node --test`.
//
// A política descreve o que o código faz de verdade (inventário em docs/privacidade.md). Ao ligar,
// trocar ou remover uma ferramenta, atualize este arquivo, a página e o documento juntos.
// Dados da empresa que não estão confirmados no projeto aparecem como "[confirmar: …]": nunca invente.

import { CONSENT_STORAGE_KEY } from "./analytics/consent.ts";
import { INTERNAL_VISIT_NAME } from "./analytics/internal-visit.ts";

export const PRIVACY_PATH = "/privacidade";

// Metadados não podem conter marcadores "[confirmar: …]" (aparecem no Google e nas redes): ver testes.
export const PRIVACY_TITLE = "Política de Privacidade | DaBi Tech";
export const PRIVACY_DESCRIPTION =
  "Como o site da DaBi Tech trata dados pessoais: ferramentas usadas, cookies e armazenamento no navegador, finalidades, compartilhamentos e como exercer seus direitos pela LGPD.";

/** Marcador visível de informação que o proprietário ainda precisa confirmar. */
export function pending(what: string): string {
  return `[confirmar: ${what}]`;
}

/** Dados do controlador confirmados pelo proprietário (22/12/2026). Sem endereço residencial: só a cidade. */
export const COMPANY = {
  legalName: "57.936.721 MOYSES EMANUEL COSTA SILVA",
  tradeName: "DaBi Tech",
  cnpj: "57.936.721/0001-25",
  legalForm: "microempreendedor individual (MEI)",
  city: "Curitiba/PR, Brasil",
  privacyEmail: "contato@dabitech.com.br",
  emailProvider: "Zoho Mail (Zoho Corporation)",
  hostingPlan: "Hobby",
  sentryPlan: "gratuito (Developer)",
} as const;

/**
 * Configurações que dependem de uma decisão ou consulta do proprietário em ferramenta externa. `null` = ainda não
 * confirmada: a página mostra o marcador quando a ferramenta correspondente está ativa.
 */
export const CONFIG = {
  /**
   * Retenção configurada no GA4 (Administrador → Retenção de dados), confirmada pelo proprietário em 23/12/2026:
   * eventos e usuários com 2 meses; "Redefinir dados do usuário em nova atividade" desativado.
   */
  ga4EventRetention: "2 meses" as "2 meses" | "14 meses" | null,
  ga4UserRetention: "2 meses" as "2 meses" | "14 meses" | null,
  ga4ResetOnNewActivity: false as boolean | null,
  /** Duração dos cookies da Meta, conferida no navegador ou no Gerenciador de Eventos quando o Pixel for ligado. */
  fbpDuration: null as string | null,
  fbcDuration: null as string | null,
  /** Data da publicação efetiva da política (vigência). */
  effectiveDate: null as string | null,
  /** Região do data center da conta do Zoho Mail (ex.: Estados Unidos, União Europeia). */
  zohoDataCenter: "Estados Unidos" as string | null,
};

/** Tudo o que a página pode mostrar como pendente. Cada item precisa estar no checklist de docs/privacidade.md. */
export const PENDING = {
  vigencia: pending("data de início de vigência (dia da publicação efetiva)"),
  retencaoGa4: pending("períodos de retenção de eventos e de usuários configurados no GA4"),
  duracaoFbp: pending("duração do cookie _fbp"),
  duracaoFbc: pending("duração do cookie _fbc"),
  zohoDataCenter: pending("região do data center da conta Zoho Mail"),
} as const;

export type SectionId =
  | "resumo"
  | "controlador"
  | "dados-e-ferramentas"
  | "finalidades-e-bases-legais"
  | "cookies-e-armazenamento"
  | "consentimento"
  | "retencao"
  | "compartilhamento"
  | "transferencias-internacionais"
  | "direitos"
  | "seguranca"
  | "menores"
  | "alteracoes";

/** Ordem e títulos das seções (sumário e títulos H2 da página). */
export const SECTIONS: readonly { id: SectionId; title: string }[] = [
  { id: "resumo", title: "Resumo" },
  { id: "controlador", title: "Quem é o controlador e como falar conosco" },
  { id: "dados-e-ferramentas", title: "Quais dados tratamos e com quais ferramentas" },
  { id: "finalidades-e-bases-legais", title: "Finalidades e bases legais" },
  { id: "cookies-e-armazenamento", title: "Cookies e armazenamento no navegador" },
  { id: "consentimento", title: "Consentimento e como mudar sua escolha" },
  { id: "retencao", title: "Por quanto tempo guardamos os dados" },
  { id: "compartilhamento", title: "Com quem os dados são compartilhados" },
  { id: "transferencias-internacionais", title: "Transferências internacionais" },
  { id: "direitos", title: "Seus direitos" },
  { id: "seguranca", title: "Segurança" },
  { id: "menores", title: "Crianças e adolescentes" },
  { id: "alteracoes", title: "Alterações desta política" },
];

export function sectionTitle(id: SectionId): string {
  const section = SECTIONS.find((item) => item.id === id);
  if (!section) throw new Error(`Seção desconhecida: ${id}`);
  return section.title;
}

export type ToolStatus = "ativo" | "ativo-com-consentimento" | "inativo";

export type Tool = {
  name: string;
  provider: string;
  status: ToolStatus;
  purpose: string;
  data: string;
  legalBasis: string;
};

const LEGAL_REVIEW = "a validar em revisão jurídica";

/** Ferramentas opcionais efetivamente configuradas (mesma configuração do aviso: `src/lib/analytics/tools.ts`). */
export type ActiveTools = { analytics: boolean; marketing: boolean };

/**
 * Ferramentas e serviços que tratam dados de quem visita o site. GA4 e Meta Pixel têm estado próprio: o ID do GTM
 * sozinho não ativa nenhum dos dois. O GTM só carrega quando alguma das duas está ativa e foi autorizada.
 */
export function tools(active: ActiveTools): Tool[] {
  const status = (on: boolean): ToolStatus => (on ? "ativo-com-consentimento" : "inativo");
  return [
    {
      name: "Hospedagem do site",
      provider: "Vercel Inc.",
      status: "ativo",
      purpose: "Entregar as páginas, proteger o site contra abusos e diagnosticar falhas de funcionamento.",
      data: "Dados técnicos de cada acesso: endereço IP, navegador (user agent), página pedida, data e hora e região do servidor.",
      legalBasis: `Legítimo interesse (LGPD, art. 7º, IX), ${LEGAL_REVIEW}.`,
    },
    {
      name: "Vercel Web Analytics",
      provider: "Vercel Inc.",
      status: "ativo",
      purpose: "Contar visitas e páginas vistas de forma agregada, para saber quais conteúdos interessam.",
      data:
        "Data e hora, página visitada, site de origem (referrer), parâmetros de campanha filtrados, localização aproximada (país, estado e cidade), sistema operacional, navegador e tipo de aparelho. Não usa cookies de terceiros: segundo a Vercel, o visitante é reconhecido por um código gerado a partir da requisição, descartado em 24 horas, sem vínculo com o endereço IP.",
      legalBasis: `Legítimo interesse (LGPD, art. 7º, IX), ${LEGAL_REVIEW}.`,
    },
    {
      name: "Sentry",
      provider: "Functional Software, Inc. (Sentry)",
      status: "ativo",
      purpose: "Registrar erros do site e uma amostra de 10% das medições de desempenho, para corrigir falhas.",
      data:
        "Mensagem e local do erro, endereço da página, navegador, sistema operacional e tempos de carregamento. O envio de dados pessoais padrão está desligado: o endereço IP não é enviado nem inferido, valores sensíveis de cabeçalhos e cookies são filtrados e o conteúdo de formulários não é coletado. Não há gravação de sessão (replay).",
      legalBasis: `Legítimo interesse (LGPD, art. 7º, IX), para segurança e funcionamento do site, ${LEGAL_REVIEW}.`,
    },
    {
      name: "Google Tag Manager",
      provider: "Google LLC",
      status: status(active.analytics || active.marketing),
      purpose: "Carregar, só depois da sua autorização, as ferramentas de medição e de publicidade ativas.",
      data:
        "Segundo o Google, o Tag Manager não coleta nem guarda dados de visitantes, exceto registros técnicos de cada requisição, apagados em até 14 dias.",
      legalBasis: `Consentimento (LGPD, art. 7º, I), junto com a ferramenta que ele carrega, ${LEGAL_REVIEW}.`,
    },
    {
      name: "Google Analytics 4",
      provider: "Google LLC",
      status: status(active.analytics),
      purpose: "Medir em detalhe como o site é usado (páginas, cliques em botões e origem das visitas).",
      data:
        "Identificador do navegador gravado em cookie, páginas visitadas, cliques em botões, origem da visita e dados técnicos do aparelho. Segundo o Google, o GA4 não registra nem armazena endereços IP. O site não envia nome, e-mail nem telefone e descarta valores que pareçam esses dados.",
      legalBasis: `Consentimento para medição (LGPD, art. 7º, I), ${LEGAL_REVIEW}.`,
    },
    {
      name: "Meta Pixel",
      provider: "Meta Platforms, Inc.",
      status: status(active.marketing),
      purpose: "Saber se visitas e contatos vieram dos anúncios da DaBi Tech nas redes da Meta. Um clique no WhatsApp é registrado como intenção de contato, não como venda.",
      data:
        "Identificador do navegador gravado em cookie, páginas visitadas, cliques de contato e dados técnicos do aparelho. O site não envia nome, e-mail nem telefone ao Pixel e não usa a correspondência avançada.",
      legalBasis: `Consentimento para publicidade (LGPD, art. 7º, I), ${LEGAL_REVIEW}.`,
    },
  ];
}

export const TOOL_STATUS_LABEL: Record<ToolStatus, string> = {
  ativo: "Ativo",
  "ativo-com-consentimento": "Só com o seu consentimento",
  inativo: "Não ativo no momento",
};

export type StorageCategory = "Necessário" | "Medição" | "Publicidade";

export type StorageItem = {
  name: string;
  type: "Cookie" | "Armazenamento local" | "Cookie e armazenamento local";
  provider: string;
  purpose: string;
  duration: string;
  category: StorageCategory;
  /** Só gravado quando a ferramenta estiver ativa e houver consentimento. */
  optional: boolean;
};

/** Duração exibida: o valor confirmado, o marcador (ferramenta ativa sem valor confirmado) ou "não gravado". */
function durationFor(on: boolean, confirmed: string | null, marker: string): string {
  if (!on) return "Não é gravado: ferramenta não ativa no momento.";
  return confirmed ?? marker;
}

/** Cookies e itens de armazenamento local (tabela da página). */
export function storageItems(active: ActiveTools): StorageItem[] {
  return [
    {
      name: CONSENT_STORAGE_KEY,
      type: "Armazenamento local",
      provider: "DaBi Tech (próprio site)",
      purpose: "Guardar a sua escolha no aviso de privacidade (o que foi autorizado, o que foi apresentado e quando), para não perguntar de novo.",
      duration: "Até você limpar os dados do site no navegador ou mudar a escolha.",
      category: "Necessário",
      optional: false,
    },
    {
      name: INTERNAL_VISIT_NAME,
      type: "Cookie e armazenamento local",
      provider: "DaBi Tech (próprio site)",
      purpose:
        "Marcar navegadores da equipe da DaBi Tech, para que as visitas internas não entrem nas estatísticas. Só é gravado quando o endereço é aberto com o parâmetro ?interno=1; visitantes não recebem esta marca.",
      duration: "400 dias (cookie) ou até ser removido.",
      category: "Necessário",
      optional: false,
    },
    {
      name: "_ga",
      type: "Cookie",
      provider: "Google (Google Analytics 4)",
      purpose: "Distinguir navegadores nas estatísticas do Google Analytics.",
      duration: durationFor(active.analytics, "2 anos (padrão do Google; o navegador pode encurtar).", ""),
      category: "Medição",
      optional: true,
    },
    {
      name: "_ga_<ID>",
      type: "Cookie",
      provider: "Google (Google Analytics 4)",
      purpose: "Manter o estado da sessão no Google Analytics.",
      duration: durationFor(active.analytics, "2 anos (padrão do Google; o navegador pode encurtar).", ""),
      category: "Medição",
      optional: true,
    },
    {
      name: "_fbp",
      type: "Cookie",
      provider: "Meta (Meta Pixel)",
      purpose: "Identificar o navegador para medir os resultados dos anúncios da Meta.",
      duration: durationFor(active.marketing, CONFIG.fbpDuration, PENDING.duracaoFbp),
      category: "Publicidade",
      optional: true,
    },
    {
      name: "_fbc",
      type: "Cookie",
      provider: "Meta (Meta Pixel)",
      purpose: "Guardar o identificador do clique quando a visita vem de um anúncio da Meta.",
      duration: durationFor(active.marketing, CONFIG.fbcDuration, PENDING.duracaoFbc),
      category: "Publicidade",
      optional: true,
    },
  ];
}

/** Prazos de guarda aprovados pela DaBi Tech para contatos e relação comercial (decisão interna, não mínimo legal). */
export const CONTACT_RETENTION: readonly { what: string; how: string }[] = [
  {
    what: "Contato sem interesse comercial",
    how: "até 30 dias, eliminado antes quando a finalidade acabar e não houver fundamento para guardar.",
  },
  {
    what: "Oportunidade comercial sem contratação",
    how: "até 6 meses depois da última interação comercial relevante, quando houver finalidade e fundamento para guardar.",
  },
  { what: "Negociação em andamento", how: "enquanto for necessária, com revisão periódica." },
  { what: "Oportunidade perdida", how: "até 6 meses depois da última interação relevante, nas mesmas condições." },
  {
    what: "Cliente contratado",
    how: "durante a relação contratual e pelos períodos necessários para cumprir obrigações legais e exercer direitos.",
  },
  { what: "Documentos fiscais", how: "pelo prazo exigido pela legislação aplicável." },
  {
    what: "Comunicações de marketing",
    how: "só com finalidade e base legal adequadas, respeitando as suas preferências e a revogação a qualquer momento.",
  },
  {
    what: "Estatísticas efetivamente anonimizadas",
    how: "podem ser mantidas enquanto forem úteis, porque não identificam ninguém.",
  },
];

/** Direitos do titular (LGPD, art. 18). */
export const RIGHTS: readonly string[] = [
  "Confirmar se tratamos dados seus.",
  "Acessar os dados.",
  "Corrigir dados incompletos, inexatos ou desatualizados.",
  "Pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários, excessivos ou tratados em desacordo com a LGPD.",
  "Pedir a portabilidade dos dados a outro fornecedor, nos termos da regulamentação da ANPD.",
  "Pedir a eliminação dos dados tratados com o seu consentimento.",
  "Saber com quais entidades públicas e privadas compartilhamos dados.",
  "Saber que pode não dar o consentimento e quais as consequências da recusa.",
  "Revogar o consentimento a qualquer momento.",
];
