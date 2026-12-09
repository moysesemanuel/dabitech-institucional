# SEO do site

O que cada página declara, as decisões tomadas e como acompanhar a indexação no Google Search
Console. Nota do Lighthouse não garante indexação, posição nem clientes: ela só indica que a base
técnica está em ordem.

## Páginas

| Página | Indexada | Título | H1 |
| --- | --- | --- | --- |
| `/` | sim | DaBi Tech \| Softwares e Sistemas sob Medida | Softwares e sistemas sob medida para organizar seu negócio. |
| `/presenca-digital` | sim | Criação de sites para pequenos negócios \| DaBi Tech | Seu negócio merece um site à altura do seu trabalho. |
| `/sobre` | sim | Sobre a DaBi Tech \| Softwares e Sistemas sob Medida | Tecnologia útil para a rotina dos negócios. |
| `/presenca-digital/exemplos/*` | **não** (`noindex, follow`) | Exemplo de site: *nome* (negócio fictício) \| DaBi Tech | título do negócio fictício |

Todas têm descrição própria, `canonical`, Open Graph e Twitter Card com imagem 1200 × 630
(`opengraph-image.tsx` da home e da landing; os exemplos usam a da landing), `lang="pt-BR"`.

- **Título da landing:** "Criação de sites para pequenos negócios" descreve o serviço como as
  pessoas o procuram; "DaBi Tech" segue a marca usada no resto do site. O nome do produto,
  "DaBi Presença Digital", continua na página (rótulo acima do H1, preço, dados estruturados).
- **H1 da landing:** mantido. O rótulo logo acima agora diz "DaBi Presença Digital · Criação de
  sites", e o primeiro parágrafo já explica o serviço.
- **Exemplos fora do índice:** os quatro sites de exemplo são de negócios **fictícios**, com preços
  e endereços inventados em Curitiba. Indexados, poderiam aparecer para quem busca um salão ou uma
  confeitaria de verdade. Cada página diz isso na barra do topo e no rodapé, e o título agora traz
  "(negócio fictício)". `follow` mantém os links para a landing. Eles também não estão no sitemap.
- **Redirecionamentos:** `dabitech.com.br` → `https://www.dabitech.com.br` (308, feito pela
  Vercel). O canonical de todas as páginas usa o `www`.

## Dados estruturados

- Home: `Organization` (nome, site, e-mail, telefone, perfis oficiais).
- Landing: `Service` "DaBi Presença Digital" com `Offer` de R$ 797,00 em BRL, a descrição das duas
  parcelas e o que não está incluso. O preço vem de `PRICE` em `src/lib/presenca-digital.ts`, a
  mesma fonte do texto da página e da imagem de compartilhamento: mudou ali, muda em todos.
- Não há avaliações, depoimentos, endereço físico de atendimento nem prêmios nos dados
  estruturados, porque o site não os tem.
- `FAQPage` não foi adicionado: desde 2023 o Google só mostra esse resultado para sites de governo
  e saúde.

## Sitemap e robots

- `robots.txt`: permite tudo e aponta para `https://www.dabitech.com.br/sitemap.xml`.
- `sitemap.xml`: home, `/presenca-digital` e `/sobre`. O `lastmod` de cada uma está escrito à mão
  em `src/app/sitemap.ts`. **Quando o conteúdo de uma página mudar de forma relevante, atualize a
  data dela.** Não volte a usar `new Date()`: isso marcava todas as páginas como alteradas a cada
  publicação, e o Google passa a ignorar o campo.

## Google Search Console

1. **Verificar a propriedade.** search.google.com/search-console → Adicionar propriedade →
   **Domínio** → `dabitech.com.br`. O Google mostra um registro TXT; cadastre-o no DNS do domínio
   (se o DNS estiver na Vercel: Vercel → Domains → `dabitech.com.br` → DNS Records → Add → tipo
   TXT, nome `@`). Volte ao Search Console e clique em Verificar. A propriedade de domínio cobre
   `www`, sem `www`, `http` e `https`.
2. **Enviar o sitemap.** Indexação → Sitemaps → `https://www.dabitech.com.br/sitemap.xml` → Enviar.
   O status deve ficar "Concluído" com 3 URLs descobertos.
3. **Inspecionar as páginas principais.** Cole cada URL na barra "Inspecionar" no topo:
   `https://www.dabitech.com.br/`, `/presenca-digital` e `/sobre`. Se aparecer "O URL não está no
   Google", use **Solicitar indexação** (uma vez; repetir não acelera). Em "Ver página rastreada" dá
   para conferir o HTML que o Google recebeu. Os exemplos devem aparecer como "Excluída pela tag
   noindex", o que é esperado.
4. **Acompanhar.** Desempenho → Resultados da pesquisa: marque **Cliques, Impressões, CTR e Posição
   média**; filtre por Página (`/presenca-digital`) e veja a aba **Consultas** para saber com quais
   buscas o site aparece. Os dados começam a aparecer alguns dias depois da verificação.
5. **Indexação → Páginas** mostra o que está e o que não está indexado, e por quê. **Experiência →
   Core Web Vitals** usa dados de visitantes reais (só aparece com volume suficiente de visitas).
6. Opcional: em Configurações → Associações, ligue o Search Console à propriedade do GA4.

## Atendimento e cidade

O site diz que a DaBi Tech é de Curitiba (rodapé e seção "Quem faz o seu site") e que o
atendimento da Presença Digital é feito pelo WhatsApp. Os dados estruturados declaram
`areaServed: Brasil`, como já estava. O texto visível **não** diz "atendemos todo o Brasil": confirme
antes de escrever isso (ver `docs/decisoes-pendentes.md`). Não foram criadas páginas por cidade.
