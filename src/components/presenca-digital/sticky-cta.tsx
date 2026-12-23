"use client";

import { useEffect, useState } from "react";
import { WhatsappLink } from "./whatsapp-link";
import styles from "./landing.module.css";

// Barra fixa do WhatsApp (só no celular, pelo CSS). Aparece quando nem os botões do topo nem a
// chamada final estão na tela, para não repetir um CTA visível nem cobrir o conteúdo ao lado dele.
export function StickyCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const targets = [
      document.querySelector("[data-primary-cta]"),
      document.getElementById("contato"),
    ].filter((el): el is Element => el !== null);
    if (targets.length === 0) return;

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
  }, []);

  return (
    <div className={styles.sticky} hidden={!show} data-region="barra_fixa">
      <WhatsappLink cta="barra_fixa" className={`${styles.btn} ${styles.btnPrimary}`}>
        Quero meu site
      </WhatsappLink>
    </div>
  );
}
