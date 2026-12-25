import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Páginas indexáveis e a data da última mudança relevante de conteúdo de cada uma.
// Atualize `lastModified` à mão quando o conteúdo da página mudar de verdade: não use a data
// do build, que mudaria a cada publicação e faria o Google desconfiar do campo.
// As páginas de exemplo (/presenca-digital/exemplos/*) ficam de fora: são demonstrações com
// negócios fictícios e levam noindex.
const PAGES: { path: string; lastModified: string; priority: number }[] = [
  { path: "", lastModified: "2026-12-09", priority: 1 },
  { path: "/presenca-digital", lastModified: "2026-12-09", priority: 0.8 },
  { path: "/sobre", lastModified: "2026-12-09", priority: 0.7 },
  { path: "/privacidade", lastModified: "2026-12-24", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({
    url: `${SITE_URL}${page.path}`,
    lastModified: page.lastModified,
    changeFrequency: "monthly",
    priority: page.priority,
  }));
}
