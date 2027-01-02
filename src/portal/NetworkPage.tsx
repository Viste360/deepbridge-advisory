import { useEffect, useState } from "react";
import {
  availabilityOptions, modes, workingLanguages, businessTypes, coverOptions, invoiceOptions, type NetworkFilter, type NetworkProfile, type NetworkResults,
} from "../../shared/network";
import { otherRole, roleGroups, rolesById, type Language } from "../../shared/networkRoles";
import { opportunities, opportunitiesByRef } from "../../shared/opportunities";
import { siteConfig } from "../config/site";
import { localizePath } from "../i18n";
import { usePartnerLanguage } from "./partnerLanguage";
import { queryNetwork } from "./portalApi";
import "./network.css";

const empty: NetworkFilter = { query: "", role: "", opportunity: "", language: "", availability: "", shortlisted: false, page: 0 };

function NetworkInvitation({ locale, role }: { locale: Language; role: string }) {
  const [copied, setCopied] = useState(false);
  const t = (en: string, de: string, es: string) => ({ en, de, es })[locale];
  const title = rolesById.get(role)?.[locale];
  const origin = import.meta.env.DEV ? window.location.origin : siteConfig.siteUrl;
  const destination = title ? `/contact?type=consultant&role=${role}#contact-form` : "/for-consultants#roles";
  const link = origin + localizePath(destination, locale);
  const intro = title ? t(
    `We’re planning industrial transformation projects and would like to discuss your consultancy’s work in this area — ${title}.`,
    `Für unsere Transformationsprojekte möchten wir mehr über Ihre Beratungsleistungen in diesem Bereich erfahren — ${title}.`,
    `Nos gustaría conocer los servicios que ofrece su consultoría para proyectos de transformación industrial en esta área — ${title}.`,
  ) : t(
    "DeepBridge coordinates industrial transformation projects across SAP, finance, logistics and operations.",
    "DeepBridge koordiniert industrielle Transformationsprojekte in SAP, Finanzen, Logistik und Produktion.",
    "DeepBridge coordina proyectos de transformación industrial en SAP, finanzas, logística y operaciones.",
  );
  const message = intro + "\n\n" + t(
    "Introduce your business and the work you deliver through the DeepBridge partner form. Independent consultants and firms invoice through their own business and maintain their own insurance. DeepBridge does not provide this cover.",
    "Stellen Sie Ihr Unternehmen und Ihre Leistungen über das Partnerformular von DeepBridge vor. Selbstständige und Beratungsunternehmen rechnen selbst ab und sorgen für eigenen Versicherungsschutz. DeepBridge stellt diesen nicht bereit.",
    "Presente su actividad y sus servicios mediante el formulario de DeepBridge. Los autónomos y empresas facturan por cuenta propia y mantienen sus propios seguros. DeepBridge no proporciona estas coberturas.",
  ) + "\n\n" + link;
  return <details className="talent-invitation">
    <summary>{t("Invite a consulting partner", "Beratungspartner einladen", "Invitar a una consultoría")}</summary>
    <p>{t("Select a role above to personalise this invitation. Copying sends nothing.", "Wählen Sie oben eine Rolle aus, um die Einladung anzupassen. Beim Kopieren wird nichts versendet.", "Elija un perfil en el filtro para adaptar la invitación. Copiar el mensaje no lo envía.")}</p>
    <textarea readOnly aria-label={t("Invitation", "Einladung", "Invitación")} value={message} rows={7} onFocus={event => event.target.select()} />
    <button className="portal-button portal-button-secondary" type="button" onClick={async event => {
      const field = event.currentTarget.parentElement?.querySelector("textarea");
      try { await navigator.clipboard.writeText(message); setCopied(true); }
      catch { field?.focus(); field?.select(); }
    }}>{copied ? t("Copied", "Kopiert", "Copiado") : t("Copy invitation", "Einladung kopieren", "Copiar invitación")}</button>
  </details>;
}

export function NetworkPage() {
  const { locale } = usePartnerLanguage();
  const [filter, setFilter] = useState(empty);
  const [data, setData] = useState<NetworkResults | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [revision, setRevision] = useState(0);
  const t = (en: string, de: string, es: string) => ({ en, de, es })[locale];
  const formatDate = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { dateStyle: "medium" });
  const all = t("All", "Alle", "Todos");

  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      try {
        const result = await queryNetwork({ ...filter, action: "search" }, controller.signal);
        if (!("profiles" in result)) throw new Error();
        if (!controller.signal.aborted) { setFailed(false); setData(result); }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    const timer = setTimeout(update, 220);
    const refresh = setInterval(() => { if (!document.hidden) void update(); }, 30000);
    return () => { clearTimeout(timer); clearInterval(refresh); controller.abort(); };
  }, [filter, revision]);

  async function download(profile: NetworkProfile) {
    setBusy(true);
    try {
      const result = await fetch("/api/admin/partner-cv", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ id: profile.id }),
      });
      if (!result.ok || !result.headers.get("content-type")?.startsWith("application/pdf")) throw new Error();
      const url = URL.createObjectURL(await result.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "CV-" + profile.name.replace(/[^\p{L}\p{N}-]/gu, "-").slice(0, 80) + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  function search(patch: Partial<NetworkFilter>) {
    setFailed(false);
    setData(null);
    setConfirm("");
    setFilter(old => ({ ...old, page: 0, ...patch }));
  }
  async function change(profile: NetworkProfile, remove: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      const result = await queryNetwork(remove ? { action: "remove", id: profile.id }
        : { action: "shortlist", id: profile.id, selected: !profile.shortlisted });
      if (!("ok" in result) || !result.ok) throw new Error();
      const last = data?.profiles.length === 1 && (remove || filter.shortlisted);
      if (last && filter.page > 0) search({ page: filter.page - 1 });
      else {
        setConfirm("");
        setRevision(n => n + 1);
      }
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <section className="talent-pool" lang={locale}>
    <header className="portal-page-header">
      <div>
        <p className="portal-kicker">{t("Private network", "Privates Netzwerk", "Red privada")}</p>
        <h1>{t("Consultant network", "Beratungsnetzwerk", "Red de consultoría")}</h1>
        <p>{t("Profiles shared for future projects. Confirm availability and permission before any client introduction.",
          "Profile für künftige Projekte. Verfügbarkeit und Zustimmung vor jeder Kundenvorstellung bestätigen.",
          "Perfiles para futuros proyectos. Confirme disponibilidad y permiso antes de presentarlos a clientes.")}</p>
      </div>
      <button type="button" className="portal-button portal-button-secondary" disabled={busy} onClick={() => search({})}>{t("Refresh", "Aktualisieren", "Actualizar")}</button>
    </header>
    <fieldset className="talent-filters" disabled={busy}>
      <legend className="visually-hidden">{t("Filter profiles", "Profile filtern", "Filtrar perfiles")}</legend>
      <label>{t("Search", "Suche", "Buscar")}
        <input type="search" maxLength={120} value={filter.query} onChange={e => search({ query: e.target.value })}
          placeholder={t("Name, company, SAP…", "Name, Firma, SAP…", "Nombre, empresa, SAP…")} />
      </label>
      <label>{t("Role", "Rolle", "Perfil")}
        <select value={filter.role} onChange={e => search({ role: e.target.value })}>
          <option value="">{all}</option>
          {roleGroups.map(group => <optgroup key={group.id} label={group.title[locale]}>
            {group.roles.map(item => <option key={item.id} value={item.id}>{item[locale]}</option>)}
          </optgroup>)}
          <option value="other">{otherRole[locale]}</option>
        </select>
      </label>
      <label>{t("Working language", "Arbeitssprache", "Idioma de trabajo")}
        <select value={filter.language} onChange={e => search({ language: e.target.value })}>
          <option value="">{all}</option>
          {workingLanguages.map(lang => <option key={lang.id} value={lang.id}>{lang[locale]}</option>)}
        </select>
      </label>
      <label>{t("Availability", "Verfügbarkeit", "Disponibilidad")}
        <select value={filter.availability} onChange={e => search({ availability: e.target.value })}>
          <option value="">{all}</option>
          {availabilityOptions.map(a => <option key={a.id} value={a.id}>{a[locale]}</option>)}
        </select>
      </label>
      <label className="talent-opportunity">{t("Project interest", "Projektinteresse", "Proyecto de interés")}
        <select value={filter.opportunity} onChange={event => search({ opportunity: event.target.value })}>
          <option value="">{all}</option>
          {opportunities.map(item => <option key={item.reference} value={item.reference}>{item.reference} · {item[locale]}</option>)}
        </select>
      </label>
      <label className="talent-shortlist"><input type="checkbox" checked={filter.shortlisted} onChange={e => search({ shortlisted: e.target.checked })} />
        {t("Shortlisted only", "Nur Vorauswahl", "Solo preseleccionados")}
      </label>
      <button type="button" onClick={() => search(empty)}>{t("Clear filters", "Filter zurücksetzen", "Borrar filtros")}</button>
    </fieldset>
    <NetworkInvitation key={locale + filter.role} locale={locale} role={filter.role} />
    {failed && <p role="alert">{t("Could not complete the request.", "Anfrage fehlgeschlagen.", "No se pudo completar la solicitud.")} <button type="button" onClick={() => search(filter)}>{t("Retry", "Erneut versuchen", "Reintentar")}</button></p>}
    <p role="status">{data ? data.total === 1 ? t("1 profile", "1 Profil", "1 perfil") : t(`${data.total} profiles`, `${data.total} Profile`, `${data.total} perfiles`) :
      !failed && t("Searching…", "Suche läuft …", "Buscando…")}</p>
    {data?.total === 0 && <p>{t("No matching profiles. New registrations will appear here.", "Keine passenden Profile. Neue Anmeldungen erscheinen hier.", "No hay perfiles coincidentes. Los nuevos registros aparecerán aquí.")}</p>}
    {data?.profiles.map(profile => (
      <article key={profile.id} className="talent-profile">
        <div>
          <h2>{profile.name}</h2>
          <p>{profile.roles.map(id => id === "other" ? profile.otherRole : rolesById.get(id)?.[locale] ?? id).join(" · ")}</p>
          <p>{[profile.currentLocation, availabilityOptions.find(a => a.id === profile.availability)?.[locale],
            modes.find(m => m.id === profile.mode)?.[locale]].join(" · ")}</p>
          <p>{profile.languages.map(id => id === "other" ? profile.otherLanguages :
            workingLanguages.find(lang => lang.id === id)?.[locale]).join(", ")}</p>
          {profile.businessName && <>
            <p><strong>{profile.businessName}</strong> · {profile.registrationCountry} · {businessTypes.find(x => x.id === profile.businessType)?.[locale]}</p>
            <p>{t("Insurance reported", "Versicherungsangabe", "Seguro declarado")} · {coverOptions.find(x => x.id === profile.cover)?.[locale]}</p>
            <p>{t("Can invoice", "Rechnungsstellung", "Puede facturar")} · {invoiceOptions.find(x => x.id === profile.invoice)?.[locale]}</p>
          </>}
          {profile.cvStatus === "clean" ? <button className="portal-button portal-button-secondary" type="button" disabled={busy} onClick={() => download(profile)}>
            {t("Download CV (PDF)", "Lebenslauf (PDF)", "Descargar CV (PDF)")}</button> :
            profile.cvStatus && <p>{profile.cvStatus === "pending"
              ? t("CV awaiting scan", "Lebenslauf wird geprüft", "CV en revisión")
              : t("CV unavailable after security checks", "Lebenslauf nicht freigegeben", "CV no disponible tras la revisión")}</p>}
          {!!profile.opportunities?.length && <div className="talent-interests">
            <strong>{t("Project interests", "Projektinteressen", "Proyectos de interés")}</strong>
            <ul>{profile.opportunities.map(ref => <li key={ref}>{ref} · {opportunitiesByRef.get(ref)?.[locale]}</li>)}</ul>
          </div>}
          <details>
            <summary>{t("Contact & experience", "Kontakt & Erfahrung", "Contacto y experiencia")}</summary>
            <p><a href={"mailto:" + encodeURIComponent(profile.email)}>{profile.email}</a>
              {profile.linkedin && <> · <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></>}</p>
            {profile.message && <p>{profile.message}</p>}
            <p>{t("Consent", "Einwilligung", "Consentimiento")} · {profile.consentVersion} · {profile.language.toUpperCase()} · {formatDate.format(new Date(profile.registeredAt))} – {formatDate.format(new Date(profile.expiresAt))}</p>
            {confirm !== profile.id ? <button className="talent-delete" type="button" disabled={busy} onClick={() => setConfirm(profile.id)}>
              {t("Delete profile", "Profil löschen", "Eliminar perfil")}</button> :
              <div role="group">
                <p>{t("Permanently remove this registration?", "Profil endgültig löschen?", "¿Eliminar este registro definitivamente?")}</p>
                <button type="button" disabled={busy} className="portal-button portal-button-secondary" onClick={() => setConfirm("")}>{t("Cancel", "Abbrechen", "Cancelar")}</button>{" "}
                <button type="button" disabled={busy} className="portal-button portal-button-primary" onClick={() => change(profile, true)}>{t("Confirm deletion", "Löschen bestätigen", "Confirmar eliminación")}</button>
              </div>}
          </details>
        </div>
        <button type="button" aria-pressed={profile.shortlisted} disabled={busy} onClick={() => change(profile, false)}
          className={"portal-button portal-button-" + (profile.shortlisted ? "primary" : "secondary")}>
          {profile.shortlisted ? t("Shortlisted", "Vorgemerkt", "Preseleccionado") : t("Shortlist", "Vormerken", "Preseleccionar")}
        </button>
      </article>
    ))}
    {data && (data.total > 20 || filter.page > 0) && <div className="talent-pages">
      <button type="button" className="portal-button portal-button-secondary" disabled={!filter.page || busy} onClick={() => search({ page: filter.page - 1 })}>
        {t("Previous", "Zurück", "Anterior")}</button>
      <span>{filter.page + 1} / {Math.ceil(data.total / 20)}</span>
      <button type="button" className="portal-button portal-button-secondary" disabled={(filter.page + 1) * 20 >= data.total || busy} onClick={() => search({ page: filter.page + 1 })}>
        {t("Next", "Weiter", "Siguiente")}</button>
    </div>}
  </section>;
}
