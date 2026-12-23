"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { CONTACT_CTA } from "@/lib/content";
import styles from "./whatsapp-sticky.module.css";

/**
 * Botão compacto de WhatsApp fixo no canto inferior, só no celular (CSS, mesmo ponto em que o "Falar com a gente" do
 * cabeçalho vai para o menu). Aparece quando nem o CTA principal da página (`[data-primary-cta]`, ou a primeira seção
 * quando a página não tem um) nem a chamada final (`#contato`) estão na tela: nunca repete um CTA visível. Fica
 * escondido enquanto o aviso de privacidade está aberto, para não cobri-lo, e o espaçador no fim da página impede que
 * ele cubra o fim do rodapé.
 *
 * Medição: um `whatsapp_click` por clique, com `cta_id=barra_fixa` e `cta_position=barra_fixa` (data-region).
 */
export function WhatsappSticky({ pathname }: { pathname: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const primary = [...document.querySelectorAll<HTMLElement>("[data-primary-cta]")].filter(
      (el) => el.getClientRects().length > 0,
    );
    const fallback = document.querySelector("#conteudo > section");
    const targets = [...(primary.length > 0 ? primary : fallback ? [fallback] : []), document.getElementById("contato")].filter(
      (el): el is Element => el !== null,
    );
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;

    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setShow(visible.size === 0);
    });
    for (const target of targets) observer.observe(target);
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <>
      <div className={styles.bar} hidden={!show} data-region="barra_fixa">
        <a
          className={`btn btnPrimary ${styles.button}`}
          href={CONTACT_CTA}
          target="_blank"
          rel="noopener noreferrer"
          data-cta="barra_fixa"
        >
          <Icon name="phone" size={18} /> Falar pelo WhatsApp
          <span className="srOnly"> (abre em nova aba)</span>
        </a>
      </div>
      <div className={styles.spacer} aria-hidden="true" />
    </>
  );
}
