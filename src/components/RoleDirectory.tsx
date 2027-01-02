import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Boxes, BriefcaseBusiness, ChartNoAxesCombined, CircleCheckBig, Cpu, Factory, Landmark, Plus, Search, Truck, UsersRound, X } from "lucide-react";
import { findRoles, rolesById } from "../../shared/networkRoles";
import { useLocale } from "../i18n";
import { ButtonLink } from "./Ui";

const icons = [Factory, Boxes, Landmark, Cpu, BriefcaseBusiness, Truck, CircleCheckBig, UsersRound, ChartNoAxesCombined];
const register = "/contact?type=consultant";
const profileLink = (id: string) => register + "&role=" + id + "#contact-form";

export function NetworkInvitation() {
  const { t, path, locale } = useLocale();
  return (
    <section className="network-invite section">
      <div className="shell">
        <img src="/images/transformation/workshop.webp" alt="" width="1600" height="900" loading="lazy" />
        <div>
          <p className="eyebrow">{t("Consulting partners", "Beratungspartner", "Consultores asociados")}</p>
          <h2>{t("How our teams work together", "So arbeiten unsere Teams", "Cómo colaboran nuestros equipos")}</h2>
          <p>{t("When a plant changes its production schedule, the warehouse needs the right pick list. Our planning, logistics and SAP specialists work together to make that handover reliable.", "Ändert das Werk die Reihenfolge der Aufträge, braucht das Lager die passende Kommissionierliste. Planung, Logistik und SAP-Beratung stimmen diesen Übergang gemeinsam ab.", "Si cambia la secuencia de producción, el almacén necesita una lista de preparación actualizada. Nuestros equipos de planificación, logística y SAP coordinan ese traspaso.")}</p>
          <div className="featured-roles">
            {["cfo", "ewm-tm", "planning", "pp-qm"].map(id =>
              <Link key={id} to={path(profileLink(id))}>{rolesById.get(id)![locale]} <ArrowUpRight size={16} aria-hidden="true" /></Link>)}
          </div>
          <ButtonLink to="/for-consultants#roles">{t("Explore our disciplines", "Fachgebiete entdecken", "Ver especialidades")}</ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function RoleDirectory() {
  const { t, path, locale } = useLocale();
  const [query, setQuery] = useState("");
  const groups = findRoles(query);
  const count = groups.reduce((sum, group) => sum + group.roles.length, 0);
  const searching = Boolean(query.trim());
  const label = t("Search by role or SAP module", "Rolle oder SAP-Modul suchen", "Buscar por perfil o módulo SAP");
  return (
    <section className="section role-directory" id="roles" tabIndex={-1}>
      <div className="shell">
        <div className="role-intro">
          <p className="eyebrow">{t("Consulting network", "Beratungsnetzwerk", "Red de consultoría")}</p>
          <h2>{t("Find your specialism", "Ihr Fachgebiet", "Encuentre su especialidad")}</h2>
          <p>{t("Select up to three areas in which you or your consultancy can deliver work. Tell us about a change you have implemented.", "Wählen Sie bis zu drei Fachgebiete Ihrer Beratung. Beschreiben Sie eine Veränderung, die Sie umgesetzt haben.", "Elija hasta tres especialidades que ofrece como profesional o empresa y describa un cambio que haya implantado.")}</p>
          <label className="role-search">
            <Search size={21} aria-hidden="true" />
            <input type="search" aria-label={label} placeholder={t("Search e.g. CFO, EWM, logistics", "Suche z. B. CFO, EWM, Logistik", "Buscar CFO, EWM, logística…")} value={query} onChange={event => setQuery(event.target.value)} />
            {query && <button type="button" aria-label={t("Clear search", "Suche löschen", "Borrar búsqueda")} onClick={e => {
              e.currentTarget.parentElement?.querySelector("input")?.focus();
              setQuery("");
            }}><X size={20} aria-hidden="true" /></button>}
          </label>
          <div className="role-suggestions">
            {["CFO", "SAP EWM", "PP/QM", t("Logistics", "Logistik", "Logística")].map(term =>
              <button type="button" key={term} aria-pressed={term === query}
                onClick={() => setQuery(term === query ? "" : term)}>{term}</button>)}
          </div>
          <p className="role-count" role="status">{t(`Roles found · ${count}`, `Gefundene Rollen · ${count}`, `Perfiles encontrados · ${count}`)}</p>
        </div>
        <div className="role-groups">
          {groups.map((group, i) => {
            const Icon = icons[i];
            return (
              <details key={query + group.id} open={searching || i === 0}>
                <summary>
                  {!searching && <Icon aria-hidden="true" size={23} />}
                  <span>{group.title[locale]}</span>
                  <small>{group.roles.length}</small>
                  <Plus size={20} aria-hidden="true" />
                </summary>
                <ul>
                  {group.roles.map(item => (
                    <li key={item.id}>
                      <Link to={path(profileLink(item.id))}>
                        <span className="visually-hidden">{t("Introduce your practice in", "Beratung vorstellen für", "Presente su experiencia en")} </span>
                        {item[locale]} <ArrowUpRight size={17} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          <div className="role-other">
            <h3>{t("Don’t see your role?", "Ihre Rolle fehlt?", "¿No ve su especialidad?")}</h3>
            <ButtonLink to={profileLink("other")} variant="text">{t("When a plant changes its production schedule, the warehouse needs the right pick list. Our planning, logistics and SAP specialists work together to make that handover reliable.", "Ändert das Werk die Reihenfolge der Aufträge, braucht das Lager die passende Kommissionierliste. Planung, Logistik und SAP-Beratung stimmen diesen Übergang gemeinsam ab.", "Si cambia la secuencia de producción, el almacén necesita una lista de preparación actualizada. Nuestros equipos de planificación, logística y SAP coordinan ese traspaso.")}</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
