"use client";

import { useEffect } from "react";
import { newScrollMarks, pageTypeFor, scrollPercent, TRACKED_SECTIONS } from "@/lib/analytics/catalog";
import { oncePerPageView, track } from "@/lib/analytics/client";
import { EVENTS } from "@/lib/analytics/events";

const SECTIONS = new Set<string>(TRACKED_SECTIONS);

/**
 * Rolagem e seções vistas, no máximo uma vez por marco e por seção em cada visualização de página.
 *
 * - `scroll_depth`: só depois de o visitante rolar (página curta sem rolagem não gera marcos), com
 *   `scroll_percentage` 25, 50, 75, 90 ou 100.
 * - `section_view`: seção da lista com metade dela (ou metade da tela, se a seção for mais alta que a tela) visível.
 *   A seção `contato` gera `contact_view` no lugar de `section_view`, para não contar duas vezes. Nas páginas de
 *   exemplo (negócios fictícios) as seções não são medidas: o "contato" ali é do negócio fictício.
 *
 * O "uma vez" fica no módulo (`oncePerPageView`): remontagens, Strict Mode e hidratação não duplicam; trocar de
 * página (inclusive voltar e avançar no histórico) recomeça a contagem.
 */
export function useEngagementTracking(pathname: string) {
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const doc = document.documentElement;
        const percent = scrollPercent(window.scrollY, window.innerHeight, doc.scrollHeight);
        for (const mark of newScrollMarks(percent, new Set())) {
          if (oncePerPageView(`scroll:${mark}`)) {
            track(EVENTS.scrollDepth, { scroll_percentage: String(mark) });
          }
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && pageTypeFor(pathname) !== "example") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const visible = entry.intersectionRect.height;
            const enough = entry.intersectionRatio >= 0.5 || visible >= window.innerHeight * 0.5;
            if (!enough) continue;
            const id = (entry.target as HTMLElement).id;
            if (!oncePerPageView(`section:${id}`)) continue;
            if (id === "contato") track(EVENTS.contactView, { section_id: id });
            else track(EVENTS.sectionView, { section_id: id });
          }
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] },
      );
      for (const el of document.querySelectorAll<HTMLElement>("section[id]")) {
        if (SECTIONS.has(el.id)) observer.observe(el);
      }
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [pathname]);
}
