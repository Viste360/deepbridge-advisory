import { ArrowDown, ArrowUpRight, CalendarDays, MapPin, UsersRound } from "lucide-react";
import { startTransition, useOptimistic } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { opportunities, opportunitiesByRef, selectedOpportunities } from "../../shared/opportunities";
import { ButtonLink } from "./Ui";
import "../styles/opportunities.css";

type Language = "en" | "de";
type Brief = { outcome: string; experience: string };

const briefs: Record<string, Record<Language, Brief>> = {
  planning: {
    en: {
      outcome: "Find out why two orders compete for the same line. Help planners spot capacity constraints before the shift starts.",
      experience: "Leading production planning projects, with hands-on experience of SAP PP/MM, MRP and capacity planning.",
    },
    de: {
      outcome: "Zwei Aufträge konkurrieren um dieselbe Linie. Wie lässt sich dieser Engpass schon vor Schichtbeginn erkennen?",
      experience: "Leitung von Teilprojekten in der Produktionsplanung und Praxis mit SAP PP/MM, MRP und Kapazitätsplanung.",
    },
  },
  quality: {
    en: {
      outcome: "A defect returns after the team closes an 8D report. Trace the cause and verify that the fix holds after the next tool change.",
      experience: "Several years in automotive quality at a manufacturer or supplier are essential, along with SAP QM, IATF 16949 and the Automotive Core Tools.",
    },
    de: {
      outcome: "Der 8D-Bericht ist abgeschlossen, der Fehler tritt wieder auf. Finden Sie die Ursache und prüfen Sie, ob die Maßnahme auch nach dem nächsten Werkzeugwechsel wirkt.",
      experience: "Mehrjährige Erfahrung im Qualitätsmanagement bei einem Autohersteller oder Zulieferer ist erforderlich, ebenso Praxis mit SAP QM, IATF 16949 und den Automotive Core Tools.",
    },
  },
  lean: {
    en: {
      outcome: "Assembly changes the build sequence but the warehouse still uses the old pick list. Redesign the handover and measure whether picking errors fall.",
      experience: "Lean projects in manufacturing, value stream mapping and practical knowledge of at least two relevant SAP modules.",
    },
    de: {
      outcome: "Die Montage ändert die Reihenfolge, im Lager gilt noch die alte Pickliste. Verbessern Sie die Übergabe und prüfen Sie, ob die Fehlerquote sinkt.",
      experience: "Lean-Projekte in der Fertigung, Wertstromanalyse und praktische Kenntnisse in mindestens zwei relevanten SAP-Modulen.",
    },
  },
  pmo: {
    en: {
      outcome: "All six workstreams are on schedule. Can testing start? Identify dependencies, agree who will act and take decisions to the steering committee.",
      experience: "Leading industrial programmes or a PMO, including SAP testing, implementation and reporting to senior management.",
    },
    de: {
      outcome: "Sechs Teilprojekte liegen im Plan. Kann der Test starten? Klären Sie Abhängigkeiten und Zuständigkeiten und bereiten Sie Entscheidungen für den Lenkungskreis vor.",
      experience: "Leitung eines Industrieprogramms oder PMO, Erfahrung mit SAP-Tests und Einführungen sowie Berichterstattung an die Geschäftsleitung.",
    },
  },
  bi: {
    en: {
      outcome: "Two reports show different delivery figures. Trace each calculation to SAP and agree a single definition with the teams using the dashboards.",
      experience: "Analysing SAP data with Power BI, DAX, Power Query and SQL, and validating operational KPIs with business users.",
    },
    de: {
      outcome: "Zwei Berichte zeigen unterschiedliche Werte für die Liefertreue. Verfolgen Sie beide Berechnungen bis zu den SAP-Daten und klären Sie die Definition mit den Fachbereichen.",
      experience: "Analyse von SAP-Daten mit Power BI, DAX, Power Query und SQL sowie Prüfung betrieblicher Kennzahlen mit den Fachbereichen.",
    },
  },
  scm: {
    en: {
      outcome: "The warehouse is full, yet one missing part could stop the line. Work with suppliers and the plant to prevent shortages while keeping stock under control.",
      experience: "Plant logistics, materials planning and shortage management. SAP MM plus at least one of SD, PP, WM or EWM.",
    },
    de: {
      outcome: "Volle Regale, aber ein Teil fehlt am Band. Vermeiden Sie mit Werk und Lieferanten Engpässe und behalten Sie dabei die Bestände im Blick.",
      experience: "Werkslogistik, Disposition und Engpassmanagement. SAP MM und mindestens eines der Module SD, PP, WM oder EWM.",
    },
  },
};

export function AutomotiveOpportunities({ locale }: { locale: Language }) {
  const de = locale === "de";
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const [selected, setSelection] = useOptimistic(selectedOpportunities(params));
  const first = opportunitiesByRef.get(selected[0]);
  const cta = de ? "Interesse anmelden" : "Register your interest";

  function changeSelection(references: string[]) {
    const next = new URLSearchParams(params);
    if (references.length) next.set("assignments", references.join(","));
    else next.delete("assignments");
    // Checkboxes should respond immediately while the router updates the shareable URL.
    startTransition(() => {
      setSelection(references);
      navigate({ search: next.toString(), hash }, { replace: true, state: { preserveScroll: true } });
    });
  }

  return (
    <>
      <section className="page-hero with-photo automotive-hero">
        <img className="page-hero-image" src="/images/transformation/assembly.webp" fetchPriority="high" alt="" />
        <div className="shell">
          <p className="eyebrow">{de ? "Projektmöglichkeiten" : "Consulting opportunities"}</p>
          <h1>{de ? "Transformation" : "Automotive"} <em>{de ? "im Automobilbau" : "transformation"}</em></h1>
          <p className="automotive-intro">{de
            ? "DeepBridge stellt ein sechsköpfiges Beratungsteam für ein geplantes Transformationsprojekt zusammen. Gemeinsam mit den Fachleuten vor Ort prüfen wir, wie Planung, Fertigung, Qualität und Logistik zusammenspielen."
            : "At DeepBridge, we’re bringing together six consultants for a proposed transformation project. We’ll work alongside plant teams to see how planning, production, quality and logistics fit together."}</p>
          <div className="automotive-facts">
            <span><MapPin size={19} aria-hidden="true" />{de ? "Deutschland, überwiegend vor Ort" : "Germany, mainly on site"}</span>
            <span><CalendarDays size={19} aria-hidden="true" />{de ? "Geplanter Start im März 2027" : "Planned start in March 2027"}</span>
            <span><UsersRound size={19} aria-hidden="true" />{de ? "Alle Geschlechter" : "All genders"}</span>
          </div>
          <Link className="button button-primary" to={{ search, hash: "#roles" }}>
            {de ? "Sechs Projektrollen ansehen" : "Explore six project roles"} <ArrowDown size={19} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="automotive-timeline" aria-label={de ? "Geplanter Projektablauf" : "Indicative project timeline"}>
        <div className="shell">
          <div>
            <h2 className="eyebrow">{de ? "01 / Audit" : "01 / Initial audit"}</h2>
            <p>{de
              ? <>In <strong>rund drei Monaten</strong> prüfen wir Abläufe und SAP-Daten und empfehlen, welche Verbesserungen das Werk zuerst angehen sollte.</>
              : <>Over <strong>about three months</strong>, we’ll review processes and SAP data with the teams involved and recommend which improvements to tackle first.</>}</p>
          </div>
          <div>
            <h2 className="eyebrow">{de ? "02 / Mögliche Umsetzung" : "02 / Possible implementation"}</h2>
            <p>{de
              ? <>Je nach Auditergebnis kann die Umsetzung folgen. Dafür rechnen wir mit <strong>mindestens 18 weiteren Monaten</strong>.</>
              : <>If the audit findings support implementation, we expect that phase to take <strong>at least 18 additional months</strong>.</>}</p>
          </div>
          <p className="automotive-note">{de
            ? "Die Zeitangaben gelten für das Projekt. Einzelne Einsätze und deren Dauer vereinbaren wir gesondert."
            : "These estimates cover the programme. We’ll agree individual assignments and their duration separately."}</p>
        </div>
      </section>

      <section className="section automotive-roles" id="roles" aria-labelledby="project-roles-heading">
        <div className="shell">
          <p className="eyebrow">{de ? "Unser Beratungsteam" : "Our consulting team"}</p>
          <h2 id="project-roles-heading">{de ? "Wo möchten Sie mitwirken?" : "Where could you contribute?"}</h2>
          <p className="automotive-guide" id="selection-guide">{de
            ? "Wählen Sie eine oder mehrere Rollen aus. Wir übernehmen Ihre Auswahl ins Kontaktformular. Die Beispiele zeigen, wie Sie im Team mitwirken können."
            : "Select one or more roles. We’ll carry your choices over to the contact form. The examples below show how you could contribute."}</p>
          <div className="automotive-list" role="group" aria-labelledby="project-roles-heading" aria-describedby="selection-guide">
            <div className="automotive-row automotive-labels" aria-hidden="true">
              <span>{de ? "Projektrolle" : "Project role"}</span>
              <span>{de ? "Ihr Beitrag" : "Your contribution"}</span>
              <span>{de ? "Ihre Erfahrung" : "Your experience"}</span>
            </div>
            {opportunities.map(item => {
              const { reference, role } = item;
              const { outcome, experience } = briefs[role][locale];
              const checked = selected.includes(reference);
              return (
                <label key={reference} className="automotive-row automotive-choice">
                  <span className="automotive-title">
                    <input type="checkbox" name="assignments" value={reference} checked={checked}
                      aria-labelledby={reference} aria-describedby={reference + "-work " + reference + "-experience"}
                      onChange={() => changeSelection(checked ? selected.filter(value => value !== reference) : [...selected, reference])} />
                    <span id={reference}><small>{reference}</small>{item[locale]}</span>
                  </span>
                  <span id={reference + "-work"}>{outcome}</span>
                  <span id={reference + "-experience"}><strong>{de ? "Ihre Erfahrung" : "Your experience"}</strong>{experience}</span>
                </label>
              );
            })}
          </div>
          <div className="automotive-selection">
            <p role="status">{de ? `${selected.length} von ${opportunities.length} Rollen ausgewählt` : `${selected.length} of ${opportunities.length} roles selected`}</p>
            {first && <button type="button" className="automotive-clear" onClick={() => changeSelection([])}>{de ? "Auswahl löschen" : "Clear selection"}</button>}
            {first
              ? <ButtonLink to={`/contact?type=consultant&role=${first.role}&assignments=${selected.join(",")}#contact-form`}>{cta}</ButtonLink>
              : <button className="button button-primary" type="button" disabled>{cta}<ArrowUpRight size={19} aria-hidden="true" /></button>}
          </div>
          <div className="automotive-context">
            <div>
              <h3>{de ? "Was alle Rollen verbindet" : "Across all six roles"}</h3>
              <p>{de
                ? "Sie haben bereits Veränderungen in der Industrie umgesetzt, arbeiten mit SAP und sind reisebereit. Erfahrung im Automobilbau ist für das Qualitätsmanagement erforderlich, sonst von Vorteil. Mobiles Arbeiten ist begrenzt und nur nach Absprache möglich."
                : "You’ll need practical SAP skills, experience implementing change in industry and the ability to travel. Automotive experience is essential for quality and preferred elsewhere. Limited remote work is possible by agreement."}</p>
            </div>
            <div>
              <h3>{de ? "Sprachen" : "Working languages"}</h3>
              <p>{de
                ? "Englisch ab B2 ist erforderlich, C1 bevorzugt. Für die Teilprojektleitung ist Deutsch auf B2- oder C1-Niveau erwünscht, im PMO besonders. Für BI reicht bei sehr guten Fachkenntnissen Englisch aus."
                : "English at B2 or above is essential, with C1 preferred. German at B2 or C1 is helpful for the lead roles and strongly preferred for the PMO. Strong BI specialists can work in English alone."}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="automotive-network">
        <div className="shell">
          <div>
            <h2>{de ? "Andere Projekte im Blick?" : "Interested in other projects?"}</h2>
            <p>{de ? "Stellen Sie sich für künftige Projekte in unserem Expertennetzwerk vor." : "Introduce yourself to our professional network for future assignments."}</p>
          </div>
          <ButtonLink variant="secondary" to="/contact?type=consultant#contact-form">{de ? "Allgemeines Profil anlegen" : "Register a general profile"}</ButtonLink>
        </div>
      </section>
    </>
  );
}
