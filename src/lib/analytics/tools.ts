// Ferramentas de medição efetivamente configuradas neste build (variáveis públicas, embutidas pelo Next na compilação).
// O ID do GTM sozinho não ativa nada: GA4 e Meta Pixel são declarados um a um, depois de publicados no contêiner.

import { toolsFrom, validGtmId, type Tools } from "./consent.ts";

export const GTM_ID: string | null = validGtmId(process.env.NEXT_PUBLIC_GTM_ID);

export const TOOLS: Tools = toolsFrom(
  process.env.NEXT_PUBLIC_GTM_ID,
  process.env.NEXT_PUBLIC_GA4_ACTIVE,
  process.env.NEXT_PUBLIC_META_PIXEL_ACTIVE,
);
