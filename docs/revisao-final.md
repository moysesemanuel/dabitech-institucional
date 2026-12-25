# Revisão consolidada do institucional (PRs #20, #21, #22 e #23)

> **Atualização de 22/12/2026:** os dados empresariais foram confirmados e aplicados na política; a lista vigente de
> bloqueadores de publicação e pendências jurídicas está em `docs/privacidade.md`.

22/12/2026, Claude Code, Windows 10 (Node 24 local; o CI usa Node 22). Objetivo: estabilizar e preparar a ativação do
que já foi desenvolvido, sem funcionalidades novas. **Nada foi mesclado, publicado ou ativado**: nenhum merge na
`main`, nenhuma variável na Vercel, nenhuma publicação do contêiner do GTM, nenhuma credencial usada.

## 1. PRs e commits desta revisão

| PR | Branch | Base | Commit final | O que mudou nesta revisão |
| --- | --- | --- | --- | --- |
| #21 | `chore/ci-compatibilidade` | `main` | `696103e` | CI roda os testes **depois** do build (24 testes de HTML eram pulados) |
| #20 | `feat/medicao-comercial` | `main` | `337b2ba` | escolha de privacidade (`da45a32`) sincronizada entre abas; teste de contrato código × `docs/medicao.md`; tabela de eventos corrigida |
| #23 | `feat/experiencia-conversao` | #20 | `3a4fe0d` | merges de #20 (sem conflito) |
| #22 | `feat/politica-privacidade` | #23 | ver PR |  alvo de toque do link "Privacidade" nos exemplos (`134f75c`); merge de #23; este documento |

## 2. CI local por branch (mesma sequência do `ci.yml` da #21)

`yarn install --frozen-lockfile`, `yarn lint`, typecheck isolado (`next typegen && tsc --noEmit`, com `.next`
apagado antes), `yarn build`, `yarn test`. Resultado nos commits finais:

| Branch | install | lint | typecheck isolado | build | testes |
| --- | --- | --- | --- | --- | --- |
| #20 `feat/medicao-comercial` | ok | ok | ok | ok | 113/113 |
| #23 `feat/experiencia-conversao` | ok | ok | ok | ok | 144/144 |
| #22 `feat/politica-privacidade` | ok | ok | ok | ok | 161/161 |
| #21 `chore/ci-compatibilidade` | ok | ok | ok | ok | 43/43 |
| integração local `tmp/integracao-inst` | ok | ok | ok | ok | 161/161 (0 pulados) |

Antes desta revisão (commits anteriores): #20 105/105, #23 115/115, #22 129/129, todos ok. Os números maiores agora
incluem os testes novos e os testes de HTML, que só rodam com `.next` gerado.

Observação: no #20, #23 e #22 o `package.json` ainda tem `"typecheck": "tsc --noEmit"` (sem `next typegen`); a
mudança vem com a #21. O typecheck isolado foi executado com os mesmos comandos da #21 e passou nas três.

## 3. Integração simulada

Branch **local** `tmp/integracao-inst` (nunca enviada), a partir de `origin/main` (`3340755`), merges na ordem
#21 → #20 → #23 → #22: **sem conflitos**. Depois de cada correção, as branches corrigidas foram mescladas de novo nela.
CI local completo verde (tabela acima) e testes de navegador na seção 6.

## 4. Matriz de eventos (código real da #22, que contém todas)

Destino de todos: `dataLayer` → GTM → GA4 (tags `GA4 - page_view` e `GA4 - interações`) quando `send_analytics=true`
**e** `analytics_storage` concedido; Meta só onde indicado, com `send_marketing=true` **e** `ad_storage`. Vercel Web
Analytics (sem cookies, fora do aviso) recebe só a visualização de página, com a mesma limpeza de URL, nunca eventos.
Visitas internas (`?interno=1`, `navigator.webdriver`) não vão a nenhum destino.

Todo evento leva também `page_path`, `page_location`, `page_referrer`, `page_type`, `event_version=2` e, se a sessão
chegou com UTM, `campaign_*`.

| Evento | Gatilho no site | Parâmetros próprios | Consentimento | Meta | Métrica do Hub (PR #38) | Limitações |
| --- | --- | --- | --- | --- | --- | --- |
| `page_view` | cada rota (carregamento e navegação do Next), 1 por página e categoria | `page_title` | medição ou publicidade | `PageView` | `ga4.page_views` (por `page`), sessões por `landing_page`, `ga4.event_count` | só quem consentiu; mudar só o `#` não conta |
| `whatsapp_click` | clique em link `wa.me`/`api.whatsapp.com`/`web.whatsapp.com`/`whatsapp.com` | `cta_id`, `cta_text`, `cta_position`, `cta_type`, `destination_type`, `service_id`, `example_segment`, `link_domain` | medição (GA4) / publicidade (Meta) | `Contact` | `ga4.whatsapp_clicks`, `ga4.contact_clicks` (por `cta_type` e `service`), `ga4.key_events` se marcado | intenção, não conversa nem lead; mensagem e número nunca saem |
| `email_click` | link `mailto:` | `destination_type`, `cta_position` | medição | — | `ga4.email_clicks`, `ga4.contact_clicks`, `ga4.key_events` se marcado | sem `cta_type`/`service_id`: no detalhamento por tipo e serviço do Hub vira "(not set)" e é descartado (o total conta) |
| `phone_click` | link `tel:` | `destination_type`, `cta_position` | medição | — | `ga4.contact_clicks` | o site não tem `tel:` hoje |
| `section_view` | metade da seção visível, 1 por seção e visualização | `section_id` | medição | — | `ga4.section_views` (por `section`) | não nas páginas de exemplo; depende de `IntersectionObserver` |
| `contact_view` | seção `contato` visível (no lugar do `section_view`) | `section_id` | medição | — | `ga4.section_views` (por `section`) | idem |
| `page_not_found` | página 404, logo após o `page_view` dela | — (caminho normalizado em `page_path`) | medição | — | `ga4.not_found_views` | caminho com dado pessoal vira `(removido)` |
| `scroll_depth` | 25/50/75/90/100% depois de rolar, 1 por marco | `scroll_percentage` | medição | — | `ga4.event_count` (por `event`) | página sem rolagem não gera marcos |
| `cta_click` | elemento `data-track="cta_click"` | `cta_id`, `cta_text`, `cta_position`, `link_url`, `example_segment`, `ui_location` | medição | — | `ga4.event_count` | — |
| `example_select` | escolha de segmento no hero ou nas abas (clique/teclado) | `example_segment`, `ui_location` | medição | — | `ga4.event_count` | troca automática não conta |
| `example_open` | "Abrir o exemplo completo" | `example_segment`, `ui_location`, `cta_id`, `cta_text`, `cta_position`, `link_url` | medição / publicidade | `ViewContent` | `ga4.event_count` | — |
| `faq_open` | abrir pergunta do FAQ | `faq_question` | medição | — | `ga4.event_count` | — |
| `navigation_click` | link interno em cabeçalho, menu ou rodapé | `destination_type`, `link_url`, `cta_text`, `cta_position` | medição | — | `ga4.event_count` | âncoras fora de menus não geram evento |
| `service_click` | link interno de card de serviço | `destination_type`, `service_id`, `link_url`, `cta_text`, `cta_position` | medição | — | `ga4.event_count` | — |
| `product_click` | link para Emanor ou DaBi Price | `destination_type`, `product_id`, `cta_text`, `cta_position` | medição | — | `ga4.event_count` | — |
| `social_click` | LinkedIn, Instagram, Facebook | `destination_type`, `social_network`, `cta_text`, `cta_position` | medição | — | `ga4.event_count` | — |
| `outbound_click` | outro domínio | `destination_type`, `link_domain`, `cta_text`, `cta_position` | medição | — | `ga4.event_count` | só o host sai, nunca a URL |

**Dimensões personalizadas do GA4 (escopo de evento).** Obrigatórias para o Hub: `cta_type`, `service_id`,
`section_id` (sem elas a GA4 Data API responde 400 nesses relatórios e só essas séries falham). Recomendadas pelo
`docs/medicao.md` (16 no total): `cta_id`, `cta_text`, `cta_position`, `cta_type`, `destination_type`,
`example_segment`, `ui_location`, `faq_question`, `link_url`, `service_id`, `product_id`, `section_id`,
`social_network`, `scroll_percentage`, `page_type`, `event_version`. Eventos-chave: `whatsapp_click` e `email_click`.

## 5. Especificação do GTM (`docs/medicao.md`) × código

O contêiner importado pelo proprietário (`GTM-5WHSB4PT`, 35 alterações, **não publicado**) não está no repositório;
a comparação foi feita entre o código e a especificação de `docs/medicao.md`, que é a fonte do contêiner.

| Item | Resultado | Ação |
| --- | --- | --- |
| Regex de `CE - site → GA4`, `CE - site → Meta` (17 eventos) e `CE - interações → GA4` (16, sem `page_view`) | **igual** ao código (`EVENTS`) | teste `tests/medicao-doc.test.ts` passa a travar |
| `dlv - <parâmetro>` (26) e `send_analytics`/`send_marketing` | **igual** a `ALLOWED_PARAMS` | idem |
| Parâmetros das tags `GA4 - page_view` e `GA4 - interações` | cobrem tudo o que o site envia (`page_title` só no `page_view`) | idem |
| Dimensões personalizadas | incluem as 3 que o Hub consulta | idem |
| Tabela de eventos: parâmetros | **divergia**: faltavam `destination_type`, `cta_position`, `cta_type`, `service_id`, `cta_text` em vários eventos | corrigida na #20 (`da45a32`) |
| Tabela de eventos: hosts do WhatsApp | **divergia**: só citava `wa.me`/`api.whatsapp.com` | corrigida |
| Comportamento entre abas | não documentado (e não implementado) | implementado e documentado na #20 |

Conferência que só o proprietário pode fazer, no GTM (modo Visualizar, antes de publicar): os nomes das variáveis,
o regex dos três acionadores e os parâmetros das tags devem bater com `docs/medicao.md`; se a importação não trouxe
as tags da Meta, a opção "Campanhas e anúncios" do aviso carrega o `gtm.js` sem nenhuma tag (sem dano, mas o aviso e
a política citam a Meta).

## 6. Testes de navegador (SIMULAÇÃO LOCAL)

Playwright isolado na pasta de auditoria (`PLAYWRIGHT_BROWSERS_PATH=./browsers`), build da branch de integração
servido por `next start` local. `gtm.js` interceptado e respondido localmente (ou derrubado, no cenário de falha);
Google, WhatsApp e qualquer domínio externo bloqueados: **nada chegou ao Google nem a terceiros**. Não é validação de
produção nem de um contêiner real.

| Roteiro | Build | Resultado |
| --- | --- | --- |
| `inst-e2e-v4` (novo) | `NEXT_PUBLIC_GTM_ID=GTM-TEST000` | **54/54** |
| `inst-e2e-v4` modo sem GTM | sem `NEXT_PUBLIC_GTM_ID` (estado atual de produção) | **4/4** |
| `inst-e2e-v3` (regressão da Inst-2) | `GTM-TEST000` | **92/92** (na 1ª rodada 91/92, ver 7) |

Cobertura do v4: `page_view` sem duplicação (inicial, navegação completa, SPA pelo `Link`, voltar/avançar, âncora,
recarregar, referrer da SPA); rolagem 25–100 uma vez; `section_view`/`contact_view` uma vez; cliques de e-mail (sem
endereço), redes, produto, navegação e saída; recusar (nada enviado, cookies `_ga`/`_fbp` antigos apagados); retirar
só a medição (recarrega sem repetir página, `send_analytics=false`, `_ga` apagado); outra aba retira tudo / aceita;
`?interno=1`/`?interno=0` e `navigator.webdriver`; query com e-mail, telefone, token, `gclid` e UTM com número longo;
404 com dado no caminho e pelo histórico; GTM ausente; falha ao baixar o `gtm.js` (sem erro de JavaScript); teclado
no aviso e nas preferências (Tab, Espaço, Enter, Esc com retorno do foco); aviso e preferências em 390/768/1440 px;
`/privacidade` e 404 sem rolagem horizontal. Tema claro/escuro: o site tem um tema só; o esquema do sistema não muda
o visual (conferido).

## 7. Defeitos encontrados e corrigidos

| # | Defeito | Onde nasce | Correção | Regressão |
| --- | --- | --- | --- | --- |
| 1 | Recusar/retirar numa aba não valia nas outras abas abertas: elas seguiam enviando eventos com a escolha antiga até recarregar (falha de revogação) | #20 `client.ts` | `syncConsentFromStorage` + evento `storage` no `AnalyticsRoot` (`da45a32`) | 3 testes em `measurement.test.ts` + 2 cenários no v4 |
| 2 | Tabela de eventos de `docs/medicao.md` incompleta em relação ao código | #20 docs | tabela corrigida (`da45a32`) | `tests/medicao-doc.test.ts` (5 testes) |
| 3 | Link "Privacidade" no rodapé dos exemplos com 69×20 px no celular (alvo de toque) | #22 | `.footLink` com 44 px (`134f75c`) | cenário do v3 |
| 4 | CI rodava os testes antes do build: os 24 testes de HTML seriam pulados sem aviso | #21 `ci.yml` | build antes dos testes (`696103e`) | CI local da integração: 161 testes, 0 pulados |

## 8. Dados que o proprietário precisa fornecer (política de privacidade, #22)

Marcadores `[confirmar: …]` em `src/lib/privacy-policy.ts` (aparecem amarelos na página; nada foi inventado):

1. razão social
2. CNPJ
3. endereço completo do controlador
4. nome do encarregado (DPO), ou a confirmação de enquadramento como agente de pequeno porte
5. e-mail do encarregado
6. data de início de vigência
7. plano contratado na Vercel (define a retenção dos logs)
8. plano contratado no Sentry (e se "Prevent Storing of IP Addresses" e o Data Scrubber estão ligados)
9. prazo de retenção dos relatórios do Vercel Web Analytics
10. prazo de guarda das conversas e e-mails de contato
11. provedor de e-mail
12. duração do cookie `_fbp` (quando o pixel for ligado)
13. mecanismo de transferência internacional de cada fornecedor (Vercel, Sentry, Google, Meta)

Decisões e revisão jurídica (lista completa em `docs/privacidade.md`): bases legais; Vercel Web Analytics fora do
aviso; "só publicidade" baixar o `gtm.js`; validade da escolha (hoje não expira); prazo de resposta aos titulares e
comunicação de incidentes; quais tags o contêiner realmente terá (só GA4, ou GA4 e Meta).

## 9. Ordem de merge e ativação (para o proprietário)

1. #21 → `main`. 2. #20 → `main`. 3. Trocar a base de #23 para `main` (o GitHub troca sozinho se a branch da #20 for apagada no merge) e mesclar #23; o
mesmo para #22.
4. #22 (depois de preencher a seção 8 e da revisão jurídica). Cada merge publica na Vercel **sem** medição, porque
`NEXT_PUBLIC_GTM_ID` continua vazio. 5. GA4: dimensões da seção 4, eventos-chave, medição otimizada conforme
`docs/medicao.md`. 6. GTM: conferir o contêiner (seção 5), testar no modo Visualizar com um Preview, publicar.
7. Só então cadastrar `NEXT_PUBLIC_GTM_ID` em Production e publicar de novo. Rollback: apagar a variável e publicar
de novo desliga aviso, GTM e eventos (conferido no modo sem GTM); reverter um merge pelo GitHub não exige mexer em
dados.

## 10. Riscos residuais

**Bloqueadores (para ativar a medição):** política com 13 dados pendentes e sem revisão jurídica; contêiner não
publicado e não conferido contra a especificação; dimensões personalizadas e eventos-chave ainda não criados no GA4.

**Importantes:** o `fbevents.js` da Meta lê a URL crua do navegador (a limpeza do `page_location` não chega lá); a
escolha de consentimento não expira; a validação do GTM foi só simulada; Node 24 local × Node 22 no CI (o CI da #21
passou no GitHub); `email_click` sem `cta_type`/`service_id` some dos detalhamentos do Hub por tipo e serviço.

**Melhorias futuras:** `cta_type` também no `email_click`; tema claro (o site tem um tema só); números do GA4 e da
Vercel nunca devem ser somados nem conciliados.
