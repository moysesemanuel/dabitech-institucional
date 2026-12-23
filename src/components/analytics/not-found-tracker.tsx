"use client";

import { useEffect } from "react";
import { markNotFound } from "@/lib/analytics/client";

/**
 * Marca a página como 404: o `page_not_found` sai logo depois do `page_view` desta página, para as mesmas categorias
 * (ver `markNotFound` em client.ts). O caminho pedido vai normalizado em `page_path` e `page_location` (sem query, sem
 * fragmento, cortado; trechos com cara de dado pessoal ou token viram "(removido)"), e o page_view da mesma página já
 * sai com `page_type=not_found`. Com isso, relatórios separam rotas inexistentes (ex.: robôs procurando /contact) das
 * páginas reais sem apagar nada.
 */
export function NotFoundTracker() {
  useEffect(() => {
    markNotFound();
  }, []);
  return null;
}
