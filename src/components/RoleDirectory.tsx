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
          <p className="eyebrow">{t("For professionals", "Für Experten", "Para profesionales")}</p>
          <h2>{t("What’s your next assignment?", "Ihr nächster Projekteinsatz", "¿Cuál será su próximo proyecto?")}</h2>
          <p>{t(
            "Tell us what you do best and when you’re available. We’ll consider you for upcoming projects and contact you when your experience fits the brief.",
            "Teilen Sie uns mit, worauf Sie spezialisiert sind und ab wann Sie Zeit haben. Wir berücksichtigen Sie bei künftigen Projekten und melden uns, wenn Ihr Profil passt.",
            "Cuéntenos cuál es su especialidad y cuándo estará disponible. Le tendremos en cuenta para próximos proyectos y le contactaremos cuando su experiencia encaje.",
          )}</p>
          <div className="featured-roles">
            {["cfo", "ewm-tm", "planning", "pp-qm"].map(id =>
              <Link key={id} to={path(profileLink(id))}>{rolesById.get(id)![locale]} <ArrowUpRight size={16} aria-hidden="true" /></Link>)}
          </div>
          <ButtonLink to="/for-consultants#roles">{t("Explore all roles", "Alle Rollen ansehen", "Ver todos los perfiles")}</ButtonLink>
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
          <p className="eyebrow">{t("Professional network", "Expertennetzwerk", "Red de profesionales")}</p>
          <h2>{t("Find your specialism", "Ihr Fachgebiet", "Encuentre su especialidad")}</h2>
          <p>{t(
            "Choose the role that best describes your work. You can register before a project opens and add up to two more roles.",
            "Wählen Sie Ihre Hauptrolle. Sie können sich schon vor einer Ausschreibung für künftige Projekte vormerken lassen und bis zu zwei weitere Rollen angeben.",
            "Elija su perfil principal. Puede registrarse antes de que se publique un proyecto y añadir hasta dos especialidades más.",
          )}</p>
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
                        <span className="visually-hidden">{t("Register as", "Profil anlegen für", "Registrarse como")} </span>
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
            <ButtonLink to={profileLink("other")} variant="text">{t("Tell us what you do", "Fachgebiet angeben", "Describa su perfil")}</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
