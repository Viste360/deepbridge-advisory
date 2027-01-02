import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { PageMeta } from "../components/SiteShell";
import { PageHero } from "../components/Ui";
import { company, siteConfig } from "../config/site";
import {
  validateContactValue,
  type ContactValidationError,
} from "../content/contactValidation";
import { ContactSubmissionTimeoutError, submitContactEnquiry } from "../content/contactSubmission";
import { engagementTopics } from "../content/siteContent";
import { rolesById } from "../../shared/networkRoles";
import { selectedOpportunities } from "../../shared/opportunities";
import { RegistrationForm } from "../components/RegistrationForm";
import { useLocale } from "../i18n";
import { EnquiryChoice, type EnquiryType } from "../components/EnquiryChoice";
type SubmitState = "idle" | "submitting" | "success" | "error";
type FormField = {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  hint?: string;
  maxLength: number;
  multiline?: boolean;
};

function EnquiryForm({
  enquiryType,
  onTypeChange,
}: {
  enquiryType: EnquiryType;
  onTypeChange: (type: EnquiryType) => void;
}) {
  const { t, path, locale } = useLocale();
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submissionTimedOut, setSubmissionTimedOut] = useState(false);
  const [errors, setErrors] = useState<Record<string, ContactValidationError>>({});
  const statusRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const submissionInProgress = useRef(false);
  const [params] = useSearchParams();
  const topicId = params.get("role") ?? "";
  const requestedTopic = engagementTopics.get(topicId) ?? rolesById.get(topicId);
  const isClient = enquiryType === "client";
  const field = (id: string, label: string, options: Partial<FormField> = {}): FormField => ({
    id,
    label,
    maxLength: 160,
    ...options,
  });
  const fields = [
    field("name", t("Name", "Name", "Nombre"), { autoComplete: "name", required: true }),
    ...(isClient ? [field("company", t("Company", "Unternehmen", "Empresa"), { autoComplete: "organization", required: true })] : []),
    field("email", isClient ? t("Work email", "Geschäftliche E-Mail-Adresse", "Correo electrónico profesional") : t("Email", "E-Mail-Adresse", "Correo electrónico"), {
      type: "email", autoComplete: "email", required: true, maxLength: 254,
    }),
    ...(isClient ? [
      field("phone", t("Telephone", "Telefonnummer", "Teléfono"), { type: "tel", autoComplete: "tel", maxLength: 50 }),
      field("projectLocation", t("Project location", "Projektstandort", "Ubicación del proyecto"), {
        required: true, hint: t("City / country and any remote working arrangements.", "Stadt / Land und gegebenenfalls Remote-Arbeitsmodell.", "Ciudad / país y modalidad de trabajo a distancia, si procede."),
      }),
      field("expertiseRequired", t("Area of support", "Gewünschte Unterstützung", "Área de apoyo"), {
        required: true, hint: t("For example SAP, operations, supply chain, finance or project leadership.", "Zum Beispiel SAP, Operations, Supply Chain, Finance oder Projektführung.", "Por ejemplo, SAP, operaciones, cadena de suministro, finanzas o dirección de proyectos."),
      }),
      field("targetStartDate", t("Expected start", "Gewünschter Beginn", "Inicio previsto"), {
        hint: t("An approximate date or timeframe is enough.", "Ein ungefähres Datum oder ein Zeitraum genügt.", "Basta con indicar una fecha o un período aproximado."),
      }),
      field("expectedDuration", t("Expected duration", "Voraussichtliche Dauer", "Duración prevista")),
    ] : []),
    ...(enquiryType === "general" ? [field("company", t("Company", "Unternehmen", "Empresa"), { autoComplete: "organization" })] : []),
    field("message", isClient ? t("Brief project description", "Kurze Projektbeschreibung", "Breve descripción del proyecto") : t("Message", "Nachricht", "Mensaje"), {
      required: true,
      multiline: true,
      maxLength: 3000,
      hint: t("Please do not include identity, bank, tax or confidential project information.", "Bitte übermitteln Sie keine Ausweis-, Bank- oder Steuerdaten und keine vertraulichen Projektinformationen.", "No incluya documentos de identidad, datos bancarios o fiscales ni información confidencial del proyecto."),
    }),
  ];

  function errorMessage(error: ContactValidationError) {
    switch (error) {
      case "required": return t("Please complete this field.", "Bitte füllen Sie dieses Feld aus.", "Complete este campo.");
      case "email": return t("Enter a valid email address, such as name@company.com.", "Bitte geben Sie eine gültige E-Mail-Adresse ein, zum Beispiel name@unternehmen.de.", "Introduzca una dirección de correo electrónico válida, como nombre@empresa.com.");
      case "url": return t("Enter a full web address, starting with https:// or http://.", "Bitte geben Sie eine vollständige Webadresse mit https:// oder http:// ein.", "Introduzca una dirección web completa que empiece por https:// o http://.");
      case "tooLong": return t("Please shorten your entry.", "Bitte kürzen Sie Ihre Eingabe.", "Reduzca la longitud del texto.");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInProgress.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const nextErrors: Record<string, ContactValidationError> = {};
    for (const current of fields) {
      const value = String(data.get(current.id) ?? "");
      const error = validateContactValue(value, current);
      if (error) nextErrors[current.id] = error;
      data.set(current.id, value.trim());
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setSubmitState("idle");
      window.requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    submissionInProgress.current = true;
    setSubmissionTimedOut(false);
    setSubmitState("submitting");
    try {
      await submitContactEnquiry(siteConfig.formEndpoint, data);
      form.reset();
      setSubmitState("success");
    } catch (error) {
      setSubmissionTimedOut(error instanceof ContactSubmissionTimeoutError);
      setSubmitState("error");
    } finally {
      submissionInProgress.current = false;
      window.requestAnimationFrame(() => statusRef.current?.focus());
    }
  }

  if (enquiryType === "consultant") return <RegistrationForm onTypeChange={onTypeChange} />;

  return (
    <form
      id="contact-form"
      className="contact-form"
      tabIndex={-1}
      onSubmit={handleSubmit}
      action={siteConfig.formEndpoint}
      method="post"
      noValidate
      acceptCharset="UTF-8"
      aria-busy={submitState === "submitting"}
      aria-label={isClient ? t("Project enquiry", "Projektanfrage", "Consulta sobre un proyecto") : t("General enquiry", "Allgemeine Anfrage", "Consulta general")}
    >
      <input type="hidden" name="enquiryType" value={enquiryType} />
      <input type="hidden" name="language" value={locale} />
      <input type="hidden" name="_subject" value={`New ${enquiryType} enquiry — DeepBridge Advisory`} />
      <div className="form-honeypot" aria-hidden="true">
        <label htmlFor="website">{t("Website", "Website", "Sitio web")}</label>
        <input id="website" name="_gotcha" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <EnquiryChoice enquiryType={enquiryType} onTypeChange={onTypeChange} disabled={submitState === "submitting"} />
      <p className="form-instructions">{t("Fields marked ‘required’ are needed to review your enquiry.", "Die als „Pflichtfeld“ gekennzeichneten Angaben benötigen wir zur Bearbeitung Ihrer Anfrage.", "Los campos marcados como «obligatorio» son necesarios para atender su consulta.")}</p>
      {Object.keys(errors).length > 0 && (
        <div className="form-status is-error form-error-summary" ref={errorRef} tabIndex={-1} role="alert">
          <p><strong>{t("Please check the following fields:", "Bitte prüfen Sie die folgenden Felder:", "Revise los siguientes campos:")}</strong></p>
          <ul>{fields.filter((current) => errors[current.id]).map((current) => (
            <li key={current.id}><a href={`#${current.id}`} onClick={(event) => {
              event.preventDefault();
              document.getElementById(current.id)?.focus();
            }}>{current.label}: {errorMessage(errors[current.id])}</a></li>
          ))}</ul>
        </div>
      )}
      <div className="form-grid">
        {fields.map((current) => {
          const error = errors[current.id];
          const describedBy = [current.hint ? `${current.id}-hint` : "", error ? `${current.id}-error` : ""].filter(Boolean).join(" ") || undefined;
          const inputProps = {
            id: current.id,
            name: current.id,
            required: current.required,
            disabled: submitState === "submitting",
            maxLength: current.maxLength,
            "aria-describedby": describedBy,
            "aria-invalid": error ? true as const : undefined,
            onChange: () => {
              if (error) setErrors((previous) => {
                const next = { ...previous };
                delete next[current.id];
                return next;
              });
            },
          };
          return (
            <div className={`field${current.multiline ? " field-full" : ""}`} key={current.id}>
              <label htmlFor={current.id}>{current.label} <span className="field-requirement">({current.required ? t("required", "Pflichtfeld", "obligatorio") : t("optional", "optional", "opcional")})</span></label>
              {current.multiline ? <textarea {...inputProps} rows={5} /> : <input {...inputProps} defaultValue={current.id === "expertiseRequired" ? requestedTopic?.[locale] : undefined} type={current.type ?? "text"} autoComplete={current.autoComplete} />}
              {current.hint && <span className="field-hint" id={`${current.id}-hint`}>{current.hint}</span>}
              {error && <span className="field-error" id={`${current.id}-error`}>{errorMessage(error)}</span>}
            </div>
          );
        })}
      </div>
      <p className="privacy-inline">
        {t("We use your information to respond to your enquiry and, where relevant, assess potential project opportunities. Read our ", "Wir verwenden Ihre Angaben, um Ihre Anfrage zu beantworten und gegebenenfalls passende Projekte zu prüfen. Weitere Informationen finden Sie in unseren ", "Utilizamos sus datos para responder a su consulta y, cuando corresponda, valorar posibles oportunidades de proyecto. Consulte nuestro ")}
        <Link to={path("/privacy")}>{t("Privacy Notice", "Datenschutzhinweisen", "Aviso de privacidad")}</Link>.
      </p>
      <button className="button button-primary submit-button" type="submit" disabled={submitState === "submitting"}>
        {submitState === "submitting" ? t("Sending…", "Wird gesendet …", "Enviando…") : isClient ? t("Discuss your project", "Projekt besprechen", "Hablemos de su proyecto") : t("Send enquiry", "Anfrage senden", "Enviar consulta")}
        <ArrowUpRight size={19} aria-hidden="true" />
      </button>
      {submitState !== "idle" && (
        <div ref={statusRef} className={`form-status is-${submitState}`} role={submitState === "error" ? "alert" : "status"} tabIndex={-1}>
          {submitState === "submitting" && t("Sending your enquiry…", "Ihre Anfrage wird gesendet …", "Enviando su consulta…")}
          {submitState === "success" && t("Thank you. Your enquiry has been received. DeepBridge will review the information and respond directly to discuss the next step.", "Vielen Dank. Ihre Anfrage ist eingegangen. DeepBridge prüft Ihre Angaben und meldet sich direkt bei Ihnen, um den nächsten Schritt zu besprechen.", "Gracias. Hemos recibido su consulta. DeepBridge revisará la información y se pondrá en contacto con usted para acordar el siguiente paso.")}
          {submitState === "error" && <>{submissionTimedOut
            ? t("The connection timed out before we could confirm delivery. Your entries are still here. To check whether your enquiry arrived, email ", "Die Verbindung wurde wegen Zeitüberschreitung beendet, bevor wir den Eingang bestätigen konnten. Ihre Eingaben bleiben erhalten. Bitte fragen Sie nach, ob Ihre Anfrage eingegangen ist, unter ", "La conexión ha agotado el tiempo de espera antes de que pudiéramos confirmar la recepción. Sus datos siguen en el formulario. Para comprobar si su consulta ha llegado, escriba a ")
            : t("We could not confirm delivery of your enquiry. Your entries are still here. Please try again or email ", "Wir konnten den Eingang Ihrer Anfrage nicht bestätigen. Ihre Eingaben bleiben erhalten. Bitte versuchen Sie es erneut oder schreiben Sie an ", "No hemos podido confirmar la recepción de su consulta. Sus datos siguen en el formulario. Inténtelo de nuevo o escriba a ")}<a href={`mailto:${company.contactEmail}`}>{company.contactEmail}</a>.</>}
        </div>
      )}
    </form>
  );
}

export function ContactPage() {
  const { t } = useLocale();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedType = searchParams.get("type") ?? (selectedOpportunities(searchParams).length ? "consultant" : "client");
  const enquiryType: EnquiryType = requestedType === "consultant" || requestedType === "general" ? requestedType : "client";

  return (
    <>
      <PageMeta path="/contact" />
      <PageHero
        eyebrow={t("Contact", "Kontakt", "Contacto")}
        title={t("Get in touch", "Kontakt aufnehmen", "Hablemos")}
        intro={t("Discuss a transformation, introduce your consulting business or ask us a question. You can also reach us by email.", "Besprechen Sie mit uns ein Projekt, stellen Sie Ihre Beratung vor oder senden Sie uns eine Frage. Sie erreichen uns auch per E-Mail.", "Cuéntenos su proyecto de transformación, presente su consultoría o envíenos una pregunta. También puede escribirnos por correo electrónico.")}
      />
      <section className="section contact-section">
        <div className="shell contact-layout">
          <section className="contact-aside">
            <p className="eyebrow">{t("Direct contact", "Direkter Kontakt", "Contacto directo")}</p>
            <h2>DeepBridge Advisory</h2>
            <div className="contact-details">
              <div><span>{t("Email", "E-Mail", "Correo electrónico")}</span><a href={`mailto:${company.contactEmail}`}>{company.contactEmail}</a></div>
              <div><span>{t("European focus", "Europäischer Fokus", "Enfoque europeo")}</span><p>{t("London · Munich · Madrid", "London · München · Madrid", "Londres · Múnich · Madrid")}</p></div>
              {enquiryType === "consultant" && <div>
                <span>{t("What happens next", "Wie es weitergeht", "Siguientes pasos")}</span>
                <p>{t(
                  "We’ll review the work your business delivers. If a programme calls for that experience, we’ll discuss scope, timing, travel and fees with you. Registration does not guarantee an assignment.",
                  "Wir prüfen, welche Leistungen Sie anbieten. Bei einem passenden Programm besprechen wir Umfang, Zeitplan, Reisen und Honorar mit Ihnen. Die Registrierung garantiert keinen Auftrag.",
                  "Revisamos los servicios que ofrece. Si un programa requiere su experiencia, hablaremos del alcance, las fechas, los desplazamientos y los honorarios. El registro no garantiza un encargo.",
                )}</p>
              </div>}
              <div><span>{t("Your information", "Ihre Angaben", "Sus datos")}</span><p>{t("Submitting an enquiry does not add you to a marketing list.", "Durch Ihre Anfrage werden Sie nicht in eine Marketing-Verteilerliste aufgenommen.", "El envío de una consulta no implica su inclusión en una lista de comunicaciones comerciales.")}</p></div>
            </div>
          </section>
          <EnquiryForm key={enquiryType} enquiryType={enquiryType} onTypeChange={(type) => {
            if (type === enquiryType) return;
            const next = new URLSearchParams(searchParams);
            next.set("type", type);
            next.delete("role");
            next.delete("assignments");
            navigate({ pathname: location.pathname, search: `?${next}`, hash: location.hash }, {
              replace: true,
              preventScrollReset: true,
              state: { preserveScroll: true, focusId: `enquiry-type-${type}` },
            });
          }} />
        </div>
      </section>
    </>
  );
}
