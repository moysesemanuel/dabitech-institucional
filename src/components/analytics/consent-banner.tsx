"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { DENIED, GRANTED, type ConsentChoice, type Tools } from "@/lib/analytics/consent";
import {
  browserOptsOut,
  closePreferences,
  getConsent,
  isPreferencesOpen,
  saveConsent,
  subscribe,
} from "@/lib/analytics/client";
import { PRIVACY_POLICY_URL } from "@/lib/site";
import styles from "./consent.module.css";

// Aparece sozinho na primeira visita (se o navegador não tiver pedido para não ser rastreado)
// e quando o visitante abre "Preferências de privacidade" no rodapé.
function isVisible(): boolean {
  return isPreferencesOpen() || (getConsent() === null && !browserOptsOut());
}

/** Frase do aviso com só as ferramentas ativas (nunca cita uma ferramenta que o site não usa). */
export function bannerSummary(tools: Tools): string {
  if (tools.analytics && tools.marketing) {
    return "Usamos o Google Analytics para medir visitas e o Meta Pixel para medir campanhas, só com a sua autorização.";
  }
  if (tools.marketing) return "Usamos o Meta Pixel para medir campanhas, só com a sua autorização.";
  return "Usamos o Google Analytics para medir visitas, só com a sua autorização.";
}

export function ConsentBanner({ tools }: { tools: Tools }) {
  const visible = useSyncExternalStore(subscribe, isVisible, () => false);
  const reopened = useSyncExternalStore(subscribe, isPreferencesOpen, () => false);
  const [customizing, setCustomizing] = useState(false);
  const [draft, setDraft] = useState<ConsentChoice>(DENIED);
  const titleRef = useRef<HTMLParagraphElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const textId = useId();

  // Ao reabrir pelo rodapé: mostra as opções com a escolha atual e leva o foco ao aviso.
  useEffect(() => {
    if (!reopened) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza o painel com a escolha salva ao abrir
    setDraft(getConsent() ?? DENIED);
    setCustomizing(true);
    titleRef.current?.focus();
  }, [reopened]);

  // Avisa o resto da página (a barra fixa do WhatsApp se esconde enquanto o aviso está aberto).
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.dataset.consentOpen = "true";
    else delete root.dataset.consentOpen;
    return () => {
      delete root.dataset.consentOpen;
    };
  }, [visible]);

  // O aviso some depois da escolha. Se o foco estava nele, vai para quem abriu as preferências
  // ou, na primeira visita, para o conteúdo principal: o próximo Tab continua dentro da página.
  function moveFocusAway(target: HTMLElement | null) {
    const banner = titleRef.current?.closest("section");
    if (!banner?.contains(document.activeElement)) return;
    if (target?.isConnected) {
      target.focus();
      return;
    }
    const main = document.getElementById("conteudo");
    if (!main) return;
    main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
    main.addEventListener("blur", () => main.removeAttribute("tabindex"), { once: true });
  }

  function finish(choice: ConsentChoice) {
    const focusTarget = returnFocus.current;
    returnFocus.current = null;
    moveFocusAway(focusTarget);
    setCustomizing(false);
    saveConsent(choice);
  }

  function cancel() {
    moveFocusAway(returnFocus.current);
    returnFocus.current = null;
    closePreferences();
    setCustomizing(false);
  }

  return (
    // Sempre no HTML (vem do servidor) e escondido com `hidden`; o CSS o mostra antes da hidratação
    // quando o <html> tem data-consent-pending. Depois, quem decide é `visible`.
    <section
      className={styles.banner}
      hidden={!visible}
      aria-labelledby={titleId}
      aria-describedby={textId}
      onKeyDown={(event) => {
        if (event.key === "Escape" && getConsent() !== null) cancel();
      }}
    >
      {/* Título da região, sem ser um <h2>: o aviso vem antes do conteúdo no HTML (primeiro ponto do Tab) e um título
          aqui ficaria antes do <h1> de todas as páginas. A região continua nomeada por aria-labelledby. */}
      <p id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
        Sua privacidade
      </p>
      {/* Dois parágrafos curtos de propósito: um bloco de texto grande, que só aparece depois da
          hidratação, virava o "maior elemento" (LCP) da página no celular. */}
      <div id={textId}>
        <p className={styles.text}>{bannerSummary(tools)}</p>
        <p className={styles.text}>
          Você pode mudar a escolha quando quiser em “Preferências de privacidade”, no rodapé.
          {PRIVACY_POLICY_URL ? (
            <>
              {" "}
              <a href={PRIVACY_POLICY_URL}>Política de privacidade</a>.
            </>
          ) : null}
        </p>
      </div>

      {customizing ? (
        <fieldset className={styles.options}>
          <legend className={styles.srOnly}>O que você permite</legend>
          {tools.analytics ? (
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={draft.analytics}
                onChange={(event) => setDraft({ ...draft, analytics: event.target.checked })}
              />
              <span>
                <b>Medição do site</b>
                <small>Google Analytics: páginas visitadas e botões clicados, sem nome, e-mail ou telefone.</small>
              </span>
            </label>
          ) : null}
          {tools.marketing ? (
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={draft.marketing}
                onChange={(event) => setDraft({ ...draft, marketing: event.target.checked })}
              />
              <span>
                <b>Campanhas e anúncios</b>
                <small>Meta Pixel: indica se visitas e contatos vieram dos nossos anúncios.</small>
              </span>
            </label>
          ) : null}
        </fieldset>
      ) : null}

      <div className={styles.actions}>
        {customizing ? (
          <>
            <button type="button" className={styles.primary} onClick={() => finish(draft)}>
              Salvar escolhas
            </button>
            {getConsent() !== null ? (
              <button type="button" className={styles.secondary} onClick={cancel}>
                Cancelar
              </button>
            ) : (
              <button type="button" className={styles.secondary} onClick={() => finish(DENIED)}>
                Recusar tudo
              </button>
            )}
          </>
        ) : (
          <>
            {/* Recusar e Aceitar com o mesmo estilo: o destaque não induz a escolha. */}
            <button type="button" className={styles.primary} onClick={() => finish(DENIED)}>
              Recusar
            </button>
            <button type="button" className={styles.primary} onClick={() => finish(GRANTED)}>
              Aceitar
            </button>
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                setDraft(getConsent() ?? DENIED);
                setCustomizing(true);
              }}
            >
              Escolher o que permitir
            </button>
          </>
        )}
      </div>
    </section>
  );
}
