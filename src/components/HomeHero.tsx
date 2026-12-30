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
      title: t("Industrial expertise.", "Erfahrene Experten.", "Experiencia industrial."),
      emphasis: t("Accountable delivery.", "Klare Verantwortung.", "Ejecución responsable."),
      intro: t(
        "We help European manufacturers roll out SAP S/4HANA, keep supply chains moving and bring in interim leaders.",
        "Wir unterstützen Industrieunternehmen in Europa bei der Einführung von SAP S/4HANA, in der Logistik und mit Führungskräften auf Zeit.",
        "Ayudamos a fabricantes europeos a implantar SAP S/4HANA, mantener el suministro e incorporar directivos interinos.",
      ),
      primary: { to: projectForm, label: discuss },
      secondary: { to: "/for-consultants", label: t("Join our network", "Netzwerk beitreten", "Unirse a la red") },
    },
    {
      image: "terminal",
      label: t("For organisations", "Für Unternehmen", "Para empresas"),
      title: t("From the first brief", "Vom ersten Gespräch", "Desde el inicio"),
      emphasis: t("to handover.", "bis zur Übergabe.", "hasta la entrega."),
      intro: t(
        "We define the work with you, find the right specialists and agree who will manage decisions, changes and handover.",
        "Gemeinsam klären wir den Auftrag, finden passende Fachleute und legen fest, wer Entscheidungen, Änderungen und die Übergabe koordiniert.",
        "Definimos el encargo con usted, buscamos a los especialistas adecuados y acordamos quién coordinará las decisiones, los cambios y el traspaso.",
      ),
      primary: { to: "/for-clients", label: t("How we work", "Zusammenarbeit", "Cómo trabajamos") },
      secondary: { to: projectForm, label: discuss },
    },
    {
      image: "workshop",
      label: t("For professionals", "Für Experten", "Para profesionales"),
      title: t("Join our network", "Unser Netzwerk", "Únase a nuestra red"),
      emphasis: t("of specialists.", "für Fachleute.", "de especialistas."),
      intro: t(
        "Share your experience, languages and availability so we can match you with suitable industrial projects.",
        "Teilen Sie uns Ihre Erfahrung, Sprachkenntnisse und Verfügbarkeit mit. So können wir Sie für passende Industrieprojekte berücksichtigen.",
        "Cuéntenos su experiencia, idiomas y disponibilidad para que podamos tenerle en cuenta en proyectos industriales que encajen con su perfil.",
      ),
      primary: { to: "/contact?type=consultant#contact-form", label: t("Share your profile", "Profil vorstellen", "Presente su perfil") },
      secondary: { to: "/for-consultants", label: t("For professionals", "Für Experten", "Para profesionales") },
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
