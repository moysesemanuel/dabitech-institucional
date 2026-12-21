"use client";

import { Analytics } from "@vercel/analytics/next";
import { isInternalVisit } from "@/lib/analytics/internal-visit";
import { sanitizePageUrl } from "@/lib/analytics/events";

/**
 * Vercel Web Analytics (sem cookies), lido pelo Dabi Hub. Visitas internas e de navegadores automatizados não contam,
 * e a URL sai com a mesma limpeza do `page_location` do GTM (caminho normalizado, só utm_*, sem fragmento).
 */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        if (isInternalVisit()) return null;
        let url: string | undefined;
        try {
          url = sanitizePageUrl(new URL(event.url, window.location.origin).href);
        } catch {
          url = undefined;
        }
        return url ? { ...event, url } : null;
      }}
    />
  );
}
