import { ArrowRight } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { PageMeta } from "../components/SiteShell";
import { ButtonLink, PageHero } from "../components/Ui";
import { buildArticleSchema, buildInsightsSchema } from "../config/structuredData";
import { getInsight, getInsights, type Insight } from "../content/insights";
import { useLocale, type Locale } from "../i18n";

function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : locale === "es" ? "es-ES" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

const insightImages: Record<string, string> = {
  "defining-transformation-consultant-requirement": "finance",
  "when-sap-programme-needs-independent-specialist-support": "assembly",
  "building-cross-border-transformation-teams-uk-europe": "hamburg",
};

function InsightCard({ insight }: { insight: Insight }) {
  const { path, t } = useLocale();
  const image = insightImages[insight.slug];
  return (
    <article className="insight-card">
      {image && (
        <div className="insight-photo">
          <img src={`/images/transformation/${image}.webp`} alt="" loading="lazy" />
        </div>
      )}
      <div className="insight-card-meta">
        <span className="insight-category">{insight.eyebrow}</span>
        <span>{insight.readingTime}</span>
      </div>
      <h2>{insight.title}</h2>
      <p>{insight.description}</p>
      <Link className="text-link" to={path(`/insights/${insight.slug}`)}>
        {t("Read the insight", "Beitrag lesen", "Leer el artículo")}
        <span className="visually-hidden"> {insight.title}</span>
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </article>
  );
}

export function InsightsPage() {
  const { locale, t } = useLocale();
  const insights = getInsights(locale);
  return (
    <>
      <PageMeta path="/insights" schema={buildInsightsSchema(insights, locale)} />
      <PageHero
        eyebrow={t("DeepBridge insights", "DeepBridge Einblicke", "Perspectivas de DeepBridge")}
        title={t("Guides for project leaders", "Leitfäden für Projektleiter", "Guías para responsables de proyectos")}
        intro={t("How to define an assignment, bring in SAP expertise and build a team across borders.", "Wie Sie Aufträge definieren, SAP-Expertise einbinden und internationale Teams zusammenstellen.", "Cómo definir un encargo, incorporar conocimientos de SAP y formar un equipo internacional.")}
      />
      <section className="section insights-list-section" aria-label={t("Latest insights", "Aktuelle Einblicke", "Últimas perspectivas")}>
        <div className="shell insights-grid">
          {insights.map((insight) => <InsightCard key={insight.slug} insight={insight} />)}
        </div>
      </section>
      <section className="single-cta">
        <div className="shell">
          <p className="eyebrow">{t("A specific delivery question?", "Eine konkrete Frage zur Umsetzung?", "¿Una pregunta concreta sobre la ejecución?")}</p>
          <h2>{t("Bring us the programme context.", "Sprechen wir über Ihr Programm.", "Hablemos del contexto de su programa.")}</h2>
          <p>{t("Tell us the assignment, workstream, location and timing. We will help clarify the expertise and coordination your project needs.", "Beschreiben Sie uns die Aufgabe, das Teilprojekt, den Einsatzort und die Zeitplanung. Gemeinsam klären wir, welche Expertise und Koordination Ihr Projekt braucht.", "Cuéntenos el encargo, la línea de trabajo, la ubicación y los plazos. Le ayudaremos a concretar la experiencia y la coordinación que necesita su proyecto.")}</p>
          <ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>
        </div>
      </section>
    </>
  );
}

export function InsightArticlePage() {
  const { slug } = useParams();
  const { locale, path, t } = useLocale();
  const insight = slug ? getInsight(slug, locale) : undefined;

  if (!insight) return <Navigate to={path("/404")} replace />;

  return (
    <>
      <PageMeta path={`/insights/${insight.slug}`} schema={buildArticleSchema(insight, locale)} />
      <article className="insight-article">
        <header className="insight-article-hero">
          <div className="shell article-hero-grid">
            <div>
              <nav className="breadcrumb" aria-label={t("Breadcrumb", "Brotkrumennavigation", "Ruta de navegación")}>
                <Link to={path("/")}>{t("Home", "Startseite", "Inicio")}</Link>
                <span aria-hidden="true">/</span>
                <Link to={path("/insights")}>{t("Insights", "Einblicke", "Perspectivas")}</Link>
              </nav>
              <p className="eyebrow">{insight.eyebrow}</p>
              <h1>{insight.title}</h1>
            </div>
            <div className="article-summary">
              <p>{insight.introduction}</p>
              <div>
                <span>{insight.readingTime}</span>
                <time dateTime={insight.updated}>{t("Updated", "Aktualisiert am", "Actualizado el")} {formatDate(insight.updated, locale)}</time>
              </div>
            </div>
          </div>
        </header>
        <div className="shell article-layout">
          <section className="article-key-points" aria-labelledby="key-points-title">
            <p className="eyebrow" id="key-points-title">{t("In brief", "Auf einen Blick", "En pocas palabras")}</p>
            <ul>{insight.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
          </section>
          <div className="article-body">
            {insight.sections.map((section) => (
              <section key={section.heading}>
                <h2>{section.heading}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.checklist && (
                  <div className="article-checklist">
                    <h3>{t("A practical briefing checklist", "Eine praktische Checkliste für Ihr Briefing", "Lista práctica para definir el encargo")}</h3>
                    <ul>{section.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
                  </div>
                )}
              </section>
            ))}
            <div className="article-note" role="note">
              <p>{t("This article provides general information, not legal, tax, immigration or employment-status advice. Assignment-specific questions should be reviewed by appropriately qualified advisers.", "Dieser Beitrag enthält allgemeine Informationen und stellt keine Rechts-, Steuer-, Migrations- oder Statusberatung dar. Fragen zu einem konkreten Einsatz sollten mit entsprechend qualifizierten Beratern geprüft werden.", "Este artículo ofrece información general, no asesoramiento jurídico, fiscal, migratorio ni sobre la situación laboral. Las cuestiones relativas a un encargo concreto deben revisarse con asesores debidamente cualificados.")}</p>
            </div>
          </div>
        </div>
      </article>
      <section className="article-next">
        <div className="shell article-next-grid">
          <div>
            <p className="eyebrow">{t("Continue the conversation", "Lassen Sie uns weiterdenken", "Continuemos la conversación")}</p>
            <h2>{t("Apply the framework to your programme.", "Übertragen Sie diese Ansätze auf Ihr Programm.", "Aplique estas ideas a su programa.")}</h2>
          </div>
          <ButtonLink to="/contact?type=client#contact-form">{t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto")}</ButtonLink>
        </div>
      </section>
    </>
  );
}
