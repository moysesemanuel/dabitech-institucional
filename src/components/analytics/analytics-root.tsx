"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { hasAnyConsent, validGtmId } from "@/lib/analytics/consent";
import { getConsent, getServerConsent, isDebug, sendConsentDefault, subscribe, track } from "@/lib/analytics/client";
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
 * - envia um page_view por rota (também nas navegações do lado do cliente), sem duplicar;
 * - registra cliques no WhatsApp e nos elementos com data-track, por delegação.
 */
export function AnalyticsRoot() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribe, getConsent, getServerConsent);
  const allowed = hasAnyConsent(consent);
  const lastPageView = useRef<string | null>(null);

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
    if (!GTM_ID || !consent || !allowed) return;
    sendConsentDefault(consent);
    startGtm();
  }, [allowed, consent]);

  // Um page_view por caminho. Mudar só o #âncora não conta; o Strict Mode (dev) não duplica
  // porque o último caminho enviado fica guardado. Sem consentimento nada é enviado (no modo de
  // depuração o evento só aparece no console) e, ao aceitar, a página atual é registrada uma vez.
  useEffect(() => {
    if (!allowed && !isDebug()) return;
    const key = `${allowed}|${pathname}${window.location.search}`;
    if (lastPageView.current === key) return;
    lastPageView.current = key;
    track(EVENTS.pageView, {
      page_location: pageLocation(window.location.origin, pathname, window.location.search),
      page_title: document.title,
    });
  }, [allowed, pathname]);

  return (
    <>
      {GTM_ID && allowed ? (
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

let gtmStarted = false;
/** Evento que o contêiner do GTM espera encontrar no dataLayer ao carregar (equivale ao snippet oficial). */
function startGtm() {
  if (gtmStarted) return;
  gtmStarted = true;
  const w = window as Window & { dataLayer?: unknown[] };
  (w.dataLayer ??= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
}
