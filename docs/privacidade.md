# Política de privacidade (/privacidade)

Página: `src/app/privacidade/page.tsx` (texto) e `src/lib/privacy-policy.ts` (metadados, seções, ferramentas, tabela
de cookies, marcadores pendentes). Testes: `tests/privacy-policy.test.ts`.

> **Aviso.** Os testes automáticos conferem que a página existe, tem as seções previstas, usa os nomes reais do
> código e está ligada ao aviso, aos rodapés e ao sitemap. **Eles não estabelecem conformidade com a LGPD.** O texto
> foi escrito a partir do comportamento do código e da documentação oficial dos fornecedores, sem revisão jurídica.
> Antes de publicar, o proprietário precisa preencher os pontos `[confirmar: …]` e um profissional do direito deve
> revisar o texto, em especial as bases legais e as transferências internacionais.

## Estado

- Branch `feat/politica-privacidade`, empilhada sobre `feat/medicao-comercial` (PR #20). PR aberta, sem merge e sem
  publicação: aguarda aprovação do proprietário.
- A página mostra os pontos pendentes como marcadores amarelos visíveis (`[confirmar: …]`). Nenhum dado da empresa
  foi inventado; os únicos contatos usados são os já publicados no rodapé (e-mail `contato@dabitech.com.br`,
  WhatsApp, Curitiba - PR).
- O status de Google Analytics 4 e Meta Pixel na página depende de `NEXT_PUBLIC_GTM_ID`: sem um ID válido, aparecem
  como "Não ativo no momento"; com ID, como "Só com o seu consentimento". Mesmo critério do aviso de privacidade.

## Inventário do tratamento (auditoria do código em 21/12/2026)

| Item | Onde no código | O que acontece | Situação em produção |
| --- | --- | --- | --- |
| Hospedagem e registros (Vercel) | projeto na Vercel | Cada acesso passa pela Vercel (IP, user agent, caminho, horário). Os logs de execução cobrem funções e middleware. | Ativo |
| Vercel Web Analytics | `src/components/site-analytics.tsx` (`@vercel/analytics` 2.x) | Sem cookies; visitante reconhecido por hash da requisição descartado em 24 h; dados: horário, URL, rota, referrer, query filtrada, geolocalização aproximada, SO, navegador, tipo de aparelho. Visitas internas (`dabi_interno`) e navegadores automatizados não são enviados (`beforeSend`). | Ativo, fora do aviso de consentimento |
| Sentry | `src/instrumentation-client.ts`, `src/sentry.server.config.ts`, `src/sentry.edge.config.ts` | `@sentry/nextjs` 10.78. `sendDefaultPii` e `dataCollection` não definidos: no SDK instalado isso resolve para `userInfo: false` (IP não enviado; navegador manda `infer_ip: "never"`), cookies, cabeçalhos e query com lista de negação de termos sensíveis, sem corpos de requisição. Sem `replayIntegration` (sem gravação de sessão). Sem `tunnel` (o `next.config.ts` não usa `withSentryConfig`). `tracesSampleRate: 0.1`. DSN em `ingest.us.sentry.io` (EUA). Desligado em desenvolvimento. | Ativo |
| Escolha de consentimento | `src/lib/analytics/consent.ts` | `localStorage["dabi-consent"]` = `{version, analytics, marketing, updatedAt}`. Sem expiração. Só gravado quando o visitante escolhe no aviso (aviso só existe com GTM). | Inativo enquanto não houver GTM |
| Marca de visita interna | `src/lib/analytics/internal-visit.ts` | Cookie `dabi_interno=1` (400 dias, `Domain=dabitech.com.br`, `SameSite=Lax`, `Secure` em HTTPS) e `localStorage["dabi_interno"]`. Só gravado com `?interno=1`. | Ativo (só a equipe) |
| Fontes | `src/app/layout.tsx`, `src/app/presenca-digital/fonts*.ts` | `next/font/google`: baixadas no build e servidas pelo próprio domínio. O visitante não acessa o Google Fonts. | Ativo |
| Imagens de compartilhamento | `src/lib/og-font.ts` | O servidor busca a fonte no Google Fonts para gerar a imagem Open Graph. Não envolve dados do visitante; não citado na página. | Ativo |
| WhatsApp | `WHATSAPP_URL` em `src/lib/site.ts` e CTAs | Link `wa.me`: ao clicar, o visitante sai para o WhatsApp (Meta), que trata número e mensagem. | Ativo (iniciativa do visitante) |
| E-mail | rodapé (`mailto:contato@dabitech.com.br`) | Mensagem passa pelo provedor de e-mail da DaBi Tech. | Ativo (iniciativa do visitante) |
| Redes sociais e produtos | `SOCIALS` em `src/lib/site.ts`; Emanor e DaBi Price | Links simples (sem widgets ou SDKs incorporados). | Ativo |
| GTM, GA4, Meta Pixel | `src/components/analytics/*`, `src/lib/analytics/*` | Código pronto; só carrega com `NEXT_PUBLIC_GTM_ID` válido **e** consentimento. Respeita GPC e DNT (aviso não aparece, nada carrega). | **Não ativo** (sem variável na Vercel). Classificados como "ferramentas futuras, só com consentimento" |
| Clarity, Speed Insights, Google Ads | — | Não há código. Adiados (ver `docs/decisoes-pendentes.md`). | Não usados; a página diz apenas que não usamos gravação de sessão, mapas de calor ou remarketing do Google |
| Formulários | — | O site não tem formulários nem login (`<form>`/`<input>` só no aviso de consentimento). | — |

Cookies de terceiros previstos (só com GTM e consentimento): `_ga` e `_ga_<ID>` (2 anos, padrão do Google) e
`_fbp` (Meta; duração não encontrada em fonte oficial da Meta, por isso marcada para confirmação).

## Fontes consultadas (acesso em 21/12/2026)

- LGPD, Lei nº 13.709/2018, texto compilado: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
  (arts. 7º I, II, V e IX; 8º §§ 2º e 5º; 14; 18; 33 a 36; 41).
- ANPD, "Guia orientativo: cookies e proteção de dados pessoais" (out. 2022):
  https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/guia-orientativo-cookies-e-protecao-de-dados-pessoais.pdf
  — o PDF foi baixado, mas o texto não pôde ser extraído automaticamente neste ambiente; as práticas aplicadas
  (recusar com o mesmo destaque de aceitar, cookies não necessários só com consentimento, tabela com nome,
  finalidade, duração e fornecedor, revogação fácil) devem ser conferidas no guia durante a revisão jurídica.
- Vercel Web Analytics, privacidade: https://vercel.com/docs/analytics/privacy-policy
- Vercel, retenção de runtime logs: https://vercel.com/docs/logs/runtime (Hobby 1 h, Pro 1 dia, Enterprise 3 dias,
  até 30 dias com Observability Plus).
- Sentry, dados coletados pelo SDK Next.js:
  https://docs.sentry.io/platforms/javascript/guides/nextjs/data-management/data-collected/ (comportamento padrão
  conferido também no código do SDK instalado, `@sentry/core` `resolveDataCollectionOptions` e
  `defaultPiiToCollectionOptions`).
- Sentry, retenção: https://docs.sentry.io/security-legal-pii/security/data-retention-periods/ (erros: 30 dias no
  Developer, 90 no Team/Business) e https://sentry.io/security/.
- Google Analytics, cookies do GA4: https://support.google.com/analytics/answer/11397207?hl=pt-BR
- Meta, `_fbp`: https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc/ (não
  informa a duração).

## Pontos para confirmação do proprietário e revisão jurídica

Dados da empresa (aparecem como marcadores na página):

- [ ] razão social
- [ ] CNPJ
- [ ] endereço completo do controlador
- [ ] nome do encarregado (DPO) — verificar se a DaBi Tech se enquadra como agente de pequeno porte (Resolução
  CD/ANPD nº 2/2022), que pode dispensar a indicação do encarregado, mas não o canal de comunicação com o titular
- [ ] e-mail do encarregado (pode ser o `contato@dabitech.com.br` ou um endereço próprio, como `privacidade@…`)
- [ ] data de início de vigência

Fornecedores e prazos:

- [ ] plano contratado na Vercel (define a retenção dos logs)
- [ ] plano contratado no Sentry (30 ou 90 dias) e se a opção "Prevent Storing of IP Addresses" e o Data Scrubber
  estão ligados no projeto
- [ ] prazo de retenção dos relatórios do Vercel Web Analytics (não encontrado na documentação pública)
- [ ] prazo de guarda das conversas e e-mails de contato
- [ ] provedor de e-mail
- [ ] duração do cookie _fbp (conferir no Gerenciador de Eventos da Meta ou no navegador quando o pixel for ligado)
- [ ] mecanismo de transferência internacional de cada fornecedor (DPA/cláusulas contratuais da Vercel, do Sentry,
  do Google e da Meta; cláusulas-padrão da ANPD, Resolução CD/ANPD nº 19/2024)

Revisão jurídica:

- [ ] Bases legais: legítimo interesse para hospedagem, Web Analytics e Sentry (art. 7º, IX, exige avaliação de
  legítimo interesse documentada); consentimento para GA4 e Meta (art. 7º, I); procedimentos preliminares para
  contatos (art. 7º, V); obrigação legal para guardar a prova do consentimento (art. 7º, II, e art. 8º, § 2º).
- [ ] Vercel Web Analytics fora do aviso de consentimento (ver `docs/decisoes-pendentes.md`).
- [ ] "Só publicidade" faz o navegador baixar o `gtm.js` do Google (ver `docs/decisoes-pendentes.md`).
- [ ] Validade da escolha de consentimento (hoje não expira).
- [ ] Compromisso de comunicar incidentes (art. 48) e prazo de resposta às solicitações dos titulares.
- [ ] Texto do aviso de privacidade coerente com a política.

## Manutenção

- Ao ligar o GTM: confirmar quais tags o contêiner tem (só GA4 e Meta? há outras?) e atualizar `tools()` e
  `storageItems()` antes de cadastrar `NEXT_PUBLIC_GTM_ID`.
- Ao incluir uma ferramenta (Clarity, Speed Insights, Ads): atualizar a política, o aviso e, se mudar as categorias,
  `CONSENT_VERSION` em `src/lib/analytics/consent.ts` (faz o aviso perguntar de novo).
- Ao mudar o texto de forma relevante: atualizar a data de vigência e o `lastModified` de `/privacidade` em
  `src/app/sitemap.ts`.
