import { useState } from "react";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { getSiteContent } from "../content/siteContent";
import { useLocale } from "../i18n";
import { ButtonLink } from "./Ui";

export function HomeHero() {
  const { locale, t } = useLocale();
  const [index, setIndex] = useState(0);
  const { operatingRegions } = getSiteContent(locale);
  const discuss = t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto");
  const projectForm = "/contact?type=client#contact-form";
  const slides = [
    {
      image: "crossing",
      label: t("Transformation & project delivery", "Transformation & Projektumsetzung", "Transformación y proyectos"),
      title: t("Industrial transformation.", "Industrieller Wandel.", "Transformación industrial."),
      emphasis: t("Delivered together.", "Gemeinsam umgesetzt.", "En equipo."),
      intro: t("We work with manufacturers across Europe to roll out SAP S/4HANA, improve production planning and keep materials moving.", "Wir führen mit europäischen Herstellern SAP S/4HANA ein, verbessern die Produktionsplanung und sichern den Materialfluss.", "Trabajamos con fabricantes europeos para implantar SAP S/4HANA, mejorar la planificación y asegurar el flujo de materiales."),
      primary: { to: projectForm, label: discuss },
      secondary: { to: "/for-clients", label: t("How we work", "Unser Vorgehen", "Cómo trabajamos") },
    },
    {
      image: "terminal",
      label: t("For organisations", "Für Unternehmen", "Para empresas"),
      title: t("From the first brief", "Vom ersten Gespräch", "Desde el inicio"),
      emphasis: t("to handover.", "bis zur Übergabe.", "hasta la entrega."),
      intro: t("We agree the outcomes with your team, bring the right disciplines together and coordinate delivery through to handover.", "Wir vereinbaren mit Ihrem Team die Ziele, bündeln die nötigen Fachbereiche und koordinieren die Umsetzung bis zur Übergabe.", "Acordamos los resultados con su equipo, reunimos las especialidades necesarias y coordinamos el proyecto hasta la entrega."),
      primary: { to: "/for-clients", label: t("How we work", "Zusammenarbeit", "Cómo trabajamos") },
      secondary: { to: projectForm, label: discuss },
    },
    {
      image: "workshop",
      label: t("Consulting partners", "Beratungspartner", "Consultores asociados"),
      title: t("Work with us", "Zusammenarbeit", "Colabore con nosotros"),
      emphasis: t("on industrial projects.", "für Industrieprojekte.", "en proyectos industriales."),
      intro: t("Independent consultants and consulting firms deliver defined parts of our transformation programmes alongside client teams.", "Selbstständige Berater und Beratungsunternehmen übernehmen klar definierte Arbeitspakete gemeinsam mit den Teams unserer Kunden.", "Profesionales autónomos y empresas de consultoría desarrollan partes concretas de cada proyecto junto con el equipo del cliente."),
      primary: { to: "/contact?type=consultant#contact-form", label: t("Introduce your consultancy", "Beratung vorstellen", "Presente su consultoría") },
      secondary: { to: "/for-consultants", label: t("Consulting partners", "Beratungspartner", "Consultores asociados") },
    },
  ];
  return (
    <section className="home-hero" aria-label="DeepBridge Advisory" aria-roledescription={t("carousel", "Karussell", "carrusel")}>
      <div className="hero-images" aria-hidden="true">
        {slides.map(({ image }, i) => (
          <img
            key={image}
            className={index === i ? "is-current" : undefined}
            src={`/images/transformation/${image}.webp`}
            alt=""
            fetchPriority={i === 0 ? "high" : "low"}
          />
        ))}
      </div>
      <div className="shell hero-layout">
        <div id="hero-slides" className="hero-copy" aria-live="polite" aria-atomic="true">
          {/* Overlap the slides so longer translations never move the controls. */}
          {slides.map((slide, i) => {
            const active = i === index;
            const Heading = active ? "h1" : "div";
            return (
              <div key={slide.image} inert={!active} role="group"
                aria-roledescription={t("slide", "Folie", "diapositiva")} aria-label={`${i + 1} / ${slides.length}`}>
                <p className="eyebrow">{slide.label}</p>
                <Heading className="hero-title">{slide.title} <em>{slide.emphasis}</em></Heading>
                <p className="hero-intro">{slide.intro}</p>
                <div className="hero-actions">
                  <ButtonLink to={slide.primary.to}>{slide.primary.label}</ButtonLink>
                  <ButtonLink to={slide.secondary.to} variant="secondary">{slide.secondary.label}</ButtonLink>
                </div>
              </div>
            );
          })}
        </div>
        <div className="hero-bottom">
          <div className="hero-cities">
            <MapPin size={18} aria-hidden="true" />
            <span className="visually-hidden">{t("European focus", "Europäischer Fokus", "Enfoque europeo")}</span>
            {operatingRegions.map(({ name }) => <span key={name}>{name}</span>)}
          </div>
          <div className="hero-controls">
            <div className="slide-meter" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
              <span><span style={{ transform: `scaleX(${(index + 1) / slides.length})` }} /></span>
              {String(slides.length).padStart(2, "0")}
            </div>
            <button type="button" aria-controls="hero-slides" aria-label={t("Previous slide", "Vorherige Folie", "Diapositiva anterior")}
              onClick={() => setIndex((index + slides.length - 1) % slides.length)}>
              <ArrowLeft aria-hidden="true" size={21} />
            </button>
            <button type="button" aria-controls="hero-slides" aria-label={t("Next slide", "Nächste Folie", "Diapositiva siguiente")}
              onClick={() => setIndex((index + 1) % slides.length)}>
              <ArrowRight aria-hidden="true" size={21} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
