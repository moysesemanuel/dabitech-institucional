import type { Metadata } from "next";
import { LandingHeader } from "@/components/presenca-digital/landing-header";
import {
  AboutUs,
  Benefits,
  Examples,
  Faq,
  FinalCta,
  Hero,
  HowItWorks,
  Included,
  Investment,
  LandingFooter,
  Problem,
} from "@/components/presenca-digital/sections";
import { StickyCta } from "@/components/presenca-digital/sticky-cta";
import styles from "@/components/presenca-digital/landing.module.css";
import { LANDING_PATH, PRICE } from "@/lib/presenca-digital";
import { SITE_URL } from "@/lib/site";

const TITLE = "Criação de sites para pequenos negócios | DaBi Tech";
const DESCRIPTION = `Site profissional de página única para pequenos negócios, pronto para celular, com WhatsApp e SEO básico. ${PRICE.total} em duas parcelas; prazo-alvo de ${PRICE.eta}.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: LANDING_PATH },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: LANDING_PATH,
    siteName: "DaBi Tech",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

// Dados estruturados: só o que está visível na página (preço, parcelas, o que não está incluso).
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "DaBi Presença Digital",
  serviceType: "Criação de sites",
  description: DESCRIPTION,
  url: `${SITE_URL}${LANDING_PATH}`,
  areaServed: { "@type": "Country", name: "Brasil" },
  provider: { "@type": "Organization", name: "DaBi Tech", url: SITE_URL },
  offers: {
    "@type": "Offer",
    url: `${SITE_URL}${LANDING_PATH}#investimento`,
    priceCurrency: "BRL",
    price: PRICE.amount.toFixed(2),
    description: `Pagamento em duas parcelas de ${PRICE.half}: na contratação e antes da publicação. Registro de domínio e hospedagem, quando necessária, não estão inclusos.`,
  },
};

export default function PresencaDigitalPage() {
  return (
    <div className={styles.page}>
      <LandingHeader />
      <main id="conteudo">
        <Hero />
        <Problem />
        <Benefits />
        <Examples />
        <Included />
        <HowItWorks />
        <AboutUs />
        <Investment />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
      <StickyCta />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
