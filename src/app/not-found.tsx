import type { Metadata } from "next";
import { Button } from "@/components/button";
import { NotFoundTracker } from "@/components/analytics/not-found-tracker";

// Página para caminhos que não existem (resposta HTTP 404). Usa o cabeçalho, o rodapé e a chamada final do site
// (layout raiz), para quem chegou por um link antigo ou digitado errado encontrar o caminho de volta.
// O Next já marca esta página com noindex.
export const metadata: Metadata = {
  title: "Página não encontrada | DaBi Tech",
};

export default function NotFound() {
  return (
    <section className="wrap" style={{ paddingBlock: "clamp(64px, 12vw, 128px)" }}>
      <NotFoundTracker />
      <span className="eyebrow">Erro 404</span>
      <h1>Esta página não existe.</h1>
      <p className="sectionLede">
        O endereço pode ter mudado ou estar digitado errado. Veja as soluções da DaBi Tech ou fale com a gente.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
        <Button href="/#solucoes">Ver as soluções</Button>
        <Button href="/" variant="ghost">
          Ir para a página inicial
        </Button>
      </div>
    </section>
  );
}
