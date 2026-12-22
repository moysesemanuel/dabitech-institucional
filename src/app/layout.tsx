import type { Metadata } from "next";
import { SiteAnalytics } from "@/components/site-analytics";
import { Archivo, IBM_Plex_Sans, Fredoka, Poppins } from "next/font/google";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { FinalCta } from "@/components/sections/final-cta";
import { SiteChrome } from "@/components/site-chrome";
import { AnalyticsRoot } from "@/components/analytics/analytics-root";
import { consentBootstrapScript, hasAnyTool } from "@/lib/analytics/consent";
import { TOOLS } from "@/lib/analytics/tools";
import { META_DOMAIN_VERIFICATION, SITE_URL } from "@/lib/site";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  weight: ["700", "800", "900"],
  subsets: ["latin"],
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  weight: ["500", "600"],
  subsets: ["latin"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  weight: ["500"],
  subsets: ["latin"],
});

const TITLE = "DaBi Tech | Softwares e Sistemas sob Medida";
const DESCRIPTION =
  "Conheça o Emanor, o DaBi Price e o desenvolvimento de sistemas sob medida da DaBi Tech para organizar agendamentos, preços e processos do seu negócio.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "DaBi Tech",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  verification: { other: { "facebook-domain-verification": META_DOMAIN_VERIFICATION } },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%232B5CE6'/%3E%3Ctext x='32' y='45' font-family='Arial,sans-serif' font-size='38' font-weight='700' fill='%23FFFFFF' text-anchor='middle'%3Ed%3C/text%3E%3C/svg%3E",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      // globals.css usa rolagem suave (links #âncora). Com este atributo, o Next a desliga durante
      // a troca de página: a página nova abre no topo, sem animar a rolagem desde onde se estava.
      data-scroll-behavior="smooth"
      // O script do aviso de privacidade pode marcar o <html> antes da hidratação.
      suppressHydrationWarning
      className={`${archivo.variable} ${plexSans.variable} ${fredoka.variable} ${poppins.variable}`}
    >
      {hasAnyTool(TOOLS) ? (
        <head>
          {/* Decide antes da primeira pintura se o aviso de privacidade aparece (ver consent.ts). */}
          <script dangerouslySetInnerHTML={{ __html: consentBootstrapScript(TOOLS) }} />
        </head>
      ) : null}
      <body>
        <a className="skipLink" href="#conteudo">
          Pular para o conteúdo
        </a>
        {/* GTM (GA4 e Meta Pixel) com consentimento, page views e eventos: ver docs/medicao.md.
            Fica no início para o aviso de privacidade ser o primeiro ponto do Tab. */}
        <AnalyticsRoot />
        <SiteChrome header={<Header />} footer={<Footer />} finalCta={<FinalCta />}>
          {children}
        </SiteChrome>
        {/* Contagem de visitas e páginas (Vercel Web Analytics, sem cookies), lida pelo Dabi Hub. */}
        <SiteAnalytics />
      </body>
    </html>
  );
}
