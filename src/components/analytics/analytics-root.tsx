"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { hasAnyConsent, validGtmId } from "@/lib/analytics/consent";
import {
  getConsent,
  getServerConsent,
  startMeasurement,
  subscribe,
  track,
  trackPageView,
} from "@/lib/analytics/client";
import { isInternalVisit, subscribeInternalVisit } from "@/lib/analytics/internal-visit";
import { ctaTextFrom, EVENTS, isWhatsappUrl, pageLocation } from "@/lib/analytics/events";
import { ConsentBanner } from "./consent-banner";

const GTM_ID = validGtmId(process.env.NEXT_PUBLIC_GTM_ID);

// Ambientes do GTM (opcional): permitem publicar uma versão de teste do contêiner só em homologação.
const SAFE = /^[A-Za-z0-9_-]+$/;
function gtmEnvironmentQuery(): string {
  const auth = process.env.NEXT_PUBLIC_GTM_AUTH;
  const preview = process.env.NEXT_PUBLIC_GTM_PREVIEW;
  if (!auth || !preview || !SAFE.test(auth) || !SAFE.test(preview)) return "";
  return `&gtm_auth=${auth}&gtm_preview=${preview}&gtm_cookies_win=x`;
}

/** Região da página onde está o elemento, usada como cta_id quando o link não declara data-cta. */
function regionOf(el: Element): string {
  if (el.closest("header")) return "cabecalho";
  if (el.closest("footer")) return "rodape";
  const section = el.closest("section[id]");
  return section?.id ?? "pagina";
}

function onClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const link = target.closest<HTMLAnchorElement>("a[href]");
  if (link && isWhatsappUrl(link.href)) {
    track(EVENTS.whatsappClick, {
      cta_id: link.dataset.cta ?? regionOf(link),
      cta_text: link.dataset.label ?? ctaTextFrom(link.textContent ?? ""),
      example_segment: link.dataset.segment,
      link_domain: new URL(link.href).hostname,
    });
    return;
  }

  // Demais ações declaradas no HTML: data-track="cta_click" | "example_open".
  const el = target.closest<HTMLElement>("[data-track]");
  const name = el?.dataset.track;
  if (!el || (name !== EVENTS.ctaClick && name !== EVENTS.exampleOpen)) return;
  const href = el instanceof HTMLAnchorElement ? new URL(el.href) : null;
  track(name, {
    cta_id: el.dataset.cta,
    cta_text: el.dataset.label ?? ctaTextFrom(el.textContent ?? ""),
    example_segment: el.dataset.segment,
    ui_location: el.dataset.location,
    link_url: href && href.origin === window.location.origin ? `${href.pathname}${href.hash}` : undefined,
  });
}

// "toggle" não sobe pelo DOM; por isso é ouvido na fase de captura.
function onToggle(event: Event) {
  const details = event.target;
  if (!(details instanceof HTMLDetailsElement) || !details.open) return;
  if (details.dataset.track !== EVENTS.faqOpen) return;
  track(EVENTS.faqOpen, { faq_question: details.querySelector("summary")?.textContent ?? undefined });
}

/**
 * Medição do site inteiro (incluído uma vez, no layout raiz):
 * - carrega o Google Tag Manager só depois do consentimento e só se NEXT_PUBLIC_GTM_ID existir;
 * - envia um page_view por rota (também nas navegações do lado do cliente), no máximo um por
 *   categoria de consentimento, mesmo que o visitante autorize outra categoria na mesma página;
 * - registra cliques no WhatsApp e nos elementos com data-track, por delegação.
 */
export function AnalyticsRoot() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribe, getConsent, getServerConsent);
  const allowed = hasAnyConsent(consent);
  // Visita interna (equipe ou agente de teste): o GTM nem carrega. No servidor é sempre false.
  const internal = useSyncExternalStore(subscribeInternalVisit, isInternalVisit, () => false);

  useEffect(() => {
    document.addEventListener("click", onClick);
    document.addEventListener("toggle", onToggle, true);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("toggle", onToggle, true);
    };
  }, []);

  // Ordem no dataLayer: estado do Consent Mode, depois gtm.js, depois os eventos da página.
  // Este efeito vem antes do page_view de propósito (efeitos rodam na ordem em que são declarados).
  // O <Script> abaixo é inserido no mesmo ciclo, mas o gtm.js só executa depois de baixado,
  // quando esses comandos já estão no dataLayer.
  useEffect(() => {
    if (GTM_ID) startMeasurement();
  }, [consent]);

  // page_view ao abrir cada caminho e quando a escolha muda. trackPageView só envia para as
  // categorias que ainda não receberam esta página: mudar só o #âncora não conta, o Strict Mode
  // (dev) não duplica e autorizar uma segunda categoria envia a página atual só para ela.
  useEffect(() => {
    trackPageView(pathname, window.location.search, {
      page_location: pageLocation(window.location.origin, pathname, window.location.search),
      page_title: document.title,
    });
  }, [consent, pathname]);

  return (
    <>
      {GTM_ID && allowed && !internal ? (
        <Script
          id="gtm"
          strategy="afterInteractive"
          src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}${gtmEnvironmentQuery()}`}
        />
      ) : null}
      {GTM_ID ? <ConsentBanner /> : null}
    </>
  );
}
