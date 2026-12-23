"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { CONSENT_STORAGE_KEY, hasAnyConsent, hasAnyTool } from "@/lib/analytics/consent";
import { GTM_ID, TOOLS } from "@/lib/analytics/tools";
import {
  getConsent,
  getServerConsent,
  setActiveTools,
  startMeasurement,
  subscribe,
  syncConsentFromStorage,
  track,
  trackPageView,
} from "@/lib/analytics/client";
import { isInternalVisit, subscribeInternalVisit } from "@/lib/analytics/internal-visit";
import { ctaTextFrom, EVENTS, isWhatsappUrl } from "@/lib/analytics/events";
import { classifyClick, internalLinkPath, pageTypeFor, SERVICE_IDS, whatsappClickParams } from "@/lib/analytics/catalog";
import { useEngagementTracking } from "./engagement";
import { ConsentBanner } from "./consent-banner";

// Sem contêiner ou sem nenhuma ferramenta declarada ativa, nada vai ao dataLayer (nem com uma escolha salva antes).
// Com só uma ferramenta, só a categoria dela existe: "aceitar só publicidade" sem Meta Pixel não carrega o GTM.
setActiveTools(TOOLS);
const ENABLED = GTM_ID !== null && hasAnyTool(TOOLS);

// Ambientes do GTM (opcional): permitem publicar uma versão de teste do contêiner só em homologação.
const SAFE = /^[A-Za-z0-9_-]+$/;
function gtmEnvironmentQuery(): string {
  const auth = process.env.NEXT_PUBLIC_GTM_AUTH;
  const preview = process.env.NEXT_PUBLIC_GTM_PREVIEW;
  if (!auth || !preview || !SAFE.test(auth) || !SAFE.test(preview)) return "";
  return `&gtm_auth=${auth}&gtm_preview=${preview}&gtm_cookies_win=x`;
}

/**
 * Região da página onde está o elemento (cta_position, e cta_id quando o link não declara data-cta). Elementos fora
 * de seções, como as barras fixas de WhatsApp, declaram a região com `data-region`.
 */
function regionOf(el: Element): string {
  const declared = el.closest<HTMLElement>("[data-region]")?.dataset.region;
  if (declared) return declared;
  if (el.closest("header")) return "cabecalho";
  if (el.closest("footer")) return "rodape";
  const section = el.closest("section[id]");
  return section?.id ?? "pagina";
}

/** Card de solução (SOLUTIONS) onde o elemento está, marcado com data-solution no catálogo da home. */
function solutionOf(el: Element): keyof typeof SERVICE_IDS | undefined {
  const id = el.closest<HTMLElement>("[data-solution]")?.dataset.solution;
  return id && id in SERVICE_IDS ? (id as keyof typeof SERVICE_IDS) : undefined;
}

function onClick(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const pageType = pageTypeFor(window.location.pathname);

  const link = target.closest<HTMLAnchorElement>("a[href]");
  if (link && isWhatsappUrl(link.href)) {
    // Um evento por clique; da URL só vai o host (a mensagem pré-preenchida nunca entra no evento).
    track(
      EVENTS.whatsappClick,
      whatsappClickParams({
        href: link.href,
        pageType,
        region: regionOf(link),
        declaredCta: link.dataset.cta,
        segment: link.dataset.segment,
        solutionId: solutionOf(link),
        declaredService: link.dataset.service,
        text: link.dataset.label ?? ctaTextFrom(link.textContent ?? ""),
      }),
    );
    return;
  }

  // Ações declaradas no HTML: data-track="cta_click" | "example_open".
  const el = target.closest<HTMLElement>("[data-track]");
  const name = el?.dataset.track;
  if (el && (name === EVENTS.ctaClick || name === EVENTS.exampleOpen)) {
    const href = el instanceof HTMLAnchorElement ? new URL(el.href) : null;
    track(name, {
      cta_id: el.dataset.cta,
      cta_text: el.dataset.label ?? ctaTextFrom(el.textContent ?? ""),
      cta_position: regionOf(el),
      example_segment: el.dataset.segment,
      ui_location: el.dataset.location,
      // Mesma regra dos demais links internos: caminho normalizado e só âncora simples; nunca a query.
      link_url: href && href.origin === window.location.origin ? internalLinkPath(href) : undefined,
    });
    return;
  }

  // Demais links: um único evento por clique (e-mail, telefone, rede social, produto, serviço, navegação, saída).
  if (!link) return;
  const solutionId = solutionOf(link);
  const kind = classifyClick({
    href: link.href,
    origin: window.location.origin,
    region: regionOf(link),
    inNav: link.closest("nav") !== null,
    solutionId,
  });
  if (!kind) return;
  const { event: eventName, ...params } = kind;
  track(eventName, {
    ...params,
    cta_position: regionOf(link),
    // Texto do link só onde não pode trazer dado pessoal: e-mail e telefone nunca levam o texto (é o endereço).
    cta_text: eventName === EVENTS.emailClick || eventName === EVENTS.phoneClick
      ? undefined
      : link.dataset.label ?? ctaTextFrom(link.getAttribute("aria-label") ?? link.textContent ?? ""),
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
 * - carrega o Google Tag Manager só depois do consentimento de uma categoria com ferramenta ativa
 *   (NEXT_PUBLIC_GTM_ID e NEXT_PUBLIC_GA4_ACTIVE / NEXT_PUBLIC_META_PIXEL_ACTIVE);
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
    // Escolha feita (ou retirada) em outra aba do site: vale também nesta, sem esperar recarregar.
    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_STORAGE_KEY || event.key === null) syncConsentFromStorage();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("toggle", onToggle, true);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Ordem no dataLayer: estado do Consent Mode, depois gtm.js, depois os eventos da página.
  // Este efeito vem antes do page_view de propósito (efeitos rodam na ordem em que são declarados).
  // O <Script> abaixo é inserido no mesmo ciclo, mas o gtm.js só executa depois de baixado,
  // quando esses comandos já estão no dataLayer.
  useEffect(() => {
    if (ENABLED) startMeasurement();
  }, [consent]);

  // page_view ao abrir cada caminho e quando a escolha muda. trackPageView só envia para as
  // categorias que ainda não receberam esta página: mudar só o #âncora não conta, o Strict Mode
  // (dev) não duplica e autorizar uma segunda categoria envia a página atual só para ela.
  // page_path, page_location e page_referrer saem de window.location, já limpos, em client.ts.
  useEffect(() => {
    trackPageView({ page_title: document.title });
  }, [consent, pathname]);

  // Rolagem (25/50/75/90/100) e seções vistas, uma vez por visualização de página.
  useEngagementTracking(pathname);

  return (
    <>
      {ENABLED && GTM_ID && allowed && !internal ? (
        <Script
          id="gtm"
          strategy="afterInteractive"
          src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}${gtmEnvironmentQuery()}`}
        />
      ) : null}
      {ENABLED ? <ConsentBanner tools={TOOLS} /> : null}
    </>
  );
}
