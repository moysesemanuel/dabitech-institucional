# Política de privacidade (/privacidade)

Página: `src/app/privacidade/page.tsx` (texto) e `src/lib/privacy-policy.ts` (metadados, seções, ferramentas, tabela
de cookies, marcadores pendentes). Testes: `tests/privacy-policy.test.ts`.

> **Aviso.** Os testes automáticos conferem que a página existe, tem as seções previstas, usa os nomes reais do
> código e está ligada ao aviso, aos rodapés e ao sitemap. **Eles não estabelecem conformidade com a LGPD.** O texto
> foi escrito a partir do comportamento do código e da documentação oficial dos fornecedores, sem revisão jurídica.
> Antes de publicar, o proprietário precisa preencher os pontos `[confirmar: …]` e um profissional do direito deve
> revisar o texto, em especial as bases legais e as transferências internacionais.

## Estado (24/12/2026)

- Branch `feat/politica-privacidade` (PR #22). Sem merge e **sem publicação**.
- Dados do controlador confirmados pelo proprietário: nome empresarial `57.936.721 MOYSES EMANUEL COSTA SILVA`, nome
  fantasia DaBi Tech, CNPJ `57.936.721/0001-25`, MEI, Curitiba/PR; canal de privacidade `contato@dabitech.com.br`;
  e-mail na Zoho Mail; hospedagem na Vercel Hobby; Sentry no plano gratuito. **O endereço do MEI é residencial e não
  entra no código, na documentação pública, no sitemap, nos metadados nem nos dados estruturados**: a política usa
  só "Curitiba/PR, Brasil".
- O estado de cada ferramenta opcional vem de `NEXT_PUBLIC_GA4_ACTIVE` e `NEXT_PUBLIC_META_PIXEL_ACTIVE` (com
  `NEXT_PUBLIC_GTM_ID` válido), o mesmo critério do aviso: GA4 e Meta Pixel aparecem separados, como "Não ativo no
  momento" ou "Só com o seu consentimento". Cookies e transferências de uma ferramenta inativa não mostram
  pendências.
- Prazos de guarda de contatos e relação comercial: decisão interna aprovada (`CONTACT_RETENTION`), aplicada também
  ao CRM do DaBi Hub (`docs/crm-retention.md` lá).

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

### Fontes consultadas em 22/12/2026

- Vercel Web Analytics, privacidade e limites: https://vercel.com/docs/analytics/privacy-policy (atualizada em
  29/10/2026) e https://vercel.com/docs/analytics/limits-and-pricing ("Reporting Window" de 1 mês no Hobby; "Vercel may
  store your data for longer periods").
- Vercel, runtime logs: https://vercel.com/docs/logs/runtime (Hobby: 1 hora). Aviso de privacidade:
  https://vercel.com/legal/privacy-notice (vigente desde 01/06/2026; SCCs e EU-U.S. DPF). DPA:
  https://vercel.com/legal/dpa ("for Customers who are on Enterprise and Pro plans"; instalações principais nos EUA).
- Sentry: https://sentry.io/pricing/ (Developer: "30-day lookback"), https://sentry.io/legal/dpa/ (DPF e, na falta
  dele, SCCs; dados nos EUA e onde houver subcontratados), https://docs.sentry.io/platforms/javascript/configuration/options/.
- Google Analytics: retenção https://support.google.com/analytics/answer/7667196 (2 ou 14 meses; relatórios agregados
  não são afetados); cookies https://support.google.com/analytics/answer/11397207 (`_ga` e `_ga_<container-id>`: 2
  anos); IP no GA4: https://support.google.com/analytics/answer/2763052; termos de tratamento:
  https://business.safety.google/processorterms/ (seção 10.1).
- Google Tag Manager: https://support.google.com/tagmanager/answer/9323295 (registros HTTP apagados em até 14 dias).
- Meta Pixel: https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/fbp-and-fbc/ (não informa a
  duração do `_fbp`), https://developers.facebook.com/docs/meta-pixel/advanced/advanced-matching (correspondência
  automática configurada no Gerenciador de Eventos; padrão não informado).
- Zoho: https://www.zoho.com/privacy.html (EUA, EEE e outros países; contratos de proteção de dados) e
  https://www.zoho.com/gdpr.html.
- WhatsApp, aviso para o Brasil: https://www.whatsapp.com/legal/brazil-privacy-notice (vigente desde 18/12/2026;
  controlador WhatsApp LLC; cláusulas-padrão da ANPD).
- Resolução CD/ANPD nº 2/2022 (texto consolidado):
  https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/regulamentacoes-da-anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022
- Decreto nº 7.962/2013: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm (art. 2º).

## Pontos para confirmação do proprietário e revisão jurídica

### Resolvidos em 22/12/2026

- [x] Razão social, CNPJ, cidade, canal de privacidade, provedor de e-mail (Zoho Mail), plano da Vercel (Hobby) e do
  Sentry (gratuito). Sentry sem IP: conferido no código do SDK instalado (sem `sendDefaultPii`/`dataCollection`,
  `userInfo` resolve para `false`); um teste impede ligar essas opções sem revisar a política.
- [x] Retenção dos relatórios do Vercel Web Analytics: janela de relatório de 1 mês no Hobby, que a Vercel define como
  o período garantido de guarda e consulta; a Vercel diz que pode guardar por mais tempo e não divulga o prazo. A
  política diz exatamente isso.
- [x] Prazo de guarda de conversas e e-mails: política de retenção aprovada (seção "Contatos e relação comercial").
- [x] Duração dos cookies do GA4 (`_ga` e `_ga_<ID>`: 2 anos, Google, answer 11397207).

### Bloqueadores de publicação (proprietário)

A data só aparece quando preenchida. Não publicar sem confirmar a data e todos os itens das ferramentas ativas.

- [ ] data de início de vigência (dia da publicação efetiva) — preencher `CONFIG.effectiveDate` no dia de publicar.
- [x] região do data center da conta Zoho Mail: **Estados Unidos** (conta em `mail.zoho.com`), confirmado pelo
  proprietário em 23/12/2026; `CONFIG.zohoDataCenter`.
- [x] períodos de retenção de eventos e de usuários configurados no GA4: eventos **2 meses**, usuários **2 meses**, "redefinir em nova atividade" **desativado**
  (confirmado pelo proprietário em 24/12/2026); `CONFIG.ga4EventRetention`, `ga4UserRetention` e
  `ga4ResetOnNewActivity`. Só aparece na página se o GA4 estiver ativo.
- [ ] duração do cookie _fbp e duração do cookie _fbc — só se o Meta Pixel for ativado; a documentação da Meta
  consultada não informa a duração do `_fbp` (o `_fbc` de 90 dias é recomendação para o cookie gravado pelo servidor
  do anunciante). Conferir no navegador depois de ligar o Pixel e preencher `CONFIG.fbpDuration`/`fbcDuration`.

### Pendências jurídicas reais (profissional do direito, antes de publicar)

- [ ] **Encarregado e pequeno porte.** A Resolução CD/ANPD nº 2/2022 inclui o MEI entre os agentes de tratamento de
  pequeno porte (art. 2º, II) e dispensa a indicação de encarregado (art. 11), exigindo um canal de comunicação com o
  titular e com a ANPD (art. 11, § 1º), **desde que** não haja tratamento de alto risco (art. 3º, I, e art. 4º) nem receita acima
  do limite (art. 3º, II e III). Validar o enquadramento; a política não afirma a dispensa e usa o e-mail de contato
  como canal.
- [ ] **Endereço físico (Decreto nº 7.962/2013, art. 2º, II).** O decreto pede "endereço físico e eletrônico" em
  sites de comércio eletrônico. O site não vende on-line (o contato é pelo WhatsApp), mas tem natureza comercial.
  Avaliar se o decreto se aplica e, se sim, como cumprir sem expor o endereço residencial (ex.: endereço comercial válido). Até lá, a política mostra só a cidade.
- [ ] **Transferências internacionais.** Vercel e Sentry citam cláusulas contratuais padrão da União Europeia e o
  Data Privacy Framework; Zoho cita "contratos adequados"; o WhatsApp cita as cláusulas-padrão da ANPD. Avaliar a
  adequação aos arts. 33 a 36 da LGPD e à Resolução CD/ANPD nº 19/2024. **O acordo de tratamento de dados (DPA) da
  Vercel vale só para Pro e Enterprise**: confirmar o papel da Vercel por operação. Relacionado: os termos da Vercel restringem o Hobby a uso não comercial (decisão de hospedagem D-001/D-043
  do hub).
- [ ] **Bases legais:** legítimo interesse para hospedagem, Web Analytics e Sentry (exige avaliação documentada);
  consentimento para GA4 e Meta; art. 7º, V apenas para o próprio titular contratante ou a seu pedido na fase pré-contratual.
  Avaliar contatos de representantes, preferências e backups separadamente conforme o quadro abaixo.
- [ ] Vercel Web Analytics fora do aviso de consentimento; "só publicidade" baixa o `gtm.js` do Google (ver
  `docs/decisoes-pendentes.md`); validade da escolha de consentimento (hoje não expira).
- [ ] Prazos de guarda de contatos: são decisões internas aprovadas, não mínimos legais; confirmar que não conflitam
  com obrigações legais (fiscais, consumeristas).
- [ ] Compromisso de comunicar incidentes (art. 48), prazo de resposta aos titulares e coerência do aviso com a
  política. **A política não declara conformidade jurídica.**

## Manutenção

- Ao ligar uma ferramenta: confirmar quais tags o contêiner tem publicadas, preencher o que a ferramenta exige em
  `CONFIG` e só então cadastrar `NEXT_PUBLIC_GA4_ACTIVE` ou `NEXT_PUBLIC_META_PIXEL_ACTIVE` (o aviso volta para quem
  escolheu antes).
- Ao incluir uma ferramenta (Clarity, Speed Insights, Ads): atualizar a política, o aviso e, se mudar as categorias,
  `CONSENT_VERSION` em `src/lib/analytics/consent.ts` (faz o aviso perguntar de novo).
- Ao mudar o texto de forma relevante: atualizar a data de vigência e o `lastModified` de `/privacidade` em
  `src/app/sitemap.ts`.


## Análise preliminar de privacidade (24/12/2026)

O texto público é uma proposta. A retirada das notas editoriais não aprova o enquadramento.
Registrar a decisão do controlador, a data e as evidências antes da publicação.

| Operação e interesse | Necessidade e risco | Medida a verificar antes de aprovar |
| --- | --- | --- |
| Hospedagem e Sentry para disponibilidade e diagnóstico | URLs e mensagens de erro podem expor dados. | Rever amostras sem dados reais, filtrar parâmetros e limitar acesso e retenção. |
| Vercel Web Analytics para audiência | Já existe GA4 opcional. A contagem após recusa pode contrariar expectativas. | Justificar a necessidade de uma segunda medição frente a alternativas menos invasivas. Se não demonstrada, desativar ou condicionar à autorização e atualizar o texto. |
| Consultas profissionais | O representante pode não ser parte do contrato. | Responder apenas ao pedido, sem prospecção automática. Separar dúvidas de pedidos de direitos. |
| Preferência local para respeitar a escolha | O visitante pode apagar o registro. | Avaliar prazo e prova de consentimento (art. 8º, § 2º). O armazenamento local não comprova sozinho o histórico. |
| Recuperação do atendimento | Restaurar uma cópia pode reintroduzir dados excluídos. | Restringir acesso, conferir descarte e reaplicar exclusões antes do uso. Incluir cópias offline e exceções na revisão. |

- [ ] Registrar por finalidade as alternativas, o impacto, as expectativas dos titulares e a decisão. Não usar o art. 7º, IX para dados sensíveis.
- [ ] Confirmar execução da limpeza do CRM, inclusive exceções, WhatsApp, e-mail e exportações. A rotina automática estava desativada no último relatório.
- [ ] Mapear Neon, GitHub Actions e Google Drive além dos fornecedores do site. Para cada fluxo internacional confirmar país, importador, papel, finalidade, duração, instrumento do art. 33 e garantias. Completar o aviso conforme o mecanismo aplicável. Não presumir que cláusulas europeias cobrem transferências aos EUA.
- [ ] Conferir termos de uso comercial da hospedagem e o acordo aplicável. Não presumir que mudar de plano resolva a transferência internacional.
- [ ] Avaliar se há oferta de consumo mesmo sem checkout. Não presumir que caixa postal substitua endereço físico.
- [ ] Manter o canal monitorado. Documentar resposta a incidentes e critérios de risco ou dano relevante, inclusive prazos da Resolução CD/ANPD 15/2024.

Referências de apoio

- [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)
- [Guia da ANPD sobre legítimo interesse](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/copy_of_guia_legitimo_interesse.pdf)
- [Decreto 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm)
- [Termos da Vercel](https://vercel.com/legal/terms) e [DPA](https://vercel.com/legal/dpa)
- [Lixeira do Google Drive](https://support.google.com/drive/answer/14933051?hl=pt-BR)
