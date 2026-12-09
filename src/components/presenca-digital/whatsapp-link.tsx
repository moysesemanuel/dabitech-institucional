import type { ReactNode } from "react";
import { WA_LINK } from "@/lib/presenca-digital";
import styles from "./landing.module.css";

type Props = {
  /** Identifica o botão na medição (cta_id), ex.: "hero", "investimento". */
  cta: string;
  className: string;
  children: ReactNode;
  /** Link com mensagem própria; por padrão, a mensagem geral da landing. */
  href?: string;
  /** Segmento do exemplo, quando o botão está ligado a um. */
  segment?: string;
};

// CTA comercial da landing: abre o WhatsApp com a mensagem pré-preenchida (editável antes de enviar).
// O clique é medido como whatsapp_click pelo AnalyticsRoot; ver docs/medicao.md.
export function WhatsappLink({ cta, className, children, href = WA_LINK, segment }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      data-cta={cta}
      data-segment={segment}
    >
      {children}
      <span className={styles.srOnly}> (abre em nova aba)</span>
    </a>
  );
}
