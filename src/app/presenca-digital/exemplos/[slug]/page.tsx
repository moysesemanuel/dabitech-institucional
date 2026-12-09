import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExampleSiteView } from "@/components/presenca-digital/example-site";
import { EXAMPLES, LANDING_PATH, type ExampleSlug } from "@/lib/presenca-digital";
import { EXAMPLE_SITES } from "@/lib/presenca-exemplos";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return EXAMPLES.map((example) => ({ slug: example.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const site = EXAMPLE_SITES[slug as ExampleSlug];
  if (!site) return {};
  const example = EXAMPLES.find((item) => item.slug === slug);
  const path = `${LANDING_PATH}/exemplos/${slug}`;
  const title = `Exemplo de site: ${example?.name ?? site.brand} (negócio fictício) | DaBi Tech`;
  const description = `${site.description} Nome, preços e endereço são fictícios.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    // Fora do índice: os negócios, preços e endereços são fictícios e poderiam ser confundidos com
    // empresas reais na busca. "follow" mantém os links de volta para a landing.
    robots: { index: false, follow: true },
    // Sem isto, o compartilhamento herdava o título e a URL da home.
    openGraph: { type: "website", locale: "pt_BR", url: path, siteName: "DaBi Tech", title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ExamplePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const site = EXAMPLE_SITES[slug as ExampleSlug];
  if (!site) notFound();

  return (
    <ExampleSiteView site={site} />
  );
}
