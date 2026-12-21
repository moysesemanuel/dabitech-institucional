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

/** Tudo o que a página mostra como pendente. Cada item precisa estar no checklist de docs/privacidade.md. */
export const PENDING = {
  razaoSocial: pending("razão social"),
  cnpj: pending("CNPJ"),
  endereco: pending("endereço completo do controlador"),
  encarregado: pending("nome do encarregado (DPO)"),
  encarregadoEmail: pending("e-mail do encarregado"),
  vigencia: pending("data de início de vigência"),
  planoVercel: pending("plano contratado na Vercel"),
  planoSentry: pending("plano contratado no Sentry"),
  retencaoWebAnalytics: pending("prazo de retenção dos relatórios do Vercel Web Analytics"),
  retencaoContatos: pending("prazo de guarda das conversas e e-mails de contato"),
  provedorEmail: pending("provedor de e-mail"),
  duracaoFbp: pending("duração do cookie _fbp"),
  mecanismoTransferencia: pending("mecanismo de transferência internacional de cada fornecedor"),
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

/**
 * Ferramentas e serviços que tratam dados de quem visita o site.
 * `measurementEnabled`: o contêiner do Google Tag Manager está configurado (NEXT_PUBLIC_GTM_ID válido).
 * Sem ele, o GTM, o Google Analytics 4 e o Meta Pixel não são carregados de forma alguma.
 */
export function tools(measurementEnabled: boolean): Tool[] {
  const optional: ToolStatus = measurementEnabled ? "ativo-com-consentimento" : "inativo";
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
        "Data e hora, página visitada, site de origem (referrer), parâmetros de campanha filtrados, localização aproximada (país, estado e cidade), sistema operacional, navegador e tipo de aparelho. Não usa cookies: o visitante é reconhecido por um código gerado a partir da requisição, descartado em 24 horas.",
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
      name: "Google Tag Manager e Google Analytics 4",
      provider: "Google LLC",
      status: optional,
      purpose: "Medir em detalhe como o site é usado (páginas, cliques em botões e origem das visitas).",
      data:
        "Identificador do navegador gravado em cookie, páginas visitadas, cliques em botões, origem da visita e dados técnicos do aparelho. O site não envia nome, e-mail nem telefone e descarta valores que pareçam esses dados.",
      legalBasis: `Consentimento (LGPD, art. 7º, I), ${LEGAL_REVIEW}.`,
    },
    {
      name: "Meta Pixel",
      provider: "Meta Platforms, Inc.",
      status: optional,
      purpose: "Saber se visitas e contatos vieram dos anúncios da DaBi Tech nas redes da Meta.",
      data: "Identificador do navegador gravado em cookie, páginas visitadas, ações de contato e dados técnicos do aparelho.",
      legalBasis: `Consentimento (LGPD, art. 7º, I), ${LEGAL_REVIEW}.`,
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

/** Cookies e itens de armazenamento local (tabela da página). */
export function storageItems(): StorageItem[] {
  return [
    {
      name: CONSENT_STORAGE_KEY,
      type: "Armazenamento local",
      provider: "DaBi Tech (próprio site)",
      purpose: "Guardar a sua escolha no aviso de privacidade (o que foi autorizado e quando), para não perguntar de novo.",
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
      duration: "2 anos (padrão do Google; o navegador pode encurtar).",
      category: "Medição",
      optional: true,
    },
    {
      name: "_ga_<ID>",
      type: "Cookie",
      provider: "Google (Google Analytics 4)",
      purpose: "Manter o estado da sessão no Google Analytics.",
      duration: "2 anos (padrão do Google; o navegador pode encurtar).",
      category: "Medição",
      optional: true,
    },
    {
      name: "_fbp",
      type: "Cookie",
      provider: "Meta (Meta Pixel)",
      purpose: "Identificar o navegador para medir os resultados dos anúncios da Meta.",
      duration: PENDING.duracaoFbp,
      category: "Publicidade",
      optional: true,
    },
  ];
}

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
