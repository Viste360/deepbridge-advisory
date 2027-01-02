import { ArrowDown, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { AutomotiveOpportunities } from "../components/AutomotiveOpportunities";
import { RoleDirectory } from "../components/RoleDirectory";
import { PageMeta } from "../components/SiteShell";
import { ButtonLink, PageHero, ProcessSection, SectionHeading, SplitCta } from "../components/Ui";
import { engagementTopics, expertiseAreas, getExpertise, getSiteContent } from "../content/siteContent";
import { buildServiceSchema } from "../config/structuredData";
import { useLocale } from "../i18n";

export function ExpertisePage() {
  const { locale, t, path } = useLocale();
  const sampleRoles = [["pp-qm", "ewm-tm", "fico", "migration"], ["planning", "planning-ba", "logistics", "supplier"], ["cfo", "coo", "plant", "programme"]];
  const expertise = getExpertise(locale);
  return (
    <>
      <PageMeta path="/expertise" schema={buildServiceSchema(locale)} />
      <PageHero
        photo="assembly"
        eyebrow={t("Expertise", "Leistungen", "Especialidades")}
        title={t("Industrial transformation in practice.", "Industrieprojekte in der Praxis.", "Transformación industrial en la práctica.")}
        intro={t("From SAP rollouts to a change in plant leadership, we agree the work, bring the team together and plan the handover with you.", "Vom SAP-Rollout bis zum Wechsel in der Werksleitung klären wir mit Ihnen den Auftrag, stellen das Team zusammen und planen die Übergabe.", "Desde una implantación de SAP hasta un cambio en la dirección de planta, acordamos el alcance, reunimos al equipo y planificamos la entrega con usted.")}
        aside={<ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>}
      />
      <section className="section expertise-detail-section">
        <div className="shell">
          <nav className="expertise-nav" aria-label={t("Areas of expertise", "Leistungsbereiche", "Especialidades")}>
            {expertise.map((service, index) => (
              <Link to={`#${expertiseAreas[index].id}`} key={service.code}>
                {service.title}<ArrowDown size={18} aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <div className="expertise-detail-list">
            {expertise.map((service, index) => (
              <article className="expertise-detail" id={expertiseAreas[index].id} key={service.code}>
                <div className="expertise-detail-intro">
                  <p className="eyebrow">{service.code}</p>
                  <h2>{service.title}</h2>
                  <p>{service.summary}</p>
                  <ul className="plain-list">{service.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
                  <h3 className="request-profile">{t("Discuss your transformation", "Transformation besprechen", "Hablemos de su transformación")}</h3>
                  <div className="featured-roles">
                    {sampleRoles[index].map(id => (
                      <Link key={id} to={path(`/contact?type=client&role=${id}#contact-form`)}>
                        {engagementTopics.get(id)![locale]} <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="expertise-detail-body">
                  <div><h3>{t("Typical situation", "Typische Ausgangssituation", "Situación habitual")}</h3><p>{service.situation}</p></div>
                  <div><h3>{t("How we can help", "Wie wir unterstützen können", "Cómo podemos ayudar")}</h3><p>{service.assignment}</p></div>
                  <div><h3>{t("Possible deliverables", "Mögliche Arbeitsergebnisse", "Posibles entregables")}</h3><p>{service.outputs}</p></div>
                  <div><h3>{t("Where we start", "So beginnen wir", "Por dónde empezamos")}</h3><p>{service.start}</p></div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section process-section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("From requirement to handover", "Von der Anforderung bis zur Übergabe", "De la necesidad al traspaso")}
            title={t("One clear approach. Shaped to your assignment.", "Ein klarer Ansatz. Passend zu Ihrem Auftrag.", "Un enfoque claro. Adaptado a su encargo.")}
            text={t("The level of DeepBridge involvement is agreed for each assignment.", "Der Umfang unserer Begleitung wird für jeden Auftrag individuell vereinbart.", "El grado de implicación de DeepBridge se acuerda para cada encargo.")}
          />
          <ProcessSection compact />
          <ButtonLink to="/for-clients" variant="text">{t("How we work", "Unsere Zusammenarbeit", "Cómo trabajamos")}</ButtonLink>
        </div>
      </section>
      <SplitCta />
    </>
  );
}

export function ClientsPage() {
  const { locale, t } = useLocale();
  const { clientInputs, clientServices, engagementModels } = getSiteContent(locale);
  return (
    <>
      <PageMeta path="/for-clients" />
      <PageHero
        photo="finance"
        eyebrow={t("How we work", "Zusammenarbeit", "Cómo trabajamos")}
        title={t("From the first brief to handover.", "Vom ersten Gespräch bis zur Übergabe.", "Desde el inicio hasta la entrega.")}
        intro={t("Start with the change you need on the shop floor or in your business. We agree what success looks like and coordinate the work with your teams.", "Was soll sich im Werk oder im Unternehmen ändern? Wir vereinbaren mit Ihnen, woran Sie den Erfolg erkennen, und koordinieren die Umsetzung mit Ihren Teams.", "Partimos del cambio que necesita en planta o en su empresa. Acordamos cómo medir el resultado y coordinamos el trabajo con sus equipos.")}
        aside={<ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>}
      />
      <section className="section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("The engagement", "Der Auftrag", "La colaboración")}
            title={t("Support that fits the work.", "Unterstützung, die zur Aufgabe passt.", "Apoyo adaptado al trabajo.")}
            text={t("We shape the engagement around what needs to be done, the expertise required and the responsibilities you want DeepBridge to undertake.", "Wir richten die Zusammenarbeit nach den Aufgaben, der benötigten Expertise und den Verantwortlichkeiten aus, die DeepBridge übernehmen soll.", "Definimos la colaboración en función del trabajo necesario, la experiencia requerida y las responsabilidades que desea que asuma DeepBridge.")}
          />
          <div className="engagement-grid">
            {engagementModels.map((model) => <article key={model.number}><span className="step-number">{model.number}</span><h3>{model.title}</h3><p>{model.text}</p></article>)}
          </div>
          <p className="section-note">{t("Scope, engagement arrangements and the level of DeepBridge involvement are agreed for each assignment.", "Leistungsumfang, vertragliche Rahmenbedingungen und der Umfang unserer Begleitung werden für jeden Auftrag individuell vereinbart.", "El alcance, las condiciones de colaboración y el grado de implicación de DeepBridge se acuerdan para cada encargo.")}</p>
        </div>
      </section>
      <section className="section process-section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("From first conversation to handover", "Vom ersten Gespräch bis zur Übergabe", "Del primer contacto al traspaso")}
            title={t("Five steps. Continued involvement.", "Fünf Schritte. Kontinuierliche Begleitung.", "Cinco pasos. Implicación continua.")}
          />
          <ProcessSection />
        </div>
      </section>
      <section className="section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("Delivery coordination", "Begleitung der Umsetzung", "Coordinación de la ejecución")}
            title={t("Clear responsibilities throughout the assignment.", "Klare Verantwortlichkeiten während des gesamten Einsatzes.", "Responsabilidades claras durante todo el encargo.")}
            text={t("Your DeepBridge lead brings plant, finance and technology teams together to review progress, resolve issues and agree the next decision.", "Ihre Projektleitung bei DeepBridge bringt Werk, Finanzbereich und IT zusammen, um Fortschritte zu prüfen, Probleme zu lösen und Entscheidungen zu treffen.", "Su responsable de DeepBridge reúne a los equipos de planta, finanzas y tecnología para revisar el avance, resolver incidencias y tomar decisiones.")}
          />
          <div className="service-grid">
            {clientServices.map((service, index) => <article key={service.title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{service.title}</h3><p>{service.text}</p></article>)}
          </div>
        </div>
      </section>
      <section className="section brief-section">
        <div className="shell brief-grid">
          <div>
            <p className="eyebrow">{t("A useful starting brief", "Ein guter Ausgangspunkt", "Un buen punto de partida")}</p>
            <h2>{t("What we need to understand", "Was wir verstehen möchten", "Qué necesitamos comprender")}</h2>
            <p>{t("You do not need a finished specification. Share the context you have, and we will help clarify the assignment and next step.", "Sie brauchen noch keine fertige Leistungsbeschreibung. Schildern Sie uns den aktuellen Stand. Gemeinsam klären wir den Auftrag und den nächsten Schritt.", "No necesita una especificación definitiva. Comparta el contexto disponible y le ayudaremos a concretar el encargo y el siguiente paso.")}</p>
          </div>
          <ul className="numbered-list">{clientInputs.map((item, index) => <li key={item}><span>{String(index + 1).padStart(2, "0")}</span>{item}</li>)}</ul>
        </div>
      </section>
      <section className="single-cta">
        <div className="shell">
          <p className="eyebrow">{t("Start with the assignment", "Beginnen wir mit der Aufgabe", "Empecemos por el encargo")}</p>
          <h2>{t("What does your project need next?", "Was braucht Ihr Projekt als Nächstes?", "¿Qué necesita su proyecto ahora?")}</h2>
          <p>{t("Tell us about the assignment, the operating challenge and the expertise you need. We will help clarify the next step.", "Beschreiben Sie uns die Aufgabe, die operative Herausforderung und die benötigte Expertise. Gemeinsam klären wir den nächsten Schritt.", "Cuéntenos en qué consiste el encargo, cuál es el reto operativo y qué experiencia necesita. Le ayudaremos a concretar el siguiente paso.")}</p>
          <ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>
        </div>
      </section>
    </>
  );
}

export function ConsultantsPage() {
  const { locale, t } = useLocale();
  const { consultantExpectations, consultantJourney } = getSiteContent(locale);
  return (
    <>
      <PageMeta path="/for-consultants" />
      <PageHero
        photo="workshop"
        eyebrow={t("Consulting partners", "Beratungspartner", "Consultores asociados")}
        title={t("Become a consulting partner.", "Beratungspartner werden.", "Colabore con DeepBridge.")}
        intro={t("We work with independent consultants and consulting firms. You contract and invoice through your own business for a defined part of a client programme.", "Wir arbeiten mit selbstständigen Beraterinnen und Beratern sowie Beratungsunternehmen. Sie schließen den Vertrag im eigenen Namen oder über Ihr Unternehmen und rechnen vereinbarte Leistungen selbst ab.", "Colaboramos con profesionales autónomos y empresas de consultoría. Contrata y factura por cuenta propia o a través de su empresa por una parte definida del proyecto.")}
        aside={<ButtonLink to="#roles">{t("Explore specialisms", "Fachgebiete ansehen", "Ver especialidades")}</ButtonLink>}
      />
      <RoleDirectory />
      <section className="section">
        <div className="shell consultant-grid">
          <div>
            <p className="eyebrow">{t("What to expect", "Was Sie erwarten können", "Qué puede esperar")}</p>
            <h2>{t("Before a project starts", "Vor dem Projektstart", "Antes de empezar")}</h2>
            <p>{t("We agree the scope, fees, deliverables and handover with your business. You arrange and maintain your own professional indemnity and public liability insurance. DeepBridge does not provide this cover.", "Wir vereinbaren mit Ihnen Leistungsumfang, Honorar, Ergebnisse und Übergabe. Sie sorgen selbst für eine gültige Berufshaftpflicht- und Betriebshaftpflichtversicherung. DeepBridge stellt diesen Versicherungsschutz nicht bereit.", "Acordamos el alcance, los honorarios, los entregables y el traspaso. Usted contrata y mantiene sus propios seguros de responsabilidad civil profesional y de explotación. DeepBridge no proporciona estas coberturas.")}</p>
          </div>
          <ul className="expectation-list">{consultantExpectations.map((item) => <li key={item}><span aria-hidden="true">—</span>{item}</li>)}</ul>
        </div>
      </section>
      <section className="section consultant-journey-section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("How the relationship works", "So arbeiten wir zusammen", "Cómo se desarrolla la colaboración")}
            title={t("From introduction to assignment and handover.", "Von der Vorstellung bis zum Einsatz und zur Übergabe.", "De la presentación al encargo y al traspaso.")}
            text={t("We keep the context, expectations and communication clear at each stage.", "In jeder Phase achten wir auf einen klaren Kontext, abgestimmte Erwartungen und direkte Kommunikation.", "Mantenemos claros el contexto, las expectativas y la comunicación en cada etapa.")}
          />
          <ol className="consultant-journey-grid">{consultantJourney.map((step, index) => <li key={step.title}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>
        </div>
      </section>
      <section className="single-cta">
        <div className="shell">
          <p className="eyebrow">{t("Your next assignment", "Ihr nächster Einsatz", "Su próximo encargo")}</p>
          <h2>{t("Let us know where you can contribute.", "Zeigen Sie uns, wo Sie unterstützen können.", "Cuéntenos dónde puede aportar.")}</h2>
          <p>{t("Show us what your business delivers. Include an example of a change you helped a client sustain, your working languages and your availability.", "Zeigen Sie uns, was Ihre Beratung leistet. Beschreiben Sie eine Veränderung, die ein Kunde dauerhaft übernommen hat, sowie Ihre Arbeitssprachen und Verfügbarkeit.", "Cuéntenos qué aporta su consultoría. Describa un cambio que un cliente mantuvo en el tiempo e indique sus idiomas y disponibilidad.")}</p>
          <div className="hero-actions">
            <ButtonLink to="/contact?type=consultant#contact-form">{t("Introduce your consultancy", "Beratung vorstellen", "Presente su consultoría")}</ButtonLink>
            <ButtonLink to="/opportunities" variant="text">{t("Explore the automotive programme", "Automobilprojekt ansehen", "Ver el programa de automoción")}</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

export function AboutPage() {
  const { locale, t, path } = useLocale();
  const { principles, operatingRegions } = getSiteContent(locale);
  return (
    <>
      <PageMeta path="/about" />
      <PageHero
        photo="hamburg"
        eyebrow={t("About DeepBridge", "Über DeepBridge", "Quiénes somos")}
        title={t("Industrial advisory across Europe.", "Industrieberatung in Europa.", "Consultoría industrial en Europa.")}
        intro={t("We work alongside plant, finance and technology teams to change how industrial businesses plan, produce and deliver.", "Wir arbeiten mit Werken, Finanzabteilungen und IT-Teams daran, wie Industrieunternehmen planen, fertigen und liefern.", "Trabajamos con los equipos de planta, finanzas y tecnología para mejorar la planificación, la producción y las entregas.")}
        aside={<ButtonLink to="/contact?type=client#contact-form">{t("Start a conversation", "Gespräch beginnen", "Iniciemos una conversación")}</ButtonLink>}
      />
      <section className="section story-section">
        <div className="shell story-grid">
          <p className="eyebrow">{t("Our approach", "Unser Ansatz", "Nuestro enfoque")}</p>
          <div>
            <p className="story-lead">{t("We work with organisations navigating transformation, operational pressure and temporary leadership needs.", "Wir unterstützen Unternehmen in Transformationsphasen, bei operativen Herausforderungen und bei temporärem Führungsbedarf.", "Trabajamos con organizaciones que afrontan procesos de transformación, presión operativa y necesidades temporales de dirección.")}</p>
            <p>{t("Our first step is to agree what needs to change and how the client will measure it. We bring the right disciplines into one project team and stay through implementation and handover.", "Zuerst klären wir mit dem Kunden, was sich ändern soll und wie sich die Wirkung messen lässt. Wir bündeln die nötigen Fachgebiete in einem Projektteam und begleiten die Umsetzung bis zur Übergabe.", "Primero acordamos con el cliente qué debe cambiar y cómo medirlo. Reunimos las especialidades necesarias en un equipo de proyecto y acompañamos la implantación hasta el traspaso.")}</p>
            <p>{t("Our European focus centres on London, Munich and Madrid, with particular attention to industrial programmes in Germany.", "Unser europäischer Fokus liegt auf London, München und Madrid, mit besonderem Augenmerk auf Industrieprojekte in Deutschland.", "Nuestro enfoque europeo se centra en Londres, Múnich y Madrid, con especial atención a los proyectos industriales en Alemania.")}</p>
          </div>
        </div>
      </section>
      <section className="section principles-section">
        <div className="shell">
          <SectionHeading eyebrow={t("Our principles", "Unsere Grundsätze", "Nuestros principios")} title={t("How we choose to work", "Wie wir zusammenarbeiten", "Nuestra forma de trabajar")} text={t("Clear responsibilities and direct relationships guide the work.", "Klare Verantwortlichkeiten und direkte Zusammenarbeit prägen unseren Ansatz.", "Las responsabilidades claras y las relaciones directas guían nuestro trabajo.")} />
          <div className="principles-grid">{principles.map((principle, index) => <article key={principle.title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{principle.title}</h3><p>{principle.text}</p></article>)}</div>
        </div>
      </section>
      <section className="section">
        <div className="shell editorial-grid">
          <p className="eyebrow">{t("Our project teams", "Unsere Projektteams", "Nuestros equipos de proyecto")}</p>
          <div>
            <h2>{t("One plant, several disciplines.", "Ein Werk, mehrere Fachgebiete.", "Una planta, varias especialidades.")}</h2>
            <p>{t("A planning issue rarely stops at the planning desk. A change to an SAP production order can affect picking in the warehouse, quality checks and the figures finance reports at month end.", "Ein Planungsproblem betrifft selten nur die Disposition. Eine Änderung am SAP-Fertigungsauftrag kann sich auf die Kommissionierung, die Qualitätsprüfung und den Monatsabschluss auswirken.", "Un problema de planificación rara vez se queda en ese departamento. Un cambio en una orden de SAP puede afectar a la preparación en almacén, al control de calidad y al cierre mensual.")}</p>
            <p>{t("DeepBridge coordinates the work with the client. Independent consultants and consulting firms take on defined parts of the programme and see them through to handover.", "DeepBridge koordiniert die Arbeit mit dem Kunden. Selbstständige und Beratungsunternehmen übernehmen klar abgegrenzte Arbeitspakete bis zur Übergabe.", "DeepBridge coordina el trabajo con el cliente. Los profesionales autónomos y las consultoras se responsabilizan de partes definidas del programa hasta el traspaso.")}</p>
            <ButtonLink to="/for-consultants" variant="text">{t("Consulting partners", "Beratungspartner", "Consultores asociados")}</ButtonLink>
          </div>
        </div>
      </section>
      <section className="section international-section">
        <div className="shell">
          <SectionHeading
            eyebrow={t("European focus", "Europäischer Fokus", "Enfoque europeo")}
            title={t("London · Munich · Madrid", "London · München · Madrid", "Londres · Múnich · Madrid")}
            text={t("We focus on industrial transformation and project delivery in Europe, particularly in Germany.", "Unser Schwerpunkt liegt auf industrieller Transformation und Projektumsetzung in Europa, insbesondere in Deutschland.", "Nos centramos en la transformación industrial y la ejecución de proyectos en Europa, con especial atención a Alemania.")}
          />
          <div className="region-grid" aria-label={t("DeepBridge European focus", "Europäischer Fokus von DeepBridge", "Enfoque europeo de DeepBridge")}>{operatingRegions.map((region, index) => <article key={region.name}><span>{String(index + 1).padStart(2, "0")}</span><h3>{region.name}</h3><p>{region.detail}</p></article>)}</div>
          <div className="international-note">
            <p>{t("These cities describe our strategic focus. Engagement locations and working arrangements are confirmed for each project.", "Diese Städte beschreiben unseren strategischen Fokus. Einsatzorte und Arbeitsmodelle werden für jedes Projekt abgestimmt.", "Estas ciudades describen nuestro enfoque estratégico. Los lugares de prestación del servicio y las condiciones de trabajo se confirman para cada proyecto.")}</p>
            <p>{t("Beyond this European focus, our wider network can inform discussions involving Austria, Switzerland, the United States, Central America and South America. Relevant local expertise and availability are assessed for each requirement.", "Über diesen europäischen Schwerpunkt hinaus kann unser weiteres Netzwerk Gespräche mit Bezug zu Österreich, der Schweiz, den USA, Mittelamerika und Südamerika unterstützen. Passende regionale Expertise und Verfügbarkeit werden für jede Anforderung geprüft.", "Más allá de este enfoque europeo, nuestra red puede contribuir a conversaciones relacionadas con Austria, Suiza, Estados Unidos, Centroamérica y Sudamérica. La experiencia local pertinente y la disponibilidad se valoran para cada necesidad.")}</p>
            <Link className="text-link" to={path("/legal")}>{t("Company and legal information", "Unternehmensangaben und Impressum", "Información societaria y legal")}<ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <SplitCta />
    </>
  );
}

export function OpportunitiesPage() {
  const { locale } = useLocale();
  return (
    <>
      <PageMeta path="/opportunities" />
      <AutomotiveOpportunities locale={locale} />
    </>
  );
}

export function NotFoundPage() {
  const { t } = useLocale();
  return (
    <>
      <PageMeta path="/404" />
      <section className="not-found"><div className="shell">
        <p className="eyebrow">{t("404 · Page not found", "404 · Seite nicht gefunden", "404 · Página no encontrada")}</p>
        <h1>{t("We could not find this page.", "Diese Seite konnten wir nicht finden.", "No hemos encontrado esta página.")}</h1>
        <p>{t("The page may have moved. Return home or go directly to the contact page.", "Die Seite wurde möglicherweise verschoben. Gehen Sie zur Startseite oder direkt zur Kontaktseite.", "Es posible que la página se haya movido. Vuelva al inicio o acceda directamente a la página de contacto.")}</p>
        <div className="hero-actions"><ButtonLink to="/">{t("Return home", "Zur Startseite", "Volver al inicio")}</ButtonLink><ButtonLink to="/contact" variant="secondary">{t("Contact DeepBridge", "DeepBridge kontaktieren", "Contactar con DeepBridge")}</ButtonLink></div>
      </div></section>
    </>
  );
}
