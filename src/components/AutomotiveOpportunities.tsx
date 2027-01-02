import { ArrowDown, ArrowUpRight, CalendarDays, MapPin, UsersRound } from "lucide-react";
import { startTransition, useOptimistic } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { opportunities, opportunitiesByRef, selectedOpportunities } from "../../shared/opportunities";
import { ButtonLink } from "./Ui";
import "../styles/opportunities.css";

type Language = "en" | "de" | "es";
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
    es: {
      outcome: "Dos órdenes compiten por una misma línea. Identifique las restricciones de capacidad antes de iniciar el turno.",
      experience: "Proyectos de planificación de producción, SAP PP/MM, MRP y planificación de capacidad.",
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
    es: {
      outcome: "Tras cerrar un informe 8D reaparece un defecto. Compruebe que la solución funciona después del siguiente cambio de herramienta.",
      experience: "Calidad en automoción en un fabricante o proveedor, SAP QM, IATF 16949 y Core Tools.",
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
    es: {
      outcome: "La secuencia de montaje cambia y el almacén usa la lista anterior. Rediseñe el traspaso y mida los errores de preparación.",
      experience: "Lean industrial, mapas de flujo de valor y experiencia práctica con al menos dos módulos SAP.",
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
    es: {
      outcome: "Antes de iniciar las pruebas, identifique las dependencias entre las seis áreas y acuerde las decisiones con el comité de dirección.",
      experience: "Dirección de programas industriales o PMO, pruebas SAP, implantación e informes a dirección.",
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
    es: {
      outcome: "Dos informes discrepan sobre las entregas. Rastree el cálculo en SAP y acuerde una definición común con los usuarios.",
      experience: "Power BI, DAX, Power Query, SQL y validación de indicadores operativos con datos SAP.",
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
    es: {
      outcome: "Falta una pieza crítica pese al alto inventario. Coordine planta y proveedores para evitar paradas sin acumular existencias.",
      experience: "Logística de planta, planificación de materiales y gestión de faltantes. SAP MM y al menos uno de SD, PP, WM o EWM.",
    },
  },
};

export function AutomotiveOpportunities({ locale }: { locale: Language }) {
  const t = (en: string, de: string, es: string) => ({ en, de, es })[locale];
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const [selected, setSelection] = useOptimistic(selectedOpportunities(params));
  const first = opportunitiesByRef.get(selected[0]);
  const cta = t("Propose a collaboration", "Zusammenarbeit vorschlagen", "Proponer una colaboración");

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
          <p className="eyebrow">{t("Transformation programme", "Transformationsprogramm", "Programa de transformación")}</p>
          <h1>{t("Automotive", "Transformation", "Transformación")} <em>{t("transformation", "im Automobilbau", "en automoción")}</em></h1>
          <p className="automotive-intro">{t("For this proposed programme, DeepBridge would coordinate six workstreams with the plant team to improve planning, production, quality and logistics.", "DeepBridge plant, mit dem Werk sechs Arbeitspakete zu koordinieren, um Planung, Fertigung, Qualität und Logistik zu verbessern.", "En este proyecto propuesto, DeepBridge coordinaría seis áreas de trabajo con el equipo de planta para mejorar la planificación, la producción, la calidad y la logística.")}</p>
          <div className="automotive-facts">
            <span><MapPin size={19} aria-hidden="true" />{t("Germany, mainly on site", "Deutschland, überwiegend vor Ort", "Alemania, principalmente presencial")}</span>
            <span><CalendarDays size={19} aria-hidden="true" />{t("Planned start in March 2027", "Geplanter Start im März 2027", "Inicio previsto en marzo de 2027")}</span>
            <span><UsersRound size={19} aria-hidden="true" />{t("Independent consulting", "Selbstständige Beratung", "Consultoría independiente")}</span>
          </div>
          <Link className="button button-primary" to={{ search, hash: "#roles" }}>
            {t("Explore six workstreams", "Sechs Arbeitspakete ansehen", "Ver las seis áreas de trabajo")} <ArrowDown size={19} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="automotive-timeline" aria-label={t("Indicative project timeline", "Geplanter Projektablauf", "Calendario orientativo")}>
        <div className="shell">
          <div>
            <h2 className="eyebrow">{t("01 / Initial audit", "01 / Audit", "01 / Diagnóstico inicial")}</h2>
            <p>{locale === "es" ? <>Durante <strong>unos tres meses</strong> analizaremos los procesos y los datos de SAP con el equipo de planta para priorizar las mejoras.</> : locale === "de"
              ? <>In <strong>rund drei Monaten</strong> prüfen wir Abläufe und SAP-Daten und empfehlen, welche Verbesserungen das Werk zuerst angehen sollte.</>
              : <>Over <strong>about three months</strong>, we’ll review processes and SAP data with the teams involved and recommend which improvements to tackle first.</>}</p>
          </div>
          <div>
            <h2 className="eyebrow">{t("02 / Possible implementation", "02 / Mögliche Umsetzung", "02 / Posible implantación")}</h2>
            <p>{locale === "es" ? <>Si el diagnóstico lo justifica, la implantación podría durar <strong>al menos 18 meses más</strong>.</> : locale === "de"
              ? <>Je nach Auditergebnis kann die Umsetzung folgen. Dafür rechnen wir mit <strong>mindestens 18 weiteren Monaten</strong>.</>
              : <>If the audit findings support implementation, we expect that phase to take <strong>at least 18 additional months</strong>.</>}</p>
          </div>
          <p className="automotive-note">{t("These estimates cover the programme. We’ll agree individual assignments and their duration separately.", "Die Zeitangaben gelten für das Projekt. Einzelne Einsätze und deren Dauer vereinbaren wir gesondert.", "Los plazos corresponden al programa. Acordamos por separado el alcance y la duración de cada colaboración.")}</p>
        </div>
      </section>

      <section className="section automotive-roles" id="roles" aria-labelledby="project-roles-heading">
        <div className="shell">
          <p className="eyebrow">{t("Our consulting team", "Unser Beratungsteam", "Equipo de consultoría")}</p>
          <h2 id="project-roles-heading">{t("Where could you contribute?", "Wo möchten Sie mitwirken?", "¿Dónde puede aportar su experiencia?")}</h2>
          <p className="automotive-guide" id="selection-guide">{t("Choose the workstreams your business could deliver. Your selection carries through to the partner form.", "Wählen Sie die Arbeitspakete, die Sie übernehmen können. Wir übertragen die Auswahl ins Partnerformular.", "Seleccione una o varias áreas. Trasladaremos la selección al formulario de su consultoría.")}</p>
          <div className="automotive-list" role="group" aria-labelledby="project-roles-heading" aria-describedby="selection-guide">
            <div className="automotive-row automotive-labels" aria-hidden="true">
              <span>{t("Workstream", "Arbeitspaket", "Área de trabajo")}</span>
              <span>{t("Your contribution", "Ihr Beitrag", "Su aportación")}</span>
              <span>{t("Your experience", "Ihre Erfahrung", "Su experiencia")}</span>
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
                  <span id={reference + "-experience"}><strong>{t("Your experience", "Ihre Erfahrung", "Su experiencia")}</strong>{experience}</span>
                </label>
              );
            })}
          </div>
          <div className="automotive-selection">
            <p role="status">{selected.length} {t("of", "von", "de")} {opportunities.length} {t("workstreams selected", "Arbeitspakete ausgewählt", "áreas seleccionadas")}</p>
            {first && <button type="button" className="automotive-clear" onClick={() => changeSelection([])}>{t("Clear selection", "Auswahl löschen", "Borrar selección")}</button>}
            {first
              ? <ButtonLink to={`/contact?type=consultant&role=${first.role}&assignments=${selected.join(",")}#contact-form`}>{cta}</ButtonLink>
              : <button className="button button-primary" type="button" disabled>{cta}<ArrowUpRight size={19} aria-hidden="true" /></button>}
          </div>
          <p className="automotive-guide">
            {t("Each partner contracts and invoices through their own business and maintains their own insurance. DeepBridge does not provide this cover.", "Sie schließen den Vertrag als Selbstständige oder über Ihr Unternehmen, rechnen selbst ab und sorgen für eigenen Versicherungsschutz. DeepBridge stellt diesen nicht bereit.", "Cada profesional autónomo o empresa contrata y factura por cuenta propia y mantiene sus propios seguros. DeepBridge no proporciona estas coberturas.")}
            {" "}<a href={`/briefs/automotive-${locale}.pdf`} target="_blank" rel="noopener">{t("Download the programme brief (PDF)", "Projektbeschreibung herunterladen (PDF)", "Descargar el programa (PDF)")}</a>
          </p>
          <div className="automotive-context">
            <div>
              <h3>{t("Across all six workstreams", "Für alle sechs Arbeitspakete", "En las seis áreas")}</h3>
              <p>{t("You’ll need practical SAP skills, experience implementing change in industry and the ability to travel. Automotive experience is essential for quality and preferred elsewhere. Limited remote work is possible by agreement.", "Sie haben bereits Veränderungen in der Industrie umgesetzt, arbeiten mit SAP und sind reisebereit. Erfahrung im Automobilbau ist für das Qualitätsmanagement erforderlich, sonst von Vorteil. Mobiles Arbeiten ist begrenzt und nur nach Absprache möglich.", "Se requiere experiencia práctica con SAP, proyectos de cambio industrial y disponibilidad para viajar. La experiencia en automoción es imprescindible en calidad y deseable en las demás áreas. Trabajo remoto limitado y previo acuerdo.")}</p>
            </div>
            <div>
              <h3>{t("Working languages", "Sprachen", "Idiomas de trabajo")}</h3>
              <p>{t("English at B2 or above is essential, with C1 preferred. German at B2 or C1 is helpful for the lead roles and strongly preferred for the PMO. Strong BI specialists can work in English alone.", "Englisch ab B2 ist erforderlich, C1 bevorzugt. Für die Teilprojektleitung ist Deutsch auf B2- oder C1-Niveau erwünscht, im PMO besonders. Für BI reicht bei sehr guten Fachkenntnissen Englisch aus.", "Inglés B2 como mínimo, preferiblemente C1. Alemán B2 o C1 deseable para coordinar las áreas, especialmente la PMO. Para BI puede bastar el inglés con experiencia técnica sólida.")}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="automotive-network">
        <div className="shell">
          <div>
            <h2>{t("Interested in other projects?", "Andere Projekte im Blick?", "¿Le interesan otros programas?")}</h2>
            <p>{t("Introduce your consultancy for future transformation programmes.", "Stellen Sie Ihre Beratung für künftige Transformationsprogramme vor.", "Presente su consultoría para colaborar en próximos proyectos.")}</p>
          </div>
          <ButtonLink variant="secondary" to="/contact?type=consultant#contact-form">{t("Introduce your consultancy", "Beratung vorstellen", "Presente su consultoría")}</ButtonLink>
        </div>
      </section>
    </>
  );
}
