# Checkpoint do site institucional

Estado curto do trabalho em andamento. A visão geral do plano de Analytics fica no DaBi Hub
(`docs/progress.md`, `docs/analytics-architecture.md`). Antes de confiar neste arquivo, confira o remoto (fetch, PRs,
deployments).

## Última atualização
- 21/12/2026, Claude Code, Windows 10. Tarefa "Inteligência de negócios, Analytics e Conversões", PR B.
- Branch `feat/medicao-comercial` (de `origin/main=3340755`). Produção continua em `3340755`
  (`dpl_99nx4cTdm8JZvCp9yHmKRubdLaze`); o projeto da Vercel não tem variáveis (GTM, GA4 e Meta desligados).
- COMPLETED (código): catálogo de eventos v2 (`src/lib/analytics/catalog.ts`), rolagem, seções vistas, cliques por
  destino (e-mail, rede social, produto, serviço, navegação, saída), intenção do CTA no WhatsApp, UTMs normalizadas,
  página 404 em português com `page_not_found`.
- COMPLETED (testes): `yarn test` 68/68 (43 anteriores + 25 novos), `yarn lint`, `yarn build` e `yarn typecheck`
  (este só passa depois do build, porque `LayoutProps` é gerado pelo Next). Cenários de navegador: 38/38 numa
  **simulação local** (build com `NEXT_PUBLIC_GTM_ID` fictício, `gtm.js` interceptado e respondido localmente,
  WhatsApp e domínios externos bloqueados). Não é validação de produção.
- Não feito (sem autorização): merge, deploy, variáveis, contêiner do GTM, propriedade do GA4, Search Console,
  Clarity, alterações visuais além da página 404.

## Próximo passo exato
1. Proprietário revisa a PR da branch `feat/medicao-comercial` (sem merge por agente).
2. Proprietário decide a política de privacidade e cria GTM/GA4 conforme `docs/medicao.md` (testar com o modo
   Visualizar do GTM num deploy de Preview antes de cadastrar `NEXT_PUBLIC_GTM_ID` em Production).

## Revisão integral da medição (21/12/2026)
- COMPLETED: revisão de consentimento, dataLayer, GTM, eventos v2, SPA/histórico, 404, cookies, armazenamento, visitas
  internas, UTMs e privacidade. Defeitos corrigidos: `page_location` com caminho cru (diferente do `page_path`) e
  cortado em 100 caracteres; tags do GA4 sem `page_location`/`page_referrer` (usariam a URL crua); `link_url` do
  `cta_click` sem normalização; parâmetros sem regra por tipo (texto livre, URLs, listas fechadas); `page_not_found`
  e eventos de componentes filhos antes do `consent default`/`gtm.js`; `beginPageView` apagando marcas de filhos; `page_not_found` perdido ao autorizar depois ou ao voltar à mesma 404;
  UTMs gravadas antes do consentimento e lidas sem limpeza; cookies `_ga`/`_fbp` mantidos após retirada; eventos
  enviados com escolha salva sem GTM configurado; URL do Vercel Web Analytics sem limpeza. Detalhes em
  `docs/medicao.md` ("Limpeza dos parâmetros") e na PR #20 ("Revisão integral").
- COMPLETED (testes): `yarn test` 105/105 (68 anteriores, 37 novos), `yarn lint`, `yarn build`, `yarn typecheck`.
- Aberto: o Meta Pixel lê a URL do navegador sozinho (ver `docs/medicao.md`, "Configuração na Meta"); decisão da
  DaBi Tech.

## Inst-2: experiência e conversão (21/12/2026)
- Branch `feat/experiencia-conversao` (de `feat/medicao-comercial`), PR para `feat/medicao-comercial`. Sem merge, sem deploy.
- COMPLETED: WhatsApp no hero do celular e botão fixo compacto; hierarquia de títulos (um H1, sem saltos, mockups sem
  H4/H5, aviso sem H2); 404 com mais caminhos de volta; exemplo → home; mensagens do WhatsApp por serviço
  (`src/lib/whatsapp.ts`), nunca enviadas à medição; `data-cta` em todo link de WhatsApp; `data-region` para as barras
  fixas; alvos de toque de 44 px no celular; "abre em nova aba" nos links que faltavam.
- COMPLETED (testes): `yarn test` 136/136 (31 novos em `tests/experiencia.test.ts`, os de HTML exigem `yarn build`
  antes), `yarn lint`, `yarn build`, `yarn typecheck`. Navegador: 92/92 numa **simulação local** (GTM fictício
  interceptado, WhatsApp e externos bloqueados; 360/390/768/1024/1440 px).
- Conflito esperado com `feat/politica-privacidade` só na 1ª linha de `src/lib/content.ts` (imports).

## Política de privacidade (Inst-3)
- 21/12/2026, Claude Code, Windows 10. Branch `feat/politica-privacidade` sobre `feat/medicao-comercial`.
- COMPLETED: página `/privacidade`, links no aviso e nos rodapés, sitemap, testes, `docs/privacidade.md`.
- WAITING_APPROVAL: PR aberta (base `feat/medicao-comercial`), sem merge e sem publicação; pendências do proprietário e
  revisão jurídica listadas em `docs/privacidade.md`.
