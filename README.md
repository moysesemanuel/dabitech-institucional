# DaBi Tech — site institucional

Site da DaBi Tech (www.dabitech.com.br), em Next.js (App Router), publicado na Vercel.

## Rotas

- `/`: site institucional (produtos, sistemas sob medida, projetos).
- `/sobre`: a empresa.
- `/presenca-digital`: landing do DaBi Presença Digital (sites para pequenos negócios).
- `/presenca-digital/exemplos/[slug]`: sites de exemplo, com negócios fictícios (fora do índice de busca).
- Qualquer outro caminho: página 404 em português (`src/app/not-found.tsx`), com resposta HTTP 404.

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
| `yarn typecheck` | tipos do Next (`next typegen`) + TypeScript |
| `yarn test` | testes da camada de medição e do consentimento (`node --test`) |

## Instalação e verificação

Requisitos: Node.js 22 ou mais recente (o CI usa Node 22) e Yarn 1 (`corepack enable` instala a versão
de `packageManager`). Os comandos são os mesmos no Windows (PowerShell ou Git Bash) e no macOS.

```bash
yarn install --frozen-lockfile
yarn lint
yarn typecheck   # gera os tipos do Next (next typegen) e roda o tsc; não precisa de build antes
yarn build
yarn test        # depois do build: os testes de HTML leem .next e são pulados sem ele
```

- O CI (`.github/workflows/ci.yml`) roda essa mesma sequência em toda PR e em cada push na `main`.
- `node_modules` e `.next` não são portáveis entre sistemas: ao trocar de computador, apague-os e rode
  `yarn install --frozen-lockfile` de novo.
- O `.gitattributes` fixa LF nos arquivos de texto. No Windows, `git config core.autocrlf` pode ficar
  como está; o Git respeita o `.gitattributes`.

## Documentação

- `docs/medicao.md`: GTM, GA4, Meta Pixel, consentimento, eventos e como testar.
- `docs/seo.md`: metadados, sitemap, dados estruturados e Google Search Console.
- `docs/privacidade.md`: inventário do tratamento de dados, fontes e pendências da política de privacidade.
- `docs/decisoes-pendentes.md`: o que depende de decisão da DaBi Tech.
- `docs/progresso.md`: checkpoint do trabalho em andamento neste repositório.
- No DaBi Hub: `docs/institutional-audit.md`, `docs/measurement-plan.md` e `docs/analytics-architecture.md`
  (auditoria, plano de medição e arquitetura de Analytics deste site).
