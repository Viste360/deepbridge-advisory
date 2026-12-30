import { Plus } from "lucide-react";
import { NetworkInvitation } from "../components/RoleDirectory";
import { HomeHero } from "../components/HomeHero";
import { ProjectExperience } from "../components/ProjectExperience";
import { PageMeta } from "../components/SiteShell";
import { ButtonLink, ExpertiseGrid, SectionHeading } from "../components/Ui";
import { buildHomeSchema } from "../config/structuredData";
import { getProcessSteps, getSiteContent } from "../content/siteContent";
import { useLocale } from "../i18n";

function HowWeWork() {
  const { locale, t } = useLocale();
  return (
    <section className="section how-section">
      <div className="shell how-layout">
        <div>
          <SectionHeading
            eyebrow={t("How we work", "Zusammenarbeit", "Cómo trabajamos")}
            title={t("One point of contact from brief to handover.", "Ein Ansprechpartner von der Planung bis zur Übergabe.", "Un interlocutor desde el inicio hasta el traspaso.")}
            text={t(
              "Together we agree what your project needs and who is responsible for each decision. Your DeepBridge contact coordinates progress reviews, changes and handover with your team.",
              "Gemeinsam klären wir, was Ihr Projekt braucht und wer welche Entscheidungen trifft. Ihr Ansprechpartner bei DeepBridge stimmt Fortschrittsgespräche, Änderungen und die Übergabe mit Ihrem Team ab.",
              "Acordamos con usted qué necesita su proyecto y quién toma cada decisión. Su interlocutor en DeepBridge coordina con su equipo las revisiones de avance, los cambios y el traspaso.",
            )}
          />
          <ButtonLink to="/for-clients" variant="text">{t("Our approach", "Unser Ansatz", "Nuestro enfoque")}</ButtonLink>
        </div>
        <div className="process-steps">
          {getProcessSteps(locale).map((step, index) => (
            <details key={step.number} name="process-step" open={index === 0}>
              <summary>
                <span>{step.number}</span>
                {step.title}
                <Plus size={22} aria-hidden="true" />
              </summary>
              <p>{step.text}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function EuropeanFocus() {
  const { locale, t } = useLocale();
  return (
    <section className="section european-section">
      <div className="shell">
        <div className="section-heading-row">
          <SectionHeading
            eyebrow={t("European focus", "Europäischer Fokus", "Enfoque europeo")}
            title={t("Working across borders", "Länderübergreifende Projekte", "Proyectos sin fronteras")}
            text={t(
              "We focus on the UK, Germany and Spain, particularly on German industrial projects. For each assignment, we agree the working language, location and travel requirements.",
              "Wir konzentrieren uns auf Großbritannien, Deutschland und Spanien, insbesondere auf Industrieprojekte in Deutschland. Arbeitssprache, Einsatzort und Reisebedarf stimmen wir für jedes Projekt ab.",
              "Nos centramos en el Reino Unido, Alemania y España, con especial atención a los proyectos industriales en Alemania. Acordamos el idioma, la ubicación y los desplazamientos para cada proyecto.",
            )}
          />
          <ButtonLink to="/about" variant="text">{t("About DeepBridge", "Über DeepBridge", "Quiénes somos")}</ButtonLink>
        </div>
        <div className="focus-cities">
          {getSiteContent(locale).operatingRegions.map(({ city, name, detail }) => (
            <article key={city}>
              <img src={`/images/cities/${city}.svg`} alt="" loading="lazy" width={360} height={104} />
              <h3>{name}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { locale, t } = useLocale();
  return (
    <>
      <PageMeta path="/" schema={buildHomeSchema(locale)} />
      <HomeHero />

      <section className="section expertise-section" id="expertise">
        <div className="shell">
          <div className="section-heading-row">
            <SectionHeading
              eyebrow={t("What we do", "Was wir tun", "Qué hacemos")}
              title={t("Our expertise", "Unsere Leistungen", "Nuestras especialidades")}
            />
            <ButtonLink to="/expertise" variant="text">{t("View all services", "Alle Leistungen", "Ver todos los servicios")}</ButtonLink>
          </div>
          <ExpertiseGrid />
        </div>
      </section>

      <HowWeWork />
      <ProjectExperience />
      <NetworkInvitation />
      <EuropeanFocus />

      <section className="final-cta">
        <div className="shell final-cta-grid">
          <h2>{t("What does your project need next?", "Was braucht Ihr Projekt als Nächstes?", "¿Qué necesita su proyecto ahora?")}</h2>
          <ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>
        </div>
      </section>
    </>
  );
}
