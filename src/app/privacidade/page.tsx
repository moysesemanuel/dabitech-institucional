import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PrivacyPreferencesButton } from "@/components/analytics/privacy-preferences-button";
import { hasAnyTool } from "@/lib/analytics/consent";
import { TOOLS } from "@/lib/analytics/tools";
import {
  COMPANY,
  CONFIG,
  CONTACT_RETENTION,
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

// Mesmo critério do aviso de privacidade: cada ferramenta opcional só existe quando declarada ativa
// (NEXT_PUBLIC_GA4_ACTIVE / NEXT_PUBLIC_META_PIXEL_ACTIVE, com NEXT_PUBLIC_GTM_ID válido).
const ANY_OPTIONAL = hasAnyTool(TOOLS);
const CONTACT_EMAIL = COMPANY.privacyEmail;

/** Frase do resumo sobre GA4 e Meta Pixel, com o estado real de cada um. */
function optionalSummary(): string {
  const on: string[] = [];
  const off: string[] = [];
  (TOOLS.analytics ? on : off).push("Google Analytics");
  (TOOLS.marketing ? on : off).push("Meta Pixel");
  const parts: string[] = [];
  if (on.length) parts.push(`${on.join(" e ")} só ${on.length > 1 ? "são carregados" : "é carregado"} se você autorizar no aviso de privacidade, e cada um tem a sua própria opção.`);
  if (off.length) parts.push(`${off.join(" e ")} não ${off.length > 1 ? "estão ativos" : "está ativo"} no momento; se ${off.length > 1 ? "forem ativados" : "for ativado"}, o aviso pedirá a sua autorização antes.`);
  return parts.join(" ");
}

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
  const toolList = tools(TOOLS);
  const storage = storageItems(TOOLS);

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
            Vigente a partir de: {CONFIG.effectiveDate ?? <Pending>{PENDING.vigencia}</Pending>}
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
              <li>{optionalSummary()}</li>
              <li>
                Quando você escolhe falar conosco pelo WhatsApp ou por e-mail, usamos o que você enviar só para
                responder.
              </li>
            </ul>
          </Section>

          <Section id="controlador">
            <p>
              O controlador dos dados tratados neste site é {COMPANY.legalName}, nome fantasia {COMPANY.tradeName},
              {" "}{COMPANY.legalForm}, inscrito no CNPJ sob o nº {COMPANY.cnpj}, em {COMPANY.city}.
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
                <dt>Canal de privacidade</dt>
                <dd>
                  <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>: dúvidas sobre esta política e pedidos para
                  exercer os seus direitos.
                </dd>
              </div>
            </dl>
            <p>
              A DaBi Tech ainda não indicou um encarregado pelo tratamento de dados (LGPD, art. 41). O enquadramento como
              agente de tratamento de pequeno porte, previsto na Resolução CD/ANPD nº 2/2022, está em revisão jurídica;
              enquanto isso, o canal acima recebe as comunicações dos titulares.
            </p>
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
              passam a ser tratados também pelo WhatsApp (WhatsApp LLC, no Brasil), segundo a política dele, e chegam à
              DaBi Tech para que possamos responder. Mensagens por e-mail passam pelo nosso provedor de e-mail,{" "}
              {COMPANY.emailProvider}. Os links para LinkedIn, Instagram, Facebook e para os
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
                              {(item.category === "Medição" ? TOOLS.analytics : TOOLS.marketing)
                                ? "Opcional, com consentimento"
                                : "Opcional, não ativo"}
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
              “Recusar”, “Aceitar” e “Escolher o que permitir”, com o mesmo destaque. Medição (Google Analytics) e
              publicidade (Meta Pixel) são escolhas independentes, e o aviso só mostra as ferramentas ativas. Antes da
              escolha, e depois de uma recusa, nada opcional é carregado: o Google e a Meta não recebem nenhuma
              requisição. Se você autorizar só a publicidade, o navegador baixa o Google Tag Manager, mas nenhuma
              medição do Google Analytics é enviada.
            </p>
            <p>
              Se o seu navegador enviar o sinal Global Privacy Control ou “Não rastrear”, o aviso não é exibido e as
              ferramentas opcionais não são carregadas, a não ser que você abra as preferências e autorize.
            </p>
            <p>
              Você pode mudar ou retirar o consentimento a qualquer momento, com a mesma facilidade com que o deu
              (LGPD, art. 8º, § 5º). Ao retirar uma permissão, a página é recarregada para descarregar as ferramentas.
            </p>
            {ANY_OPTIONAL ? (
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
            <h3>Ferramentas do site</h3>
            <ul>
              <li>
                <strong>Registros de execução da hospedagem (Vercel, plano {COMPANY.hostingPlan}):</strong> ficam
                disponíveis por 1 hora, segundo a documentação da Vercel. Dados técnicos de acesso que a própria Vercel
                trata como controladora seguem a política de privacidade dela, que não informa um prazo fixo.
              </li>
              <li>
                <strong>Vercel Web Analytics:</strong> o código que reconhece o visitante é descartado em 24 horas. No
                plano {COMPANY.hostingPlan}, os relatórios agregados ficam disponíveis por 1 mês; a Vercel informa que
                pode guardar os dados por mais tempo e não divulga esse prazo.
              </li>
              <li>
                <strong>Sentry (plano {COMPANY.sentryPlan}):</strong> os erros ficam disponíveis para consulta por 30
                dias. O Sentry informa que guarda os dados durante o contrato, até a exclusão, sem prazo fixo publicado.
              </li>
              {TOOLS.analytics ? (
                <li>
                  <strong>Google Analytics 4:</strong>{" "}
                  {CONFIG.ga4EventRetention && CONFIG.ga4UserRetention ? (
                    <>
                      dados no nível de evento ficam guardados por {CONFIG.ga4EventRetention} e dados no nível de
                      usuário por {CONFIG.ga4UserRetention}
                      {CONFIG.ga4ResetOnNewActivity === false
                        ? "; o prazo não é renovado quando você volta ao site"
                        : ""}
                    </>
                  ) : (
                    <Pending>{PENDING.retencaoGa4}</Pending>
                  )}
                  . Os relatórios agregados não dependem desse prazo, segundo o Google.
                </li>
              ) : null}
              <li>
                <strong>Escolha de privacidade:</strong> fica só no seu navegador, até você apagá-la.
              </li>
            </ul>

            <h3>Contatos e relação comercial</h3>
            <p>
              Valem para conversas pelo WhatsApp, e-mails, registros internos de atendimento e suas exportações. São
              prazos máximos definidos pela DaBi Tech, não mínimos legais:
            </p>
            <ul>
              {CONTACT_RETENTION.map((item) => (
                <li key={item.what}>
                  <strong>{item.what}:</strong> {item.how}
                </li>
              ))}
            </ul>
            <p>
              O prazo conta da última interação comercial relevante; abrir ou consultar um registro não o renova. A
              eliminação nas conversas do WhatsApp e na caixa de e-mail é feita manualmente pela DaBi Tech, porque não há
              integração que apague automaticamente nessas ferramentas. Exportações seguem os mesmos prazos. Cópias de
              segurança dos registros internos são cifradas e apagadas pelo próprio ciclo delas, em até 12 meses; um dado
              eliminado pode permanecer nessas cópias até expirarem, sem uso para outra finalidade, e a eliminação é
              aplicada de novo se uma cópia for restaurada.
            </p>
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
                <strong>Google LLC</strong>, somente se o Google Analytics estiver ativo e você autorizar a medição.
              </li>
              <li>
                <strong>Meta Platforms, Inc.</strong>, somente se o Meta Pixel estiver ativo e você autorizar a
                publicidade.
              </li>
              <li>
                <strong>WhatsApp LLC</strong> e <strong>{COMPANY.emailProvider}</strong>, quando você decide nos
                contatar por eles.
              </li>
            </ul>
            <p>Também podemos compartilhar dados quando a lei ou uma ordem de autoridade competente exigir.</p>
          </Section>

          <Section id="transferencias-internacionais">
            <p>
              Os fornecedores abaixo são estrangeiros e podem tratar dados fora do Brasil. O quadro resume o que cada um
              declara na sua documentação; a adequação desses mecanismos aos arts. 33 a 36 da LGPD e à Resolução CD/ANPD
              nº 19/2024 está <strong>a validar em revisão jurídica</strong>.
            </p>
            <ul>
              <li>
                <strong>Vercel:</strong> principais instalações nos Estados Unidos; a política de privacidade cita
                cláusulas contratuais padrão e o EU-U.S. Data Privacy Framework. O acordo de tratamento de dados da Vercel
                vale para os planos Pro e Enterprise, não para o plano {COMPANY.hostingPlan} usado hoje.
              </li>
              <li>
                <strong>Sentry:</strong> este site envia os erros a servidores nos Estados Unidos; o acordo de tratamento
                de dados do Sentry cita o Data Privacy Framework e cláusulas contratuais padrão.
              </li>
              <li>
                <strong>Zoho Mail:</strong> dados tratados nos Estados Unidos, no Espaço Econômico Europeu e em outros
                países onde a Zoho opera, com contratos de proteção de dados; esta conta usa o data center{" "}
                {CONFIG.zohoDataCenter ?? <Pending>{PENDING.zohoDataCenter}</Pending>}.
              </li>
              <li>
                <strong>WhatsApp:</strong> o aviso de privacidade do WhatsApp para o Brasil cita as cláusulas-padrão
                aprovadas pela ANPD.
              </li>
              {TOOLS.analytics ? (
                <li>
                  <strong>Google:</strong> pode tratar dados em qualquer país onde ele ou seus subcontratados tenham
                  instalações, segundo os termos de tratamento de dados do Google.
                </li>
              ) : null}
              {TOOLS.marketing ? (
                <li>
                  <strong>Meta:</strong> segue a política de privacidade e os termos da Meta para ferramentas de negócios.
                </li>
              ) : null}
            </ul>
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
