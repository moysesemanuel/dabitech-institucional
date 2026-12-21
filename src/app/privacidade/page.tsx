import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PrivacyPreferencesButton } from "@/components/analytics/privacy-preferences-button";
import { validGtmId } from "@/lib/analytics/consent";
import {
  PENDING,
  PRIVACY_DESCRIPTION,
  PRIVACY_PATH,
  PRIVACY_TITLE,
  RIGHTS,
  SECTIONS,
  TOOL_STATUS_LABEL,
  sectionTitle,
  storageItems,
  tools,
  type SectionId,
} from "@/lib/privacy-policy";
import { PHONE_DISPLAY, WHATSAPP_URL } from "@/lib/site";
import styles from "./privacidade.module.css";

export const metadata: Metadata = {
  title: PRIVACY_TITLE,
  description: PRIVACY_DESCRIPTION,
  alternates: { canonical: PRIVACY_PATH },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: PRIVACY_PATH,
    siteName: "DaBi Tech",
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  twitter: { card: "summary", title: PRIVACY_TITLE, description: PRIVACY_DESCRIPTION },
};

// Mesmo critério do aviso de privacidade: sem um ID válido do GTM, nenhuma ferramenta opcional é carregada.
const MEASUREMENT_ENABLED = validGtmId(process.env.NEXT_PUBLIC_GTM_ID) !== null;
const CONTACT_EMAIL = "contato@dabitech.com.br";

/** Informação que o proprietário ainda precisa confirmar (ver docs/privacidade.md). */
function Pending({ children }: { children: string }) {
  return <mark className={styles.pending}>{children}</mark>;
}

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={styles.section}>
      <h2 id={`${id}-titulo`}>{sectionTitle(id)}</h2>
      {children}
    </section>
  );
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children} <span className="srOnly">(abre em nova aba)</span>
    </a>
  );
}

export default function PrivacidadePage() {
  const toolList = tools(MEASUREMENT_ENABLED);
  const storage = storageItems();

  return (
    <>
      <header className={styles.hero}>
        <div className="wrapWide">
          <span className="eyebrow">Privacidade</span>
          <h1>Política de Privacidade</h1>
          <p className={styles.lede}>
            Como o site da DaBi Tech trata dados de quem o visita, com quais ferramentas e como você pode exercer
            seus direitos pela Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).
          </p>
          <p className={styles.meta}>
            Vigente a partir de: <Pending>{PENDING.vigencia}</Pending>
          </p>
        </div>
      </header>

      <div className={`wrapWide ${styles.layout}`}>
        <nav aria-labelledby="sumario-titulo" className={styles.toc}>
          <h2 id="sumario-titulo" className={styles.tocTitle}>
            Nesta página
          </h2>
          <ol>
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className={styles.content}>
          <Section id="resumo">
            <ul>
              <li>Este site não tem formulários nem área de login: não pedimos nome, e-mail ou telefone nas páginas.</li>
              <li>
                Contamos visitas de forma agregada e registramos erros técnicos para manter o site funcionando, sem
                cookies.
              </li>
              <li>
                {MEASUREMENT_ENABLED
                  ? "Ferramentas de medição detalhada e de publicidade (Google Analytics e Meta Pixel) só são carregadas se você autorizar no aviso de privacidade."
                  : "Ferramentas de medição detalhada e de publicidade (Google Analytics e Meta Pixel) não estão ativas no momento. Se forem ativadas, só serão carregadas com a sua autorização."}
              </li>
              <li>
                Quando você escolhe falar conosco pelo WhatsApp ou por e-mail, usamos o que você enviar só para
                responder.
              </li>
            </ul>
          </Section>

          <Section id="controlador">
            <p>
              O controlador dos dados tratados neste site é a DaBi Tech (<Pending>{PENDING.razaoSocial}</Pending>,
              CNPJ <Pending>{PENDING.cnpj}</Pending>), com sede em Curitiba - PR (
              <Pending>{PENDING.endereco}</Pending>).
            </p>
            <dl className={styles.contactList}>
              <div>
                <dt>E-mail</dt>
                <dd>
                  <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
                </dd>
              </div>
              <div>
                <dt>WhatsApp</dt>
                <dd>
                  <External href={WHATSAPP_URL}>{PHONE_DISPLAY}</External>
                </dd>
              </div>
              <div>
                <dt>Encarregado pelo tratamento de dados (LGPD, art. 41)</dt>
                <dd>
                  <Pending>{PENDING.encarregado}</Pending>, <Pending>{PENDING.encarregadoEmail}</Pending>
                </dd>
              </div>
            </dl>
          </Section>

          <Section id="dados-e-ferramentas">
            <p>
              A lista abaixo mostra cada ferramenta que trata dados de quem visita o site, o que ela recebe e se
              está ativa.
            </p>
            <div className={styles.cards}>
              {toolList.map((tool) => (
                <article key={tool.name} className={styles.card}>
                  <div className={styles.cardHead}>
                    <h3>{tool.name}</h3>
                    <span className={styles.status} data-status={tool.status}>
                      {TOOL_STATUS_LABEL[tool.status]}
                    </span>
                  </div>
                  <p className={styles.provider}>{tool.provider}</p>
                  <dl>
                    <dt>Para quê</dt>
                    <dd>{tool.purpose}</dd>
                    <dt>Dados</dt>
                    <dd>{tool.data}</dd>
                  </dl>
                </article>
              ))}
            </div>

            <h3>Contato pelo WhatsApp, e-mail e redes sociais</h3>
            <p>
              Os botões de WhatsApp abrem o aplicativo ou o site do WhatsApp (Meta). O que você digitar e o seu número
              passam a ser tratados também pelo WhatsApp, segundo a política dele, e chegam à DaBi Tech para que
              possamos responder. Mensagens por e-mail passam pelo nosso provedor de e-mail (
              <Pending>{PENDING.provedorEmail}</Pending>). Os links para LinkedIn, Instagram, Facebook e para os
              sites do Emanor e do DaBi Price levam a serviços com políticas próprias.
            </p>

            <h3>O que não usamos</h3>
            <p>
              Não usamos gravação de sessão, mapas de calor, remarketing do Google nem venda de dados. As fontes do
              site são servidas pelo próprio domínio, sem chamadas a serviços de fontes de terceiros durante a visita.
              Se isso mudar, esta política será atualizada antes.
            </p>
          </Section>

          <Section id="finalidades-e-bases-legais">
            <p>
              As bases legais abaixo indicam o enquadramento pretendido pela DaBi Tech e estão{" "}
              <strong>a validar em revisão jurídica</strong>.
            </p>
            <div className={styles.tableWrap} role="region" aria-labelledby="bases-legenda" tabIndex={0}>
              <table className={styles.table}>
                <caption id="bases-legenda">Finalidade e base legal de cada tratamento</caption>
                <thead>
                  <tr>
                    <th scope="col">Tratamento</th>
                    <th scope="col">Finalidade</th>
                    <th scope="col">Base legal</th>
                  </tr>
                </thead>
                <tbody>
                  {toolList.map((tool) => (
                    <tr key={tool.name}>
                      <th scope="row">{tool.name}</th>
                      <td>{tool.purpose}</td>
                      <td>{tool.legalBasis}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Atendimento pelo WhatsApp ou e-mail</th>
                    <td>Responder ao seu contato, enviar orçamentos e informações que você pediu.</td>
                    <td>
                      Procedimentos preliminares relacionados a contrato, a pedido do titular (LGPD, art. 7º, V), a
                      validar em revisão jurídica.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Registro da sua escolha de privacidade</th>
                    <td>Respeitar a escolha e comprovar o consentimento.</td>
                    <td>Cumprimento de obrigação legal (LGPD, art. 7º, II, e art. 8º, § 2º), a validar em revisão jurídica.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="cookies-e-armazenamento">
            <p>
              Cookies e armazenamento local são pequenos dados gravados no seu navegador. O Vercel Web Analytics e o
              Sentry não gravam cookies. Os itens marcados como opcionais só são gravados se a ferramenta estiver
              ativa e você autorizar.
            </p>
            <div className={styles.tableWrap} role="region" aria-labelledby="cookies-legenda" tabIndex={0}>
              <table className={styles.table}>
                <caption id="cookies-legenda">Cookies e itens de armazenamento local</caption>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Tipo e fornecedor</th>
                    <th scope="col">Finalidade</th>
                    <th scope="col">Duração</th>
                    <th scope="col">Categoria</th>
                  </tr>
                </thead>
                <tbody>
                  {storage.map((item) => (
                    <tr key={item.name}>
                      <th scope="row">
                        <code>{item.name}</code>
                      </th>
                      <td>
                        {item.type}
                        <br />
                        {item.provider}
                      </td>
                      <td>{item.purpose}</td>
                      <td>{item.duration.startsWith("[confirmar") ? <Pending>{item.duration}</Pending> : item.duration}</td>
                      <td>
                        {item.category}
                        {item.optional ? (
                          <>
                            <br />
                            <span className={styles.note}>
                              {MEASUREMENT_ENABLED ? "Opcional, com consentimento" : "Opcional, não ativo"}
                            </span>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Você também pode apagar cookies e dados do site nas configurações do navegador. Apagar o item{" "}
              <code>dabi-consent</code> faz o aviso de privacidade aparecer de novo.
            </p>
          </Section>

          <Section id="consentimento">
            <p>
              Quando há ferramentas opcionais ativas, o aviso de privacidade aparece na primeira visita com as opções
              “Recusar”, “Aceitar” e “Escolher o que permitir”, com o mesmo destaque. Antes da escolha, e depois de uma
              recusa, nada opcional é carregado: o Google e a Meta não recebem nenhuma requisição.
            </p>
            <p>
              Se o seu navegador enviar o sinal Global Privacy Control ou “Não rastrear”, o aviso não é exibido e as
              ferramentas opcionais não são carregadas, a não ser que você abra as preferências e autorize.
            </p>
            <p>
              Você pode mudar ou retirar o consentimento a qualquer momento, com a mesma facilidade com que o deu
              (LGPD, art. 8º, § 5º). Ao retirar uma permissão, a página é recarregada para descarregar as ferramentas.
            </p>
            {MEASUREMENT_ENABLED ? (
              <div className={styles.prefs}>
                <PrivacyPreferencesButton className={styles.prefsButton} />
              </div>
            ) : (
              <p className={styles.callout}>
                No momento, nenhuma ferramenta depende de consentimento, por isso o aviso não é exibido. Quando alguma
                for ativada, o botão “Preferências de privacidade” aparecerá aqui e no rodapé do site.
              </p>
            )}
          </Section>

          <Section id="retencao">
            <ul>
              <li>
                <strong>Registros de acesso da hospedagem (Vercel):</strong> de 1 hora a 3 dias, conforme o plano, ou
                até 30 dias com o recurso de observabilidade estendida, segundo a documentação da Vercel (
                <Pending>{PENDING.planoVercel}</Pending>).
              </li>
              <li>
                <strong>Vercel Web Analytics:</strong> o código que reconhece o visitante é descartado em 24 horas; os
                relatórios agregados ficam disponíveis por <Pending>{PENDING.retencaoWebAnalytics}</Pending>.
              </li>
              <li>
                <strong>Sentry:</strong> erros por 30 dias (plano gratuito) ou 90 dias (planos pagos), segundo a
                documentação do Sentry (<Pending>{PENDING.planoSentry}</Pending>).
              </li>
              <li>
                <strong>Escolha de privacidade:</strong> fica só no seu navegador, até você apagá-la.
              </li>
              <li>
                <strong>Conversas e e-mails de contato:</strong> <Pending>{PENDING.retencaoContatos}</Pending>.
              </li>
            </ul>
          </Section>

          <Section id="compartilhamento">
            <p>
              Não vendemos dados pessoais. Os dados são tratados pelos fornecedores abaixo, que operam a
              infraestrutura do site em nome da DaBi Tech, e por plataformas que você escolhe usar:
            </p>
            <ul>
              <li>
                <strong>Vercel Inc.</strong> (hospedagem e estatísticas agregadas).
              </li>
              <li>
                <strong>Functional Software, Inc. (Sentry)</strong> (registro de erros).
              </li>
              <li>
                <strong>Google LLC</strong> e <strong>Meta Platforms, Inc.</strong>, somente se as ferramentas de
                medição e publicidade estiverem ativas e você autorizar.
              </li>
              <li>
                <strong>WhatsApp (Meta)</strong> e o provedor de e-mail, quando você decide nos contatar por eles.
              </li>
            </ul>
            <p>Também podemos compartilhar dados quando a lei ou uma ordem de autoridade competente exigir.</p>
          </Section>

          <Section id="transferencias-internacionais">
            <p>
              Vercel, Sentry, Google e Meta são empresas estrangeiras e podem tratar dados em servidores fora do
              Brasil, como nos Estados Unidos (o Sentry deste site recebe dados em servidores nos Estados Unidos). A
              transferência internacional segue os mecanismos previstos nos arts. 33 a 36 da LGPD, como cláusulas
              contratuais oferecidas pelos fornecedores (<Pending>{PENDING.mecanismoTransferencia}</Pending>; ponto a
              validar em revisão jurídica).
            </p>
          </Section>

          <Section id="direitos">
            <p>Pela LGPD (art. 18), você pode pedir à DaBi Tech, a qualquer momento:</p>
            <ul>
              {RIGHTS.map((right) => (
                <li key={right}>{right}</li>
              ))}
            </ul>
            <p>
              Para exercer seus direitos, escreva para <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              Podemos pedir informações para confirmar a sua identidade antes de atender. Você também pode apresentar
              reclamação à Autoridade Nacional de Proteção de Dados (ANPD).
            </p>
            <p>
              Lembre-se de que o Vercel Web Analytics não guarda dados que identifiquem você, então pode não haver
              dados a acessar ou corrigir nessa ferramenta.
            </p>
          </Section>

          <Section id="seguranca">
            <p>
              O site é servido apenas por conexão segura (HTTPS), usa cabeçalhos de segurança que impedem que seja
              embutido em outros sites e coleta o mínimo de dados necessário. O código da medição descarta valores que
              pareçam e-mail, telefone ou CPF antes de qualquer envio. Nenhum sistema é totalmente imune a incidentes;
              se ocorrer um incidente relevante, comunicaremos os titulares e a ANPD conforme a LGPD.
            </p>
          </Section>

          <Section id="menores">
            <p>
              O site é voltado a empresas e profissionais e não se destina a crianças. Não coletamos intencionalmente
              dados de crianças e adolescentes; qualquer tratamento desse tipo seguirá o seu melhor interesse (LGPD,
              art. 14).
            </p>
          </Section>

          <Section id="alteracoes">
            <p>
              Esta política pode mudar quando o site passar a usar outras ferramentas ou quando a lei mudar. A data de
              vigência no topo indica a versão atual. Quando a mudança afetar as ferramentas que dependem de
              consentimento, o aviso de privacidade pedirá a sua escolha de novo.
            </p>
          </Section>
        </div>
      </div>
    </>
  );
}
