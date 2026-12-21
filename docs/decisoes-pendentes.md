# Decisões pendentes

Pontos que dependem do responsável pela DaBi Tech. Nada aqui foi publicado ou inventado no site.

## Para ligar a medição

- [ ] Criar o contêiner do GTM e informar o ID (`GTM-…`).
- [ ] Criar a propriedade do GA4 e o fluxo web (`G-…`), configurado dentro do GTM.
- [ ] Criar o conjunto de dados (pixel) da Meta, configurado dentro do GTM.
- [ ] Testar num contêiner de teste (roteiro "Como testar → Com o GTM" em `docs/medicao.md`) antes
  de ligar em produção. **A configuração ainda não foi validada num contêiner real**: só com o
  simulador dos testes automáticos.
- [ ] Cadastrar `NEXT_PUBLIC_GTM_ID` na Vercel (Production) e publicar.

Passo a passo: `docs/medicao.md`.

## Privacidade

- [ ] **Política de privacidade.** O site não tem uma. Com GA4 e Meta Pixel ativos, ela deveria
  dizer pelo menos: quem é o controlador (razão social e CNPJ), quais dados são coletados e para
  quê, com quem são compartilhados (Google, Meta, Vercel, Sentry), por quanto tempo, como exercer
  os direitos da LGPD e o contato do encarregado. Quando existir, preencha `PRIVACY_POLICY_URL` em
  `src/lib/site.ts`: o link aparece no aviso.
- [ ] **Texto do aviso.** Revisar se descreve bem o uso pretendido (está em
  `src/components/analytics/consent-banner.tsx`).
- [ ] **Modo de consentimento.** Hoje o GTM só carrega depois do "Aceitar" (mais conservador). A
  alternativa é o modo avançado do Consent Mode (o GA4 envia pings sem cookies antes da escolha e
  o Google estima as visitas de quem recusou). Ela aumenta os dados, mas envia informação ao Google
  antes do consentimento. Decisão jurídica e comercial.
- [ ] **"Só publicidade" baixa o `gtm.js` do Google.** O GTM é o carregador das tags da Meta, então
  quem autoriza só publicidade faz o navegador baixar o contêiner de `googletagmanager.com`.
  Nenhuma tag do GA4 dispara nem envia dados (ver `docs/medicao.md`), mas o Google recebe o pedido
  do arquivo (IP e navegador, como em qualquer download). Se isso não for aceitável, a alternativa
  é carregar o pixel da Meta fora do GTM, com mais código no site.
- [ ] **Validade da escolha.** A escolha não expira. Se quiser perguntar de novo depois de um tempo
  (ex.: 12 meses), dá para implementar com a data já gravada.
- [ ] **Vercel Web Analytics** continua contando visitas sem cookies e sem passar pelo aviso. Confirmar
  que isso está de acordo com a política.

## Medição v2 (catálogo de dezembro de 2026)

- [ ] **Visitas internas.** Hoje a visita marcada com `?interno=1` não é enviada a nenhuma ferramenta. Alternativa:
  enviar ao GA4 com `traffic_type=internal` e ativar o filtro de "Tráfego interno" do GA4 (o dado bruto fica
  preservado e o relatório filtrado). Decidir antes de ligar o GA4.
- [ ] **Clarity** (gravação e mapa de calor): só depois do GA4, com máscara estrita, acionado no GTM só com
  consentimento de medição e com a API de consentimento do Clarity. Exige texto no aviso e na política.
- [ ] **Speed Insights** (Web Vitals reais, gratuito no Hobby): dependência nova (`@vercel/speed-insights`);
  decidir se vale para o volume atual.
- [x] **WhatsApp na primeira tela da home no celular.** Feito na Inst-2: botão "Conversar pelo WhatsApp" no hero (só até
  860 px, onde o botão do cabeçalho vai para o menu) e botão fixo compacto no celular, que só aparece quando nem o CTA
  do hero nem a chamada final estão na tela e some enquanto o aviso de privacidade está aberto.
- [x] **Títulos das miniaturas da landing.** Feito na Inst-2: os mockups não têm mais H4/H5 (viraram `<div>` com
  classe); o título do aviso de privacidade também deixou de ser H2 (vinha antes do H1 em todas as páginas).
- [ ] **Texto das mensagens do WhatsApp** por serviço (`src/lib/whatsapp.ts`): revisar a redação.

## Landing /presenca-digital

- [ ] **Nível de personalização.** Os exemplos mostram identidades bem diferentes (cores, fontes,
  layout), e a página diz que "a DaBi Tech adapta o design ao seu negócio". Não está documentado se
  cada site é desenhado do zero ou parte de modelos ajustados. Vale uma pergunta no FAQ (ex.: "O
  site é um modelo pronto?") com a resposta real.
- [ ] **Hospedagem.** A página diz "hospedagem paga, quando necessária" e "custos separados".
  Falta explicar onde o site fica hospedado, quando há custo e quem contrata. Com isso, uma
  pergunta no FAQ "Onde meu site fica hospedado?" resolve uma dúvida comum.
- [ ] **Depois da publicação.** O FAQ já diz que alterações são orçadas à parte. Se houver valor de
  referência ou plano de manutenção, vale incluir.
- [ ] **Atendimento nacional.** O texto visível diz que a empresa é de Curitiba e que o atendimento
  é pelo WhatsApp. Se a DaBi Tech atende clientes de qualquer cidade, uma frase como "Atendemos
  negócios de todo o Brasil, online" ajuda quem é de fora a não desistir. Não foi escrita por não
  estar confirmada no projeto.
- [ ] **Seção "Quem faz o seu site".** Usa só fatos da página /sobre (produtos próprios, fundador,
  Curitiba). Confirmar se o fundador deve ser citado também na landing.

## Plano enxuto de R$ 497 (proposta, não publicada)

O código tem um único pacote (`PRICE` em `src/lib/presenca-digital.ts`), usado no texto, nos dados
estruturados e na imagem de compartilhamento. Nada foi alterado nos preços.

Sugestão para avaliar, se o plano for aprovado:

| | Essencial (proposta) | Completo (atual) |
| --- | --- | --- |
| Preço | R$ 497 | R$ 797 |
| Seções | até 4 | até 6 |
| Produtos ou serviços | até 4 | até 8 |
| Galeria | até 6 imagens | até 12 imagens |
| WhatsApp, redes, localização, SEO básico | sim | sim |
| Rodada de ajustes | 1 | 1 |
| Prazo-alvo | a definir | 3 a 5 dias úteis |

Pontos para decidir antes: forma de pagamento (à vista ou duas parcelas), prazo, se o domínio
próprio entra nos dois planos e como evitar que o plano menor canibalize o atual (ex.: deixar
claro o que o completo tem a mais). Para publicar: transformar `PRICE` numa lista de planos,
ajustar a seção "Investimento", o `Offer` dos dados estruturados (vira um `Offer` por plano) e a
imagem de compartilhamento, e criar o evento `plan_select` se houver um seletor de planos.

## Pequenos itens técnicos

- Logo (corrigido): o axe apontava "label-content-name-mismatch" no link da logo. Na home, o nome
  ("DaBi Tech — página inicial") não incluía "Digital Solutions", que aparece na logo; na landing,
  o texto do SVG era lido como "dabitech", sem espaço. Agora os dois links se chamam "DaBi Tech
  Digital Solutions, …" e o SVG tem os espaços, sem mudar o desenho. Não foi testado com
  navegação por voz real (Controle por Voz do macOS/iOS, Dragon).
- `/presenca-digital/exemplos/*` ficam com nota de SEO 69 no Lighthouse por causa do `noindex`,
  que é intencional.
- Em ambiente local, o console mostra um 404 de `/_vercel/insights/script.js`: o script só existe
  na Vercel. Em produção não acontece.
