"use client";

import { useEffect } from "react";
import { oncePerPageView, track } from "@/lib/analytics/client";
import { EVENTS } from "@/lib/analytics/events";

/**
 * `page_not_found` uma vez por visualização. O caminho pedido vai normalizado em `page_path` (sem query, sem
 * fragmento, cortado; caminhos com cara de dado pessoal viram "/(removido)"), e o page_view da mesma página já sai
 * com `page_type=not_found`. Com isso, relatórios separam rotas inexistentes (ex.: robôs procurando /contact) das
 * páginas reais sem apagar nada.
 */
export function NotFoundTracker() {
  useEffect(() => {
    if (oncePerPageView("not_found")) track(EVENTS.pageNotFound, {});
  }, []);
  return null;
}
