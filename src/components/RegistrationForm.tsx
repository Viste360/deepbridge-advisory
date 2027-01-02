import { startTransition, useOptimistic, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, CircleCheck, Plus, X } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  availabilityOptions, businessTypes, coverOptions, invoiceOptions, maxCvBytes, consentVersion, limits, modes, parseRegistration, workingLanguages,
  type FieldError, type ProfileErrors, type Registration,
} from "../../shared/network";
import { otherRole, roleGroups, rolesById } from "../../shared/networkRoles";
import { opportunities, selectedOpportunities } from "../../shared/opportunities";
import { company } from "../config/site";
import { useLocale } from "../i18n";
import { EnquiryChoice, type EnquiryType } from "./EnquiryChoice";
import "./RegistrationOpportunities.css";

function encodeCV(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result).split(",")[1]));
    reader.addEventListener("error", () => reject(new Error("CV read failed")));
    reader.readAsDataURL(file);
  });
}

export function RegistrationForm({ onTypeChange }: { onTypeChange: (type: EnquiryType) => void }) {
  const { t, path, locale } = useLocale();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialRole = rolesById.get(params.get("role") ?? "")?.id;
  const [roles, setRoles] = useState([initialRole ?? ""]);
  const [submitted, setSubmitted] = useState<string[]>([]);
  // Older links identify a specialism, not an expression of interest. Keep its
  // related option first without moving a focused control when it is checked.
  const [suggestion] = useState(() => !params.has("assignments")
    ? opportunities.find(item => item.role === initialRole) : undefined);
  const options = suggestion ? [suggestion, ...opportunities.filter(item => item !== suggestion)] : opportunities;
  const [selected, setSelected] = useOptimistic(selectedOpportunities(params));
  const [otherLanguage, setOtherLanguage] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [state, setState] = useState<"idle" | "sending" | "success" | "error" | "limited">("idle");
  const pending = state === "sending";
  const sending = useRef(false);
  const status = useRef<HTMLDivElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const optional = t("(optional)", "(optional)", "(opcional)");
  const references = (state === "success" ? submitted : selected).join(", ");
  const updateLink = "mailto:" + company.privacyEmail + (references ? "?subject=" + encodeURIComponent(
    t("Update my project interests", "Meine Projektinteressen ändern", "Actualizar mis proyectos de interés") + " — " + references,
  ) : "");
  const labels = {
    opportunities: t("Automotive workstreams", "Arbeitspakete im Automobilbau", "Áreas del programa de automoción"),
    businessType: t("How do you trade?", "Unternehmensform", "Forma de actividad"),
    businessName: t("Business or self-employed name", "Firma oder Name als Selbstständige/r", "Razón social o nombre como autónomo"),
    registrationCountry: t("Country of registration", "Land der Registrierung", "País de registro"),
    cover: t("Professional indemnity and public liability", "Berufs- und Betriebshaftpflicht", "RC profesional y de explotación"),
    invoice: t("Can your business issue invoices?", "Können Sie Rechnungen stellen?", "¿Puede emitir facturas?"),
    cv: t("CV or consultancy profile", "Lebenslauf oder Beratungsprofil", "CV o perfil de consultoría"),
    name: t("Full name", "Vor- und Nachname", "Nombre y apellidos"),
    email: t("Email", "E-Mail-Adresse", "Correo electrónico"),
    currentLocation: t("City and country", "Stadt und Land", "Ciudad y país"),
    roles: t("Main specialism", "Hauptfachgebiet", "Especialidad principal"),
    otherRole: t("Your specialism", "Ihr Fachgebiet", "Su especialidad"),
    languages: t("Working languages", "Arbeitssprachen", "Idiomas de trabajo"),
    otherLanguages: t("Other languages", "Weitere Sprachen", "Otros idiomas"),
    availability: t("Earliest start", "Frühester Beginn", "Disponibilidad"),
    mode: t("Working arrangement", "Arbeitsmodell", "Modalidad de trabajo"),
    linkedin: t("LinkedIn profile", "LinkedIn-Profil", "Perfil de LinkedIn"),
    message: t("Relevant experience", "Relevante Erfahrung", "Experiencia relevante"),
    consent: t("Consent to join", "Einwilligung", "Consentimiento"),
  };
  type Key = keyof typeof labels;
  const messages: Record<FieldError, string> = {
    pdf: t("Choose a valid PDF up to 2 MB.", "Bitte eine gültige PDF bis 2 MB auswählen.", "Elija un PDF válido de hasta 2 MB."),
    required: t("Complete this field.", "Bitte ausfüllen.", "Complete este campo."),
    email: t("Enter a valid email address.", "Gültige E-Mail-Adresse eingeben.", "Introduzca un correo válido."),
    url: t("Use https://www.linkedin.com/in/ followed by your profile name.", "Verwenden Sie https://www.linkedin.com/in/ gefolgt von Ihrem Profilnamen.", "Utilice https://www.linkedin.com/in/ seguido del nombre de su perfil."),
    selection: t("Choose an option.", "Bitte auswählen.", "Elija una opción."),
    tooLong: t("Shorten this entry.", "Bitte kürzen.", "Reduzca el texto."),
  };
  const errorKeys = (Object.keys(labels) as Key[]).filter(key => errors[key]);
  const errorText = (key: Key) => {
    if (key === "consent") return t("Tick to join the network.", "Bitte bestätigen Sie den Beitritt.", "Marque la casilla para unirse.");
    if (key === "opportunities") return t("Check your selection or leave all roles unticked.", "Prüfen Sie Ihre Auswahl oder lassen Sie alle Kästchen leer.", "Revise la selección o deje todas las casillas sin marcar.");
    return messages[errors[key]!];
  };
  const target = (key: Key) => key === "roles" ? "primaryExpertise" : key;
  function field(key: Key) {
    return {
      id: target(key), name: target(key), required: key !== "cv" && key !== "linkedin" && key !== "message" && key !== "opportunities",
      "aria-invalid": errors[key] ? true : undefined,
      "aria-describedby": errors[key] ? key + "-error" : undefined,
    };
  }
  function error(key: Key) {
    return errors[key] && <span className="field-error" id={key + "-error"}>{errorText(key)}</span>;
  }
  function input(key: keyof typeof limits, autoComplete = "off") {
    return <div className={key === "linkedin" || key === "otherRole" ? "field field-full" : "field"}>
      <label htmlFor={key}>{labels[key]} {key === "linkedin" && <span className="field-requirement">{optional}</span>}</label>
      <input {...field(key)} maxLength={limits[key]} autoComplete={autoComplete} type={key === "email" ? "email" : key === "linkedin" ? "url" : "text"}
        placeholder={key === "linkedin" ? "https://www.linkedin.com/in/…" : undefined} />
      {error(key)}
    </div>;
  }
  function choice(key: "businessType" | "cover" | "invoice", options: typeof businessTypes) {
    return <div className="field">
      <label htmlFor={key}>{labels[key]}</label>
      <select {...field(key)} defaultValue="">
        <option value="">{t("Select", "Bitte wählen", "Seleccione")}</option>
        {options.map(o => <option key={o.id} value={o.id}>{o[locale]}</option>)}
      </select>
      {error(key)}
    </div>;
  }
  function messageFocus() {
    window.requestAnimationFrame(() => status.current?.focus());
  }
  function chooseOpportunity(reference: string, checked: boolean) {
    // Language links reuse the current search string. Only the public references
    // belong there. Keep all personal details and consent in the form.
    const next = new URLSearchParams(params);
    const choices = checked ? [...selected, reference] : selected.filter(item => item !== reference);
    next.set("type", "consultant");
    if (choices.length) next.set("assignments", choices.join(","));
    else next.delete("assignments");
    // Apply the native checkbox change immediately while the router transitions.
    startTransition(() => {
      setSelected(choices);
      navigate({ pathname: location.pathname, search: next.toString(), hash: location.hash }, {
        replace: true, preventScrollReset: true, state: { preserveScroll: true },
      });
    });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const data = new FormData(event.currentTarget);
    const input = {
      ...Object.fromEntries(data), language: locale, roles: roles.filter(Boolean), opportunities: data.getAll("opportunities"),
      languages: data.getAll("languages"), consent: data.get("consent") === "yes", consentVersion,
    };
    const { profile, errors: issues } = parseRegistration(input);
    const selectedFile = data.get("cv");
    const cv = selectedFile instanceof File && selectedFile.name ? selectedFile : null;
    if (cv && (!/\.pdf$/i.test(cv.name) || cv.size < 10 || cv.size > maxCvBytes)) issues.cv = "pdf";
    setErrors(issues);
    if (!roles[0] || Object.keys(issues).length) {
      if (!roles[0]) setErrors({ ...issues, roles: "selection" });
      setState("idle");
      window.requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    sending.current = true;
    setState("sending");
    try {
      const pdf = cv ? await encodeCV(cv) : undefined;
      const result = await fetch("/api/network", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, cv: pdf, _gotcha: data.get("_gotcha") }), signal: AbortSignal.timeout(20000),
      });
      if (cv && (result.status === 413 || result.status === 422)) {
        setErrors({ cv: "pdf" });
        setState("idle");
        window.requestAnimationFrame(() => errorSummary.current?.focus());
        return;
      }
      if (result.status === 429) setState("limited");
      else if (result.status === 202 && (await result.json()).accepted === true) {
        setSubmitted(profile.opportunities);
        setState("success");
      } else setState("error");
    } catch { setState("error"); }
    finally {
      sending.current = false;
      messageFocus();
    }
  }

  return (
    <form className="contact-form registration" id="contact-form" tabIndex={-1} aria-busy={pending}
      aria-label={t("Introduce your consultancy", "Beratung vorstellen", "Presente su consultoría")}
      action="/api/network" method="post" onSubmit={submit} noValidate>
      <EnquiryChoice enquiryType="consultant" onTypeChange={onTypeChange} disabled={pending} />
      <input type="hidden" name="enquiryType" value="consultant" />
      <input type="hidden" name="language" value={locale} />
      <div className="form-honeypot" aria-hidden="true">
        <input aria-label="Website" name="_gotcha" tabIndex={-1} autoComplete="off" />
      </div>
      {import.meta.env.DEV && <p className="registration-demo">{t("Local preview. Use test data only. Profiles disappear when the server restarts.", "Lokale Vorschau. Bitte nur Testdaten verwenden. Beim Neustart werden die Profile gelöscht.", "Vista previa local. Use solo datos de prueba. Los perfiles se borran al reiniciar el servidor.")}</p>}
      {state === "success" ? (
        <div className="form-status is-success" role="status" ref={status} tabIndex={-1}>
          <CircleCheck size={30} aria-hidden="true" />
          <h2>{t("We’ve received your registration request.", "Ihre Anmeldung ist eingegangen.", "Hemos recibido su solicitud de registro.")}</h2>
          {submitted.length > 0 && <>
            <p>{t("You selected these workstreams.", "Sie haben diese Arbeitspakete ausgewählt.", "Ha seleccionado estas áreas de trabajo.")}</p>
            <ul className="registration-interests">{opportunities.filter(item => submitted.includes(item.reference)).map(item =>
              <li key={item.reference}>{item[locale]} <strong>{item.reference}</strong></li>
            )}</ul>
          </>}
          <p>{submitted.length ? t(
            "If your experience fits the automotive project, our team will contact you to discuss your contribution to the audit and your availability on site.",
            "Wenn Ihre Erfahrung zum Automobilprojekt passt, melden wir uns bei Ihnen. Gemeinsam besprechen wir Ihren Beitrag zum Audit und Ihre Verfügbarkeit vor Ort.",
            "Si su experiencia encaja en el proyecto de automoción, nuestro equipo le contactará para hablar de su contribución a la auditoría y su disponibilidad presencial.",
          ) : t(
            "We’ll consider your profile for our next projects. When your experience matches a brief, we’ll contact you to discuss the work, location and terms.",
            "Wir berücksichtigen Ihr Profil für unsere nächsten Projekte. Bei passendem Bedarf besprechen wir mit Ihnen Aufgaben, Einsatzort und Konditionen.",
            "Le tendremos en cuenta para nuestros próximos proyectos. Cuando su experiencia encaje, le contactaremos para comentar el trabajo, la ubicación y las condiciones.",
          )}</p>
          <p>{t("Already registered? This form cannot change an existing profile or its project interests. To request a change or deletion, email ",
            "Schon registriert? Bestehende Profile und Projektinteressen lassen sich über dieses Formular nicht ändern. Für Änderungen oder eine Löschung schreiben Sie an ",
            "¿Ya se había registrado? Este formulario no modifica un perfil existente ni sus proyectos de interés. Para solicitar cambios o la eliminación del perfil, escriba a ")}
            <a href={updateLink}>{company.privacyEmail}</a>.</p>
        </div>
      ) : (
        <>
          <div className="registration-heading">
            <h2>{t("Introduce your consultancy", "Stellen Sie Ihre Beratung vor", "Presente su consultoría")}</h2>
            <p>{t("Tell us how you could contribute to our consulting team. All fields are required unless marked optional.", "Wie möchten Sie unser Beratungsteam unterstützen? Bitte füllen Sie alle nicht als optional gekennzeichneten Felder aus.", "Cuéntenos cómo podría contribuir a nuestro equipo de consultoría. Todos los campos son obligatorios salvo los marcados como opcionales.")}</p>
          </div>
          {errorKeys.length > 0 && <div className="form-status is-error form-error-summary" ref={errorSummary} tabIndex={-1} role="alert">
            <strong>{t("Please check your details", "Bitte prüfen Sie Ihre Angaben", "Revise sus datos")}</strong>
            <ul>{errorKeys.map(key => <li key={key}><a href={"#" + target(key)} onClick={e => {
              e.preventDefault();
              document.getElementById(target(key))?.focus();
            }}>{labels[key]} — {errorText(key)}</a></li>)}</ul>
          </div>}
          <fieldset disabled={pending} className="registration-fields" onChange={event => {
            const name = event.target.name;
            const key = name === "primaryExpertise" ? "roles" : name as keyof Registration;
            setErrors(previous => {
              const next = { ...previous };
              delete next[key];
              if (name === "languages") delete next.otherLanguages;
              if (name.endsWith("Expertise")) delete next.otherRole;
              return next;
            });
          }}>
            <legend className="visually-hidden">{t("Profile details", "Profildaten", "Datos del perfil")}</legend>
            <fieldset className="registration-opportunities" aria-describedby={errors.opportunities ? "opportunities-hint opportunities-error" : "opportunities-hint"}
              aria-invalid={errors.opportunities ? true : undefined}>
              <legend>{labels.opportunities} <span className="field-requirement">{optional}</span></legend>
              <p id="opportunities-hint">{t(
                "We plan to start in March 2027, mainly on site in Germany. Choose the workstreams your business could deliver, or skip this step for future projects.",
                "Das Projekt soll im März 2027 starten, überwiegend vor Ort in Deutschland. Wählen Sie Ihre Arbeitspakete. Für künftige Projekte lassen Sie die Auswahl einfach offen.",
                "El proyecto está previsto para marzo de 2027, principalmente de forma presencial en Alemania. Elija las áreas en las que podría colaborar o deje esta sección en blanco para futuros proyectos.",
              )}</p>
              <div className="registration-options">
                {options.map((item, index) =>
                  <label key={item.reference} className={suggestion === item ? "registration-related" : undefined}>
                    <input type="checkbox" name="opportunities" value={item.reference}
                      id={index === 0 ? "opportunities" : "opportunity-" + item.reference}
                      checked={selected.includes(item.reference)}
                      onChange={event => chooseOpportunity(item.reference, event.target.checked)} />
                    <span>
                      <small>{item.reference}{suggestion === item && !selected.includes(item.reference)
                        && t(" · Tick if interested", " · Bei Interesse ankreuzen", " · Marque si le interesa")}</small>
                      {item[locale]}
                    </span>
                  </label>
                )}
              </div>
              {error("opportunities")}
              <p className="registration-count" role="status" aria-atomic="true">
                {t(`${selected.length} of ${options.length} selected.`, `${selected.length} von ${options.length} ausgewählt.`, `${selected.length} de ${options.length} seleccionadas.`)}
                {selected.length > 0 && t(" We’ll include the references automatically.", " Die Kennziffern werden automatisch übernommen.", " Incluiremos las referencias automáticamente.")}
              </p>
            </fieldset>
            <div className="form-grid">
              {input("name", "name")}
              {input("email", "email")}
              {choice("businessType", businessTypes)}
              {input("businessName", "organization")}
              {input("registrationCountry", "country-name")}
              {choice("invoice", invoiceOptions)}
              <div className="field field-full">
                <p className="field-hint">{t(
                  "You contract and invoice through your own business. You must arrange and maintain your own professional indemnity and public liability insurance before starting work. DeepBridge does not provide this cover. We check certificates during onboarding.",
                  "Sie schließen den Vertrag als Selbstständige oder über Ihr Unternehmen und stellen selbst Rechnungen. Vor Projektbeginn benötigen Sie eine eigene Berufs- und Betriebshaftpflichtversicherung, die Sie aufrechterhalten. DeepBridge stellt diesen Schutz nicht bereit. Wir prüfen die Nachweise beim Projektstart.",
                  "Contrata y factura como autónomo o a través de su empresa. Debe contratar y mantener sus propios seguros de responsabilidad civil profesional y de explotación antes de empezar. DeepBridge no proporciona estas coberturas. Verificamos los certificados durante la incorporación."
                )}</p>
                {choice("cover", coverOptions)}
              </div>
              <div className="field field-full">
                {roles.map((role, index) => {
                  const id = index === 0 ? "primaryExpertise" : "additionalExpertise" + index;
                  return <div className="profile-role" key={id}>
                    <label htmlFor={id}>{index === 0 ? labels.roles : t("Additional specialism", "Weiteres Fachgebiet", "Especialidad adicional")}</label>
                    <div>
                      <select {...(index === 0 ? field("roles") : { id, name: "additionalExpertise" })} value={role}
                        onChange={event => setRoles(roles.map((r, i) => i === index ? event.target.value : r))}>
                        <option value="">{t("Select a specialism", "Fachgebiet auswählen", "Elija una especialidad")}</option>
                        {roleGroups.map(group => <optgroup key={group.id} label={group.title[locale]}>
                          {group.roles.map(item => <option key={item.id} value={item.id} disabled={roles.includes(item.id) && role !== item.id}>{item[locale]}</option>)}
                        </optgroup>)}
                        <option value="other" disabled={roles.includes("other") && role !== "other"}>{otherRole[locale]}</option>
                      </select>
                      {index > 0 && <button type="button" aria-label={t("Remove specialism", "Fachgebiet entfernen", "Eliminar especialidad")} onClick={() => {
                        setRoles(roles.filter((_, i) => i !== index));
                        setErrors({ ...errors, otherRole: undefined });
                      }}><X size={20} aria-hidden="true" /></button>}
                    </div>
                  </div>;
                })}
                {error("roles")}
                {roles.length < 3 && roles.every(Boolean) && <button type="button" className="add-role" onClick={() => {
                  setRoles([...roles, ""]);
                  window.requestAnimationFrame(() => document.getElementById("additionalExpertise" + roles.length)?.focus());
                }}><Plus size={16} aria-hidden="true" />{t("Add another specialism", "Weiteres Fachgebiet hinzufügen", "Añadir otra especialidad")}</button>}
              </div>
              {roles.includes("other") && input("otherRole")}
              {input("currentLocation")}
              <div className="field">
                <label htmlFor="availability">{labels.availability}</label>
                <select {...field("availability")} defaultValue="">
                  <option value="">{t("Select availability", "Bitte wählen", "Seleccione disponibilidad")}</option>
                  {availabilityOptions.map(a => <option key={a.id} value={a.id}>{a[locale]}</option>)}
                </select>
                {error("availability")}
              </div>
              <div className="field field-full">
                <label htmlFor="mode">{labels.mode}</label>
                <select {...field("mode")}>{modes.map(m => <option key={m.id} value={m.id}>{m[locale]}</option>)}</select>
                {error("mode")}
              </div>
              <fieldset className="language-options field-full" aria-describedby={errors.languages ? "languages-error" : undefined}>
                <legend>{labels.languages} <span className="field-requirement">({t("select at least one", "mindestens eine", "elija al menos uno")})</span></legend>
                <div>{workingLanguages.map((lang, i) => <label key={lang.id}>
                  <input type="checkbox" name="languages" id={i === 0 ? "languages" : "lang-" + lang.id} value={lang.id}
                    onChange={lang.id === "other" ? e => setOtherLanguage(e.target.checked) : undefined} />
                  {lang[locale]}
                </label>)}</div>
                {error("languages")}
              </fieldset>
              {otherLanguage && input("otherLanguages")}
              {input("linkedin")}
              <div className="field field-full">
                <label htmlFor="cv">{labels.cv} <span className="field-requirement">{optional}</span></label>
                <input {...field("cv")} type="file" accept=".pdf,application/pdf" aria-describedby={errors.cv ? "cv-hint cv-error" : "cv-hint"} />
                <span id="cv-hint" className="field-hint">{t("PDF up to 2 MB. Include only your own professional information. Leave out client secrets, ID documents and insurance certificates.", "PDF bis 2 MB. Nur eigene berufliche Angaben, keine vertraulichen Kundendaten, Ausweise oder Versicherungsscheine.", "PDF de hasta 2 MB. Incluya solo sus datos profesionales. Omita información confidencial, documentos de identidad y pólizas.")}</span>
                {error("cv")}
              </div>
              <div className="field field-full">
                <label htmlFor="message">{labels.message} <span className="field-requirement">{optional}</span></label>
                <textarea {...field("message")} rows={4} maxLength={limits.message}
                  placeholder={selected.length ? t(
                    "Describe a similar project. What did you change and how did you measure the result?",
                    "Beschreiben Sie ein ähnliches Projekt. Was haben Sie verändert und wie haben Sie den Erfolg gemessen?",
                    "Describa un proyecto similar. ¿Qué cambió y cómo midió el resultado?",
                  ) : t("Recent projects, modules, language levels or travel preferences", "Projekterfahrung, Module, Sprachniveau oder Reisebereitschaft", "Proyectos, módulos, nivel de idiomas o disponibilidad para viajar")} />
                <span className="field-hint">{t("Leave out confidential project, identity, tax and bank information.", "Bitte keine vertraulichen Projekt-, Ausweis-, Steuer- oder Bankdaten angeben.", "No incluya datos confidenciales, de identidad, fiscales ni bancarios.")}</span>
                {error("message")}
              </div>
            </div>
            <div className="network-permission">
              <label>
                <input type="checkbox" {...field("consent")} value="yes" />
                <span>{t("I agree that DeepBridge Advisory may store my profile, business details, selected workstreams and any CV I attach for 12 months and contact me about suitable projects.",
                  "Ich willige ein, dass DeepBridge Advisory mein Profil, meine Unternehmensdaten, gewählte Arbeitspakete und einen ggf. beigefügten Lebenslauf zwölf Monate speichert und mich zu passenden Projekten kontaktiert.",
                  "Acepto que DeepBridge Advisory conserve mi perfil, datos profesionales, áreas seleccionadas y el CV que adjunte durante 12 meses y me contacte para proyectos adecuados.")}</span>
              </label>
              {error("consent")}
              {references && <p><strong>{t("Selected roles", "Ausgewählte Rollen", "Funciones seleccionadas")}</strong> {references}</p>}
              <p>{t("Already registered? This form cannot update your profile or interests. To make changes or withdraw consent at any time, email ",
                "Schon registriert? Bestehende Profile und Projektinteressen lassen sich hier nicht ändern. Für Änderungen oder einen jederzeit möglichen Widerruf schreiben Sie an ",
                "¿Ya se ha registrado? Este formulario no actualiza su perfil ni sus intereses. Para modificarlos o retirar su consentimiento en cualquier momento, escriba a ")}
                <a href={updateLink}>{company.privacyEmail}</a>.{" "}
                <Link to={path("/privacy")} target="_blank" rel="noopener">{t("Privacy notice", "Datenschutz", "Aviso de privacidad")}</Link>
              </p>
            </div>
            <button type="submit" className="button button-primary submit-button" disabled={pending}>
              {pending ? t("Registering…", "Wird gespeichert …", "Guardando…")
                : references ? t("Express interest", "Interesse übermitteln", "Enviar mi propuesta de colaboración")
                  : t("Submit business profile", "Profil übermitteln", "Enviar perfil profesional")} <ArrowUpRight size={19} aria-hidden="true" />
            </button>
          </fieldset>
          {(state === "error" || state === "limited") && <div className="form-status is-error" ref={status} tabIndex={-1} role="alert">
            {state === "limited" ? t("Please wait ten minutes before trying again.", "Bitte versuchen Sie es in zehn Minuten erneut.", "Vuelva a intentarlo en diez minutos.")
              : t("We couldn't confirm your registration. Your entries are still here. Please try again or email ", "Die Anmeldung konnte nicht bestätigt werden. Ihre Angaben bleiben im Formular. Bitte versuchen Sie es erneut oder schreiben Sie an ", "No hemos podido confirmar su registro. Sus datos siguen en el formulario. Vuelva a intentarlo o escriba a ")}
            {state === "error" && <a href={"mailto:" + company.contactEmail}>{company.contactEmail}</a>}
          </div>}
        </>
      )}
    </form>
  );
}
