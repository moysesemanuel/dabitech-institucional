# DaBi Tech — site institucional

Site da DaBi Tech (www.dabitech.com.br), em Next.js (App Router), publicado na Vercel.

## Rotas

- `/`: site institucional (produtos, sistemas sob medida, projetos).
- `/sobre`: a empresa.
- `/presenca-digital`: landing do DaBi Presença Digital (sites para pequenos negócios).
- `/presenca-digital/exemplos/[slug]`: sites de exemplo, com negócios fictícios (fora do índice de busca).

## Desenvolvimento

```bash
yarn install
cp .env.example .env.local   # opcional: sem variáveis o site funciona, só sem medição
yarn dev                     # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `yarn dev` | servidor de desenvolvimento |
| `yarn build` / `yarn start` | build de produção e servidor local |
| `yarn lint` | ESLint |
| `yarn typecheck` | TypeScript |
| `yarn test` | testes da camada de medição e do consentimento (`node --test`) |

## Documentação

- `docs/medicao.md`: GTM, GA4, Meta Pixel, consentimento, eventos e como testar.
- `docs/seo.md`: metadados, sitemap, dados estruturados e Google Search Console.
- `docs/decisoes-pendentes.md`: o que depende de decisão da DaBi Tech.
