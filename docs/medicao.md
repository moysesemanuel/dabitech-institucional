# Medição: GTM, GA4 e Meta Pixel

Como o site mede visitas e ações comerciais, o que falta configurar e como testar.

> **Estado da validação.** O código do site foi testado com um contêiner **simulado**
> (`tests/helpers/gtm-simulator.ts`), que reproduz o modelo de dados do GTM e as regras de disparo
> descritas aqui. Nenhum contêiner real do GTM, propriedade do GA4 ou pixel da Meta foi usado. Antes
> de ligar em produção, faça o roteiro de "Como testar → Com o GTM" num contêiner de teste.

## Arquitetura (decisão)

```
Visitante ──► aviso de privacidade ──► escolha salva (localStorage "dabi-consent")
                                            │
               sem escolha ou recusa ───────┤──► nada carregado, nada enviado
                                            │
               medição e/ou publicidade ────┘──► Consent Mode (default) → GTM (gtm.js)
                                                     │
site: camada de eventos (src/lib/analytics) ──► dataLayer ──► GTM ──► GA4 (tag do Google + eventos)
                                                                  └─► Meta Pixel (tags HTML personalizadas)
```

- **O GTM é o único ponto de carregamento.** O código do site não carrega o `gtag.js` do GA4 nem
  o `fbevents.js` da Meta. Os dois ficam dentro do GTM, e os IDs deles moram lá (como variáveis
  constantes). Assim não há como o mesmo hit sair por dois caminhos.
- **O GTM só carrega depois do consentimento** (equivale ao "modo básico" do Consent Mode): antes
  da escolha não há requisição ao Google nem à Meta. O preço disso: o GA4 não recebe pings sem
  cookies de quem recusa, então não há modelagem dessas visitas. Foi escolhido por ser o caminho
  mais conservador para a LGPD; ver "Decisões pendentes".
- **Cada mensagem diz para quem vale.** Todo evento do site leva `send_analytics` e
  `send_marketing` (`true`/`false`), conforme o que o visitante autorizou. As tags do GA4 só
  disparam com `send_analytics = true` **e** com `analytics_storage` concedido; as da Meta, com
  `send_marketing = true` **e** `ad_storage` concedido. São duas travas independentes: se uma for
  configurada errado no GTM, a outra ainda segura.
- **Cada mensagem traz todas as chaves.** O GTM guarda um único modelo do dataLayer e cada push só
  sobrescreve as chaves que traz: sem cuidado, um `example_segment=beleza` de um evento anterior
  seguiria nos eventos seguintes. Por isso toda mensagem traz todos os parâmetros permitidos, com
  `undefined` nos que não se aplicam (isso apaga o valor anterior), e nenhum objeto aninhado.
- **Page views são enviados pelo site, não pelo GTM**, no máximo **um por página e por
  categoria**. A cada rota (inclusive nas navegações do lado do cliente do Next.js) o site envia
  `page_view` ao dataLayer. Se o visitante autoriza a segunda categoria sem trocar de página, sai um
  novo `page_view` **só para ela** (ex.: `send_analytics=false`, `send_marketing=true`): a Meta
  recebe a página atual e o GA4 não conta duas vezes. No GTM, o GA4 e o Meta Pixel usam esse
  evento. Por isso:
  - a tag do Google no GTM precisa de `send_page_view = false`;
  - a medição otimizada do GA4 precisa estar com **"Mudanças de página com base em eventos do
    histórico do navegador" desligada**;
  - não crie gatilhos de "Alteração no histórico" nem use "Todas as páginas" para page view.
- **O Vercel Web Analytics continua** (componente `<Analytics />` no layout). Ele não usa cookies,
  conta visitas de forma agregada e não depende do aviso. É outra ferramenta, não duplica o GA4,
  mas os números dos dois não vão bater (o GA4 só conta quem aceitou). A URL que ele envia passa pela
  mesma limpeza do `page_location` (`beforeSend` em `src/components/site-analytics.tsx`).
- O Sentry (erros) não foi alterado.

Arquivos:

| Arquivo | Papel |
| --- | --- |
| `src/lib/analytics/catalog.ts` | catálogo v2: `event_version`, tipos de página, caminho normalizado, serviços, produtos, seções, marcos de rolagem, classificação de cliques, intenção do CTA |
| `src/lib/analytics/utm.ts` | contrato de UTMs v1, o mesmo do DaBi Hub (ver "Contrato de UTMs") |
| `tests/utm-contract.test.ts`, `tests/fixtures/utm-contract.v1.json` | casos do contrato, cópia byte a byte do hub, e idempotência |
| `src/lib/analytics/events.ts` | nomes dos eventos, parâmetros permitidos e a regra de limpeza de cada um (URLs, rótulos, identificadores, listas fechadas, campanha) |
| `src/lib/analytics/consent.ts` | formato da escolha, estado do Consent Mode, validação do ID do GTM, script do `<head>`, cookies a apagar depois de uma recusa |
| `src/lib/analytics/client.ts` | `track()`, contexto da página (`page_path`, `page_location`, `page_referrer`), leitura/gravação da escolha, comandos `consent` para o GTM, `page_not_found`, modo de depuração |
| `src/components/analytics/analytics-root.tsx` | carrega o GTM, envia `page_view` por rota, ouve cliques (WhatsApp, `data-track` e os demais links pelo catálogo) e aberturas do FAQ |
| `src/components/analytics/engagement.ts` | rolagem (25/50/75/90/100) e seções vistas, uma vez por visualização |
| `src/components/analytics/not-found-tracker.tsx` e `src/app/not-found.tsx` | página 404 em português e `page_not_found` |
| `src/components/analytics/consent-banner.tsx` | aviso de privacidade |
| `src/components/analytics/privacy-preferences-button.tsx` | "Preferências de privacidade" nos rodapés |
| `tests/analytics.test.ts` | testes da camada de eventos, do consentimento e do script do `<head>` |
| `tests/catalog.test.ts` | catálogo v2 (funções puras) |
| `tests/measurement.test.ts` | cenários de consentimento (combinações, transições, retirada, escolha feita em outra aba), parâmetros herdados, URLs limpas, ordem, 404, campanha e cookies, contra o contêiner simulado |
| `tests/medicao-doc.test.ts` | contrato entre o código e este documento: eventos do regex dos acionadores, uma `dlv` por parâmetro, parâmetros das tags do GA4, linhas da tabela de eventos e dimensões personalizadas que o DaBi Hub consulta |
| `tests/internal-measurement.test.ts` | visita interna (`dabi_interno`) fora de toda a medição, contra o contêiner simulado |
| `tests/helpers/gtm-simulator.ts` | simulador do contêiner descrito neste documento (modelo de dados + acionadores + consentimento) |
| `tests/helpers/fake-browser.ts` | navegador falso (window, document, armazenamento, cookies) usado pelos cenários |

## Variáveis de ambiente

Ver `.env.example`. Na Vercel: **Project → Settings → Environment Variables**. Como são
`NEXT_PUBLIC_*`, o valor entra no build: depois de cadastrar ou mudar, publique de novo.

| Variável | Obrigatória | Valor |
| --- | --- | --- |
| `NEXT_PUBLIC_GTM_ID` | sim, para ligar a medição | ID do contêiner, `GTM-XXXXXXX` |
| `NEXT_PUBLIC_GA4_ACTIVE` | sim, para a categoria "Medição do site" | `true` só depois de publicar as tags do GA4 no contêiner |
| `NEXT_PUBLIC_META_PIXEL_ACTIVE` | sim, para a categoria "Campanhas e anúncios" | `true` só depois de cadastrar o ID real do Pixel e publicar as tags da Meta |
| `NEXT_PUBLIC_GTM_AUTH` / `NEXT_PUBLIC_GTM_PREVIEW` | não | ambiente do GTM (ex.: homologação nos deploys de Preview) |
| `NEXT_PUBLIC_ANALYTICS_DEBUG` | não | `true` para ver os eventos no console |

Sem `NEXT_PUBLIC_GTM_ID` (ou com um valor fora do formato `GTM-…`): o site funciona normalmente,
sem aviso de privacidade, sem GTM e sem eventos enviados, mesmo para quem tem uma escolha salva de
uma versão anterior. É o estado atual.

**O ID do GTM sozinho não ativa nenhuma ferramenta.** Cada ferramenta é declarada à parte
(`src/lib/analytics/tools.ts`), porque o contêiner pode ter só o GA4 publicado, só a Meta, ou nada:

| `GA4_ACTIVE` | `META_PIXEL_ACTIVE` | Aviso mostra | "Aceitar" grava | GTM carrega com |
| --- | --- | --- | --- | --- |
| — | — | nada (sem aviso, sem botão no rodapé) | — | nunca |
| `true` | — | só "Medição do site" e só o Google Analytics no texto | medição | consentimento de medição |
| — | `true` | só "Campanhas e anúncios" e só o Meta Pixel no texto | publicidade | consentimento de publicidade |
| `true` | `true` | as duas categorias | as duas | qualquer uma das duas |

- Categoria sem ferramenta nunca vale como autorizada: nem no `dataLayer` (`send_*` = `false`), nem no Consent Mode
  (`denied`). Ex.: com só o GA4 ativo, quem aceitou só publicidade não carrega o GTM.
- A escolha salva guarda as categorias apresentadas (`offered`). Ativar uma ferramenta depois faz o aviso voltar para
  quem escolheu antes: um "Aceitar" dado quando só o GA4 existia nunca autoriza o Meta Pixel.
- A política de privacidade mostra, por ferramenta, se ela está em uso ou não (mesma configuração).

Sugestão: cadastre `NEXT_PUBLIC_GTM_ID` só no ambiente **Production** da Vercel. Nos deploys de
**Preview**, deixe vazio ou use um ambiente do GTM (`GTM_AUTH`/`GTM_PREVIEW`) para não misturar
testes com dados reais.

## Consentimento

- Aviso discreto no canto inferior, sem bloquear a página. "Recusar" e "Aceitar" têm o mesmo
  estilo; "Escolher o que permitir" separa **Medição do site** (GA4) de **Campanhas e anúncios**
  (Meta Pixel).
- O aviso é o primeiro item do Tab depois de "Pular para o conteúdo". Depois da escolha, o foco
  segue para o conteúdo da página.
- "Preferências de privacidade" fica no rodapé do site, da landing e das páginas de exemplo, e
  reabre o aviso com a escolha atual.
- A escolha fica no `localStorage` (`dabi-consent`: versão, categorias e data). Para pedir de novo a
  todos (ex.: texto ou categorias mudaram), aumente `CONSENT_VERSION` em `src/lib/analytics/consent.ts`.
- Se o navegador envia **Global Privacy Control** ou **Do Not Track**, o aviso não abre sozinho e
  nada é carregado; a pessoa ainda pode autorizar pelo rodapé.
- Ao **retirar** uma permissão, a página recarrega: tags já carregadas não podem ser descarregadas, e
  o GTM volta só com o que continua permitido. A categoria que continua autorizada já tinha recebido
  o `page_view` daquela página, então a página recarregada **não** é contada de novo (a marca passa
  pelo recarregamento no `sessionStorage`, chave `dabi-pageview-carry`). Consequência: a tag
  do Google ou a base da Meta só carregam de novo no próximo evento dessa página ou na próxima
  página.
- **Outras abas:** a escolha feita (ou retirada) numa aba vale nas outras abas abertas do site na hora, pelo evento
  `storage` do navegador (`syncConsentFromStorage` em `client.ts`): o aviso fecha, o Consent Mode é atualizado e,
  se alguma permissão foi retirada, a outra aba também apaga os cookies e recarrega, sem contar a página de novo.
  Autorizar numa aba conta a página que está aberta na outra uma vez.
- Ao retirar uma permissão, o site também **apaga os cookies** que as ferramentas daquela categoria já
  tinham gravado no domínio (medição: `_ga`, `_ga_*`, `_gid`, `_gat*`; publicidade: `_gcl_*`, `_gac_*`,
  `_fbp`, `_fbc`), no host e nos domínios pais (o GA4 grava em `.dabitech.com.br`). A mesma limpeza roda ao
  abrir uma página com uma escolha salva que não autoriza a categoria. O `dabi_interno` e os demais
  cookies do site nunca entram nessa lista.
- Armazenamento no navegador: `dabi-consent` (localStorage, a escolha), `dabi_interno` (cookie e
  localStorage, visita interna), `dabi-pageview-carry` e `dabi-analytics-debug` (sessionStorage) e
  `dabi-campaign` (sessionStorage, as UTMs da entrada). As UTMs só vão para o sessionStorage **depois** do
  consentimento; antes, ficam na memória da página (seguem nas navegações internas e se perdem ao
  recarregar). Nenhum identificador de visitante é criado pelo site.

### Consent Mode v2

| Escolha | `analytics_storage` | `ad_storage`, `ad_user_data`, `ad_personalization` | GTM carrega? |
| --- | --- | --- | --- |
| nenhuma / recusou | — | — | não |
| só medição | granted | denied | sim |
| só publicidade | denied | granted | sim (o `gtm.js` é baixado do Google; nenhuma tag do GA4 dispara) |
| tudo | granted | granted | sim |

- **Estado inicial:** como o GTM só carrega depois da escolha, o comando `consent default` já é
  enviado com a escolha da pessoa, antes do `gtm.js`. Com publicidade negada também vai
  `ads_data_redaction = true`.
- **Atualização:** ao mudar a escolha com o GTM já carregado, o site envia `consent update`
  (e recarrega se alguma permissão foi retirada).
- **Nas tags:** não dependa só da verificação de consentimento embutida das tags do Google. Com
  `analytics_storage = denied`, uma tag do GA4 que dispara ainda envia um ping **sem cookies** ao
  Google (comportamento do "modo avançado"). Com "só publicidade" isso seria uma requisição de
  medição sem autorização. Por isso **todas** as tags do GA4 exigem `analytics_storage` como
  consentimento adicional, e todas as da Meta (HTML personalizado, que não conhece o Consent Mode)
  exigem `ad_storage`. Somado ao `send_*` nos acionadores, a tag nem dispara.

Configurar o Consent Mode não resolve sozinho as exigências legais: a base legal, o texto do aviso e
a política de privacidade dependem de decisões da DaBi Tech (ver `docs/decisoes-pendentes.md`).

## Eventos

Catálogo **v2** (dezembro de 2026): todo evento leva `event_version=2`, `page_type` (`home`, `about`, `landing`,
`example`, `not_found`) e o contexto da página: `page_path`, `page_location` e `page_referrer` (ver "Limpeza dos
parâmetros"). A v2 ainda não foi publicada; os ajustes da revisão integral ficaram dentro dela.

Regras: nomes em `snake_case`; só os parâmetros da lista abaixo saem do site, cada um com a sua regra de limpeza; a
mensagem do WhatsApp e o número nunca são enviados. Todo evento leva o contexto da página e, se a sessão chegou com
`utm_*`, os parâmetros de campanha. Toda mensagem traz também `send_analytics` e `send_marketing`, e as demais
chaves da lista com `undefined`.

### Limpeza dos parâmetros

A limpeza acontece **na saída** (`sanitizeParams`, chamado por `buildEvent`), seja qual for a origem do valor. O
contexto da página (`page_path`, `page_location`, `page_referrer`, `page_type`) é calculado em `client.ts` a partir de
`window.location` e entra por último: nenhum componente consegue mandar um caminho ou uma URL sem a regra comum.

| Tipo | Parâmetros | Regra |
| --- | --- | --- |
| Caminho | `page_path` | `normalizePath`: minúsculas, sem query, fragmento, `;parâmetros` nem barra final, até 100 caracteres. Trechos com cara de e-mail, número longo (8+ dígitos: telefone, CPF, CNPJ, CEP), UUID ou token viram `(removido)` (ex.: `/contato/(removido)`). |
| URL da página | `page_location` | origem + o **mesmo** caminho do `page_path` + só `utm_*` normalizados. Sem fragmento, credenciais, `gclid`, `fbclid`, `interno`, `analytics_debug` nem qualquer outro parâmetro. Até 500 caracteres (não é cortado no limite de texto). |
| Origem da visita | `page_referrer` | do próprio site: origem + caminho normalizado, sem query; de outro site: só a origem (`https://www.google.com/`); vazio no acesso direto. Na primeira página vem do `document.referrer`; nas navegações internas, é a página anterior (numa SPA o `document.referrer` não muda). |
| Link interno | `link_url` | só caminhos do próprio site (`/sobre`, `/#contato`): caminho normalizado e, no máximo, uma âncora simples; URLs completas e queries são descartadas. |
| Domínio | `link_domain` | só um nome de host. |
| Rótulo | `cta_text`, `faq_question`, `page_title` | texto do próprio site, até 100 caracteres; descartado se tiver cara de e-mail, número longo, endereço (`://`, `www.`) ou query (`?x=`). |
| Identificador | `cta_id`, `cta_position`, `ui_location`, `event_version` | minúsculas, letras, números, `_`, `-` e `.`, até 60 caracteres. |
| Lista fechada | `page_type`, `cta_type`, `destination_type`, `service_id`, `product_id`, `section_id`, `social_network`, `scroll_percentage`, `example_segment` | só os valores do catálogo (`catalog.ts`); qualquer outro é descartado. |
| Campanha | `campaign_*` | `normalizeUtm` (minúsculas, sem acento, `_`, até 60 caracteres, sem e-mail nem número longo), também ao ler do sessionStorage. |

Todo evento leva também o contexto da página (`page_path`, `page_location`, `page_referrer`, `page_type`),
`event_version` e, se a sessão chegou com UTM, os `campaign_*`; a coluna "Parâmetros" lista só os próprios do evento.

| Evento | Quando dispara | Parâmetros | GA4 | Meta Pixel |
| --- | --- | --- | --- | --- |
| `page_view` | carregamento de cada rota, inclusive navegação interna (no máximo uma vez por caminho e por categoria; mudar só o `#` não conta) | `page_title` (só neste evento); a URL em `page_location` leva só as UTMs normalizadas | evento `page_view` | `PageView` |
| `whatsapp_click` | clique em qualquer link para `wa.me`, `api.whatsapp.com`, `web.whatsapp.com` ou `whatsapp.com`, em qualquer página | `cta_id`, `cta_text`, `cta_position`, `cta_type`, `destination_type`, `service_id`, `example_segment` (quando o botão é de um exemplo), `link_domain` | evento-chave "clique no WhatsApp" | `Contact` |
| `cta_click` | clique em CTA interno marcado com `data-track="cta_click"` (ex.: "Ver exemplos", "Conheça a DaBi Tech") | `cta_id`, `cta_text`, `cta_position`, `link_url`, `example_segment` e `ui_location` (quando declarados) | evento | — |
| `example_select` | o visitante escolhe um segmento no hero (`ui_location=hero`) ou nas abas de exemplos (`ui_location=exemplos`), por clique ou teclado; a troca automática não conta | `example_segment`, `ui_location` | evento | — |
| `example_open` | clique em "Abrir o exemplo completo" | `example_segment`, `ui_location`, `cta_id`, `cta_text`, `cta_position`, `link_url` | evento | `ViewContent` (`content_name` = segmento) |
| `faq_open` | o visitante abre uma pergunta do FAQ | `faq_question` | evento | — |
| `section_view` | metade de uma seção acompanhada (ou metade da tela) visível; uma vez por visualização; não nas páginas de exemplo | `section_id` | evento | — |
| `contact_view` | a seção `contato` ficou visível (no lugar do `section_view` dela) | `section_id` | evento | — |
| `scroll_depth` | rolagem chegou a 25, 50, 75, 90 ou 100% (só depois de rolar; uma vez por marco) | `scroll_percentage` | evento | — |
| `navigation_click` | link interno no cabeçalho, menu ou rodapé | `destination_type`, `link_url`, `cta_text`, `cta_position` | evento | — |
| `service_click` | link interno de um card de serviço | `destination_type`, `service_id`, `link_url`, `cta_text`, `cta_position` | evento | — |
| `product_click` | link para Emanor ou DaBi Price | `destination_type`, `product_id`, `cta_text`, `cta_position` | evento | — |
| `outbound_click` | link para outro domínio (não rede, produto nem WhatsApp) | `destination_type`, `link_domain`, `cta_text`, `cta_position` | evento | — |
| `social_click` | LinkedIn, Instagram, Facebook | `destination_type`, `social_network`, `cta_text`, `cta_position` | evento | — |
| `email_click` | link `mailto:` (o endereço **nunca** é enviado, nem o texto do link) | `destination_type`, `cta_position` | evento-chave "contato por e-mail" | — |
| `phone_click` | link `tel:` (o número nunca é enviado; hoje o site não tem `tel:`) | `destination_type`, `cta_position` | evento | — |
| `page_not_found` | página 404, logo depois do `page_view` dela, para as mesmas categorias e uma vez por categoria (autorizar depois, na mesma página, também envia) | só o contexto (`page_path` com o caminho pedido, normalizado) | evento | — |

No `whatsapp_click`, o v2 acrescenta `cta_position` (região), `cta_type` (`contact`, `quote_request`,
`example_interest`, `demo_request`: intenção declarada pelo botão, continua sendo clique), `destination_type` e
`service_id` (card de serviço). Um clique gera **um** evento, nesta ordem: WhatsApp > `data-track` > e-mail > telefone
> rede social > produto próprio > serviço interno > navegação > saída. Âncoras e links internos fora de menus não geram
evento (já aparecem como `page_view`/`section_view`).

Seções acompanhadas: `solucoes`, `o-que-fazemos`, `como-trabalhamos`, `projetos`, `sobre`, `exemplos`, `incluido`,
`como-funciona`, `quem-faz`, `investimento`, `duvidas` e `contato`.

Valores de `cta_id` hoje: `hero`, `hero_ver_exemplos`, `cabecalho`, `barra_fixa`, `investimento`,
`final`, `exemplos_quero_assim`, `exemplo_barra_demo`, `exemplo_contato`, `quem_faz_sobre`. No site institucional
(Inst-2), todo link de WhatsApp declara `data-cta`: `hero` (botão do hero, só no celular), `cabecalho`, `menu_mobile`
(antes chegava como `cabecalho`), `solucoes` (card "Sistema sob medida"), `solucoes_duvidas` (dúvidas sobre Emanor ou
DaBi Price, com `service_id` do card), `como-trabalhamos`, `contato`, `rodape` e `barra_fixa` (botão fixo do celular).
Links sem `data-cta` continuam recebendo a região como `cta_id`.

`cta_position` é a região do link; elementos fora de seções declaram a região com `data-region` (as barras fixas do
site e da landing chegam como `barra_fixa`, antes `pagina`). `service_id` no `whatsapp_click`: card de solução >
`data-service` > landing e exemplos (`presenca_digital`).

**Mensagens do WhatsApp:** uma por contexto em `src/lib/whatsapp.ts` (geral, Emanor, DaBi Price, Presença Digital,
sistema sob medida...). São texto fixo do site e vão só no link `wa.me/...?text=`: a mensagem, a query e o número
**nunca** entram no evento (do link só sai `link_domain=wa.me`). Testado em `tests/experiencia.test.ts`.

Valores de `example_segment`: `beleza`, `confeitaria`, `automotivo`, `residencial`.

Não implementados, de propósito (v2): `service_view` (não há páginas por serviço), `portfolio_*` (o carrossel não
tem links), `file_download` (não há arquivos), `quote_request_click` separado (seria o mesmo clique duas vezes; use
`cta_type`), `form_*` e `generate_lead` (não há formulário).

Também não implementados, desde a v1:
- **Envio de formulário:** o site não tem formulário. Se um dia tiver, o evento deve disparar só na
  resposta de sucesso do servidor.
- **Interação com planos:** a landing tem um único pacote e nenhum controle de plano. Os cliques em
  "Solicitar proposta" já chegam como `whatsapp_click` com `cta_id=investimento`.

### WhatsApp: clique ≠ conversa ≠ venda

| Etapa | O que o site sabe | Como medir |
| --- | --- | --- |
| Clique no botão | sabe | `whatsapp_click` (GA4: evento-chave; Meta: `Contact`). É **intenção de contato**. |
| Conversa iniciada | não sabe (o visitante pode desistir ou apagar a mensagem) | no WhatsApp Business: etiquetar conversas; em anúncios "clique para WhatsApp", o Gerenciador de Anúncios mostra "conversas iniciadas" |
| Proposta / venda | não sabe | registro manual ou CRM; depois, se quiser, conversões offline (Meta) ou importação no GA4 |

Por isso o clique **não** usa `Lead`, `Purchase` nem `generate_lead`. Se a DaBi Tech quiser marcar
algo como lead, que seja quando a conversa virar proposta, a partir do registro dela.

## Contrato de UTMs

Uma regra só para o site e para o DaBi Hub (gerador de campanhas, links, CRM, histórico e recomendações), decisão
D-103 do hub. O site normaliza `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` e `utm_term` antes de montar
o `page_location` e os `campaign_*`, então o GA4 recebe valores já normalizados e o hub chega ao mesmo valor.

1. Não texto ou entrada com mais de 500 caracteres → ausente.
2. `%XX` decodificado até duas vezes; espaços nas pontas saem; vazio → ausente.
3. E-mail, número de 8+ dígitos (telefone, CPF, CNPJ), UUID com hífens, hexadecimal de 16+ com letras e dígitos ou
   trecho de 20+ letras e dígitos sem separador (`gclid`, `fbclid`, identificadores) → ausente.
4. Sem acento (NFKD) e em minúsculas. 5. Espaço, `+`, `/`, `|` e `\` viram `_`; o resto fora de `[a-z0-9_.-]` sai;
   `_` repetido vira um. 6. Sem `_`, `.` ou `-` nas pontas; até 60 caracteres. 7. Resultado vazio, ou que passou a
   parecer dado pessoal depois da limpeza → ausente.

Colisões intencionais: caixa, acento e espaço/`_` (`Black Friday` = `black_friday`); hífen e ponto são preservados.
A regra é idempotente e valores já normalizados não mudam. Os casos ficam em `tests/fixtures/utm-contract.v1.json`,
idêntico a `src/lib/utm-contract.v1.json` do hub; mudar a regra exige nova versão nos dois repositórios.

## Configuração no Google Tag Manager

Dados que você precisa ter em mãos:

1. **ID do contêiner do GTM** (`GTM-…`): tagmanager.google.com → criar conta "DaBi Tech" →
   contêiner "www.dabitech.com.br", tipo **Web**. O ID aparece no topo.
2. **ID da métrica do GA4** (`G-…`): analytics.google.com → Administrador → Criar propriedade
   (fuso de São Paulo, moeda BRL) → Fluxos de dados → Web → `https://www.dabitech.com.br`.
3. **ID do Meta Pixel** (número): business.facebook.com → Gerenciador de Eventos → Conectar fontes
   de dados → Web → criar o conjunto de dados (pixel). Use o mesmo Portfólio Empresarial em que o
   domínio já foi verificado (a metatag de verificação já está no site).

No GTM:

**Contêiner:** Administrador → Configurações do contêiner → **Ativar visão geral do
consentimento**. Ela mostra, na lista de tags, qual consentimento cada uma exige.

**Variáveis** (Variáveis definidas pelo usuário → Nova)

| Nome | Tipo | Configuração |
| --- | --- | --- |
| `GA4 - ID` | Constante | `G-…` |
| `Meta - Pixel ID` | Constante | número do pixel |
| `dlv - send_analytics` | Variável da camada de dados | nome `send_analytics`, versão 2, sem valor padrão |
| `dlv - send_marketing` | Variável da camada de dados | nome `send_marketing`, versão 2, sem valor padrão |
| `dlv - <parâmetro>` | Variável da camada de dados | uma para cada: `page_location`, `page_referrer`, `page_path`, `page_title`, `page_type`, `event_version`, `cta_id`, `cta_text`, `cta_position`, `cta_type`, `destination_type`, `link_url`, `link_domain`, `example_segment`, `ui_location`, `faq_question`, `service_id`, `product_id`, `section_id`, `social_network`, `scroll_percentage`, `campaign_source`, `campaign_medium`, `campaign_name`, `campaign_term`, `campaign_content` (versão 2, sem valor padrão) |

Em Variáveis integradas, ative `Event`.

**Acionadores** (todos do tipo "Evento personalizado", com "Usar correspondência de regex" quando
o nome for uma expressão, e disparo em "Alguns eventos personalizados")

| Nome | Nome do evento | Condição |
| --- | --- | --- |
| `CE - site → GA4` | `^(page_view\|whatsapp_click\|cta_click\|example_select\|example_open\|faq_open\|section_view\|contact_view\|scroll_depth\|navigation_click\|service_click\|product_click\|outbound_click\|social_click\|email_click\|phone_click\|page_not_found)$` (regex) | `dlv - send_analytics` igual a `true` |
| `CE - page_view → GA4` | `page_view` | `dlv - send_analytics` igual a `true` |
| `CE - interações → GA4` | `^(whatsapp_click\|cta_click\|example_select\|example_open\|faq_open\|section_view\|contact_view\|scroll_depth\|navigation_click\|service_click\|product_click\|outbound_click\|social_click\|email_click\|phone_click\|page_not_found)$` (regex) | `dlv - send_analytics` igual a `true` |
| `CE - site → Meta` | `^(page_view\|whatsapp_click\|cta_click\|example_select\|example_open\|faq_open\|section_view\|contact_view\|scroll_depth\|navigation_click\|service_click\|product_click\|outbound_click\|social_click\|email_click\|phone_click\|page_not_found)$` (regex) | `dlv - send_marketing` igual a `true` |
| `CE - page_view → Meta` | `page_view` | `dlv - send_marketing` igual a `true` |
| `CE - whatsapp_click → Meta` | `whatsapp_click` | `dlv - send_marketing` igual a `true` |
| `CE - example_open → Meta` | `example_open` | `dlv - send_marketing` igual a `true` |

Não use "Inicialização - Todas as páginas", "Todas as páginas" nem "Alteração no histórico" em
nenhuma tag do GA4 ou da Meta: elas disparariam sem passar por `send_*` e duplicariam o
`page_view` do site.

**Tags do GA4** (em todas: Configurações avançadas → Configurações de consentimento → **Exigir
consentimento adicional para disparar a tag: `analytics_storage`**)

| Tag | Tipo | Configuração | Acionador | Opções |
| --- | --- | --- | --- | --- |
| `GA4 - Tag do Google` | Tag do Google | ID `{{GA4 - ID}}`; Configurações → parâmetros `send_page_view` = `false`, `page_location` = `{{dlv - page_location}}`, `page_referrer` = `{{dlv - page_referrer}}` | `CE - site → GA4` | disparo **uma vez por página**; prioridade **10** |
| `GA4 - page_view` | Evento do Google Analytics | ID `{{GA4 - ID}}`; nome `page_view`; parâmetros `page_location`, `page_referrer`, `page_path`, `page_title`, `page_type`, `event_version`, `campaign_source`, `campaign_medium`, `campaign_name`, `campaign_term`, `campaign_content` (cada um com a sua `dlv`) | `CE - page_view → GA4` | — |
| `GA4 - interações` | Evento do Google Analytics | ID `{{GA4 - ID}}`; nome `{{Event}}`; parâmetros `cta_id`, `cta_text`, `cta_position`, `cta_type`, `destination_type`, `link_url`, `link_domain`, `example_segment`, `ui_location`, `faq_question`, `service_id`, `product_id`, `section_id`, `social_network`, `scroll_percentage`, `page_location`, `page_referrer`, `page_path`, `page_type`, `event_version` e os 5 `campaign_*` | `CE - interações → GA4` | — |

**`page_location` e `page_referrer` em todas as tags do GA4.** Sem eles, a tag usa a URL crua do navegador
(`document.location`, com qualquer query: `gclid`, `fbclid`, `?interno=1`, um e-mail colado num link) e o
`document.referrer` (que pode trazer a URL completa de outro site e, numa SPA, fica parado na página de entrada). A tag
do Google recebe os da página em que disparou; cada evento leva os seus, porque a tag do Google dispara uma vez por
carregamento e as navegações internas mudam a página.

A tag do Google dispara no primeiro evento da página autorizado para o GA4, e não na inicialização,
para também funcionar quando a medição é autorizada depois, sem recarregar. Parâmetros com valor
`undefined` não são enviados pelo GA4, então um evento nunca leva o `example_segment` de outro.

**Tags da Meta** (em todas: **Exigir consentimento adicional: `ad_storage`**)

1. `Meta - base` (HTML personalizado). Acionador `CE - site → Meta`; disparo **uma vez por página**;
   prioridade **10**.
   ```html
   <script>
   !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
   n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
   n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
   t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
   document,'script','https://connect.facebook.net/en_US/fbevents.js');
   if (!window.__dabiPixelInit) {
     window.__dabiPixelInit = true;
     fbq('set', 'autoConfig', false, '{{Meta - Pixel ID}}'); // sem eventos automáticos de botão
     fbq('init', '{{Meta - Pixel ID}}');
   }
   </script>
   ```
2. `Meta - PageView`: `<script>fbq('track', 'PageView');</script>`. Acionador
   `CE - page_view → Meta`. Sequenciamento de tags: disparar `Meta - base` antes.
3. `Meta - Contact`: `<script>fbq('track', 'Contact', {content_category: {{dlv - example_segment}} || 'geral'});</script>`.
   Acionador `CE - whatsapp_click → Meta`. Sequenciamento: `Meta - base` antes.
4. `Meta - ViewContent`: `<script>fbq('track', 'ViewContent', {content_name: {{dlv - example_segment}}});</script>`.
   Acionador `CE - example_open → Meta`. Sequenciamento: `Meta - base` antes.

**O que cada combinação deve produzir** (é o que `tests/measurement.test.ts` verifica no simulador)

| Situação | GA4 | Meta |
| --- | --- | --- |
| sem escolha ou recusou | nada (GTM nem carrega) | nada |
| só medição | Tag do Google, `page_view`, interações | nada |
| só publicidade | nada (nem a tag do Google) | base, `PageView`, `Contact`/`ViewContent` |
| ambas | tudo, um `page_view` por página | tudo, um `PageView` por página |
| medição e depois publicidade, na mesma página | 1 `page_view` | 1 `PageView` (enviado na hora da autorização) |
| publicidade e depois medição, na mesma página | 1 `page_view` (enviado na hora; a tag do Google carrega nesse momento) | 1 `PageView` |
| retira medição | página recarrega; nada mais ao GA4 | segue; a página recarregada não gera outro `PageView` |
| retira publicidade | segue; a página recarregada não gera outro `page_view` | página recarrega; nada mais à Meta |
| retira tudo | página recarrega; GTM não carrega | idem |

**Publicar:** Enviar → nome da versão → Publicar. Depois cadastre na Vercel `NEXT_PUBLIC_GTM_ID` e só a variável
da ferramenta que ficou realmente pronta (`NEXT_PUBLIC_GA4_ACTIVE` e, quando o ID real do Pixel estiver no contêiner,
`NEXT_PUBLIC_META_PIXEL_ACTIVE`), e publique o site.

**Meta Pixel ainda sem ID real:** deixe `NEXT_PUBLIC_META_PIXEL_ACTIVE` vazia. O site nunca marca `send_marketing`
como `true` e as tags da Meta não disparam, qualquer que seja o valor da constante `Meta - Pixel ID` no contêiner.
Como segunda trava, a tag `Meta - base` só inicializa com um ID numérico: troque a linha `if (!window.__dabiPixelInit)`
por `if (!window.__dabiPixelInit && /^\d{10,20}$/.test('{{Meta - Pixel ID}}'))`.

**Correspondência avançada (Meta):** o site não envia e-mail, telefone nem nome ao Pixel (não há formulário; o
contato é pelo WhatsApp). No Gerenciador de Eventos, mantenha **desligada** a "Correspondência avançada automática"
do conjunto de dados; a documentação da Meta não informa se ela vem ligada por padrão, então confira ao criar o Pixel.
O `autoConfig` fica desligado na tag base (sem eventos automáticos de botão), para não duplicar eventos.

## Configuração no GA4

- Administrador → Fluxos de dados → Web → **Medição otimizada** → engrenagem:
  - Visualizações de página → Mostrar configurações avançadas → **desmarcar "Mudanças de página com
    base em eventos do histórico do navegador"**;
  - **Cliques de saída: desligar** (geraria um evento `click` genérico para cada clique no
    WhatsApp, redundante com `whatsapp_click`).
  - **Rolagens: desligar** (o site envia `scroll_depth` com 25/50/75/90/100; o automático só tem 90%).
  - **Pesquisa no site: desligar** (leria termos de busca da query da URL; o site não tem busca).
- Administrador → Fluxos de dados → Web → **Ocultação de dados** (*data redaction*): ative a ocultação de e-mails e
  de parâmetros de consulta (ex.: `email`, `nome`, `telefone`, `token`, `gclid`, `fbclid`). É uma segunda trava: o site
  já não envia esses dados.
- Administrador → Eventos: depois que `whatsapp_click` e `email_click` aparecerem, marque **como eventos-chave**
  (intenção de contato, não lead).
- Administrador → Definições personalizadas → criar dimensões **com escopo de evento**: `cta_id`,
  `cta_text`, `cta_position`, `cta_type`, `destination_type`, `example_segment`, `ui_location`, `faq_question`,
  `link_url`, `service_id`, `product_id`, `section_id`, `social_network`, `scroll_percentage`, `page_type`,
  `event_version`. O plano padrão do GA4 permite 50 dimensões de evento.
- Administrador → Coleta de dados: deixe **Sinais do Google desligado**, a menos que a DaBi Tech
  decida usá-lo (envolve publicidade personalizada).
- Opcional: Administrador → Fluxos de dados → Configurar tag → Definir tráfego interno (IP do
  escritório) e ativar o filtro em Configurações de dados → Filtros.

## Configuração na Meta

- Gerenciador de Eventos → conjunto de dados → Configurações:
  - **Correspondência avançada automática: desligada** (o site não tem formulário; assim nada de
    dado pessoal é coletado por engano);
  - Configuração automática de eventos: já desligada pelo `autoConfig` da tag base.
- Para campanhas, otimize por `Contact` sabendo que é clique no WhatsApp, não conversa nem venda.
- **Limite conhecido:** o `fbevents.js` lê a URL e o referrer do navegador por conta própria (`dl`/`rl`), sem passar
  pelo dataLayer; a limpeza de `page_location` não chega lá. O site não tem formulário nem conteúdo do visitante, então
  só uma URL montada por terceiros com dado pessoal na query chegaria à Meta. Se isso for um problema, a saída é limpar
  a query da barra de endereço (`history.replaceState`) antes de carregar o GTM, o que também tira o `fbclid` da
  atribuição de anúncios: decisão da DaBi Tech, não implementada.

## Como testar

**Sem IDs (local ou Preview sem variável):**
1. `npm run dev` e abra `http://localhost:3000/presenca-digital?analytics_debug=1`.
2. Abra o console do navegador: cada evento aparece como `[medição] nome (não enviado: sem
   consentimento)`. A lista também fica em `window.__dabiAnalyticsEvents`.
3. O modo vale para a aba (`?analytics_debug=0` desliga).

**Com o GTM:**
1. No GTM, clique em **Visualizar** e informe a URL do site (Preview da Vercel ou produção).
2. Na aba aberta, aceite no aviso de privacidade.
3. No Tag Assistant confira, para cada página: `Consent` (estado default e update), `gtm.js`, um
   único `page_view` disparando `GA4 - page_view` e `Meta - PageView` uma vez cada. Em cada
   mensagem, a aba "Camada de dados" deve mostrar `send_analytics` e `send_marketing`.
4. Clique em "Quero meu site": deve aparecer `whatsapp_click` com `cta_id=hero`, disparando
   `GA4 - interações` e `Meta - Contact` uma vez.
5. Troque de aba nos exemplos, abra um exemplo completo, abra uma pergunta do FAQ e volte: cada
   ação um evento, e um `page_view` por página.
6. Recuse ou retire a publicidade em "Preferências de privacidade": as tags da Meta devem aparecer
   como bloqueadas por consentimento.
7. Repita cada linha da tabela "O que cada combinação deve produzir" numa janela anônima nova
   (escolhendo em "Escolher o que permitir"). Em "só publicidade", **nenhuma** requisição para
   `google-analytics.com` ou `/g/collect` pode aparecer na aba Rede do navegador.
8. Selecione a aba "Beleza" nos exemplos e depois clique em "Quero meu site" no topo: no
   `whatsapp_click`, a variável `dlv - example_segment` deve estar **vazia** (`undefined`), e o
   `Contact` da Meta deve ir com `content_category: 'geral'`.

**GA4:** Administrador → **DebugView** mostra os eventos da sessão de visualização do GTM em
tempo real. **Meta:** extensão **Meta Pixel Helper** e Gerenciador de Eventos → **Eventos de teste**.

**Testes automáticos:** `npm test`: camada de eventos, consentimento, script do `<head>` e os
cenários de consentimento e de parâmetros contra o contêiner simulado. O simulador reproduz as
regras deste documento; ele não prova que o contêiner real foi configurado igual. Se mudar a
configuração aqui, mude `tests/helpers/gtm-simulator.ts` também.

## Visitas internas

Visitas da equipe e de agentes de teste não entram em nenhuma medição (Vercel Web Analytics, GTM, GA4 e Meta Pixel): o
GTM não carrega, nenhum evento vai ao dataLayer (nem com consentimento), as UTMs não são guardadas e o Vercel Web
Analytics descarta o envio (`tests/internal-measurement.test.ts`). Decisão do proprietário: visitas internas
identificadas ficam **fora** da medição comercial.

- Abra qualquer site em `*.dabitech.com.br` com `?interno=1`, uma vez em cada navegador ou aparelho. O cookie `dabi_interno` vale para todos os sites da Dabi Tech. `?interno=0` desfaz.
- Navegadores automatizados (Playwright, Puppeteer, Selenium) se declaram por `navigator.webdriver` e nunca contam.
- O console mostra "Visita interna: não entra nos acessos" quando a visita é ignorada.

Código em `src/lib/analytics/internal-visit.ts` (o mesmo em todos os sites).
