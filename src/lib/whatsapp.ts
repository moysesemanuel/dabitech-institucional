// Mensagens iniciais do WhatsApp, uma por contexto. O visitante pode editar o texto antes de enviar.
//
// O texto é copy fixa do site e vai só no link `wa.me/...?text=`: ele NUNCA é enviado à medição. O clique chega ao
// dataLayer como `whatsapp_click` com `cta_id`, `cta_position`, `service_id` e `link_domain` (só o host); a URL completa
// e a mensagem ficam fora (ver `whatsappClickParams` em src/lib/analytics/catalog.ts e docs/medicao.md).
// Sem imports do Next (caminhos relativos com extensão): testável com `node --test`.

import { WHATSAPP_URL } from "./site.ts";

/** Contextos com mensagem própria. As chaves de serviço são os mesmos `service_id` da medição. */
export type WhatsappContext =
  | "geral"
  | "contato_final"
  | "emanor"
  | "dabi_price"
  | "dabi_price_demo"
  | "presenca_digital"
  | "presenca_digital_preco"
  | "sistema_sob_medida";

export const WHATSAPP_MESSAGES: Record<WhatsappContext, string> = {
  geral: "Olá! Vim pelo site da DaBi Tech e gostaria de conversar.",
  contato_final: "Olá! Vim pelo site da DaBi Tech. Quero conversar sobre uma solução para o meu negócio.",
  emanor: "Olá! Vim pelo site da DaBi Tech e quero saber mais sobre o Emanor, a agenda online.",
  dabi_price: "Olá! Vim pelo site da DaBi Tech e quero saber mais sobre o DaBi Price, de precificação.",
  dabi_price_demo: "Olá! Vim pelo site da DaBi Tech e quero solicitar uma demonstração do DaBi Price.",
  presenca_digital:
    "Olá! Vim pela página do DaBi Presença Digital e gostaria de criar um site profissional para o meu negócio.",
  presenca_digital_preco:
    "Olá! Vi o valor do DaBi Presença Digital no site e gostaria de uma proposta para o meu negócio.",
  sistema_sob_medida: "Olá! Vim pelo site da DaBi Tech e quero conversar sobre um sistema sob medida para o meu negócio.",
};

/** Link do WhatsApp com uma mensagem qualquer (já codificada). */
export function whatsappUrl(message: string, base: string = WHATSAPP_URL): string {
  return `${base}?text=${encodeURIComponent(message)}`;
}

/** Link do WhatsApp com a mensagem do contexto. */
export function whatsappLink(context: WhatsappContext): string {
  return whatsappUrl(WHATSAPP_MESSAGES[context]);
}
