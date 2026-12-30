// The same language-independent IDs are used in links, registration and admin filters.
export type Language = "en" | "de" | "es";
type Label = Record<Language, string>;
const label = (en: string, de: string, es: string): Label => ({ en, de, es });
const role = (id: string, en: string, de: string, es: string, keywords = "") => ({
  id, ...label(en, de, es), keywords,
});

export const roleGroups = [
  {
    id: "manufacturing",
    title: label("SAP manufacturing & planning", "SAP Fertigung & Planung", "Fabricación y planificación SAP"),
    roles: [
      role("pp", "SAP PP · Production planning", "SAP PP · Produktionsplanung", "SAP PP · Planificación de producción", "MRP"),
      role("qm", "SAP QM · Quality management", "SAP QM · Qualitätsmanagement", "SAP QM · Gestión de calidad"),
      role("pp-qm", "SAP PP/QM lead", "SAP PP/QM Teilprojektleitung", "Responsable de SAP PP/QM", "PP-QM"),
      role("ppds", "SAP PP/DS · Detailed scheduling", "SAP PP/DS · Feinplanung", "SAP PP/DS · Programación detallada", "APO"),
      role("pp-pi", "SAP PP-PI · Process manufacturing", "SAP PP-PI · Prozessfertigung", "SAP PP-PI · Fabricación por procesos"),
      role("ibp", "SAP IBP · Integrated business planning", "SAP IBP · Integrierte Geschäftsplanung", "SAP IBP · Planificación integrada", "S&OP"),
      role("apo", "SAP APO · Supply network planning", "SAP APO · Liefernetzplanung", "SAP APO · Planificación de redes", "SNP DP"),
      role("pm", "SAP PM / EAM · Plant maintenance", "SAP PM / EAM · Instandhaltung", "SAP PM / EAM · Mantenimiento"),
      role("dm", "SAP Digital Manufacturing / MES", "SAP Digital Manufacturing / MES", "SAP Digital Manufacturing / MES", "MII ME"),
      role("plm", "SAP PLM · Product lifecycle", "SAP PLM · Produktlebenszyklus", "SAP PLM · Ciclo de vida de producto"),
      role("ps", "SAP PS · Project systems", "SAP PS · Projektsystem", "SAP PS · Sistemas de proyectos"),
      role("ehs", "SAP EHS · Environment, health & safety", "SAP EHS · Umwelt- und Arbeitsschutz", "SAP EHS · Medioambiente y seguridad"),
    ],
  },
  {
    id: "logistics",
    title: label("SAP logistics, sales & procurement", "SAP Logistik, Vertrieb & Einkauf", "Logística, ventas y compras SAP"),
    roles: [
      role("ewm", "SAP EWM · Warehouse management", "SAP EWM · Lagerverwaltung", "SAP EWM · Gestión de almacenes", "intralogistics"),
      role("tm", "SAP TM · Transportation management", "SAP TM · Transportmanagement", "SAP TM · Gestión del transporte"),
      role("ewm-tm", "SAP EWM/TM workstream lead", "SAP EWM/TM Teilprojektleitung", "Responsable de SAP EWM/TM", "logistics integration"),
      role("wm", "SAP WM / LE · Logistics execution", "SAP WM / LE · Lagerlogistik", "SAP WM / LE · Ejecución logística"),
      role("mm", "SAP MM · Materials management", "SAP MM · Materialwirtschaft", "SAP MM · Gestión de materiales", "procure to pay P2P purchasing"),
      role("sd", "SAP SD · Sales & distribution", "SAP SD · Vertrieb und Versand", "SAP SD · Ventas y distribución", "order to cash OTC O2C"),
      role("gts", "SAP GTS · International trade", "SAP GTS · Außenhandel und Zoll", "SAP GTS · Comercio exterior y aduanas"),
      role("ariba", "SAP Ariba · Strategic sourcing", "SAP Ariba · Strategischer Einkauf", "SAP Ariba · Compras estratégicas", "S2P procurement"),
      role("fieldglass", "SAP Fieldglass · External workforce", "SAP Fieldglass · Externe Fachkräfte", "SAP Fieldglass · Personal externo"),
      role("cx", "SAP CX / CRM · Customer experience", "SAP CX / CRM · Kundenmanagement", "SAP CX / CRM · Gestión de clientes", "commerce service cloud"),
      role("service", "SAP Service / CS · Field service", "SAP Service / CS · Kundendienst", "SAP Service / CS · Servicio técnico", "FSM"),
      role("retail", "SAP Retail · Merchandise management", "SAP Retail · Warenwirtschaft", "SAP Retail · Gestión comercial"),
    ],
  },
  {
    id: "finance",
    title: label("SAP finance & HR", "SAP Finanzen & Personal", "Finanzas y RR. HH. en SAP"),
    roles: [
      role("fi", "SAP FI · Financial accounting", "SAP FI · Finanzbuchhaltung", "SAP FI · Contabilidad financiera", "GL AP AR AA"),
      role("co", "SAP CO · Controlling", "SAP CO · Controlling", "SAP CO · Control de gestión", "product costing COPA CO-PA"),
      role("fico", "SAP FI/CO lead", "SAP FI/CO Teilprojektleitung", "Responsable de SAP FI/CO", "FICO FI-CO record to report R2R"),
      role("cfin", "SAP Central Finance", "SAP Central Finance", "SAP Central Finance", "CFIN"),
      role("group", "SAP Group Reporting & consolidation", "SAP Group Reporting & Konsolidierung", "SAP Group Reporting y consolidación", "BPC"),
      role("trm", "SAP Treasury & Risk Management", "SAP Treasury & Risikomanagement", "SAP Tesorería y gestión de riesgos", "TRM cash"),
      role("tax", "SAP tax & e-invoicing", "SAP Steuern & E-Rechnung", "SAP Fiscalidad y factura electrónica", "DRC"),
      role("brim", "SAP BRIM · Billing & revenue", "SAP BRIM · Abrechnung und Erlöse", "SAP BRIM · Facturación e ingresos", "FI-CA"),
      role("hcm", "SAP HCM & payroll", "SAP HCM & Entgeltabrechnung", "SAP HCM y nóminas", "HR PY"),
      role("sf", "SAP SuccessFactors", "SAP SuccessFactors", "SAP SuccessFactors", "HR employee central talent"),
      role("concur", "SAP Concur · Travel & expenses", "SAP Concur · Reisekosten", "SAP Concur · Viajes y gastos"),
    ],
  },
  {
    id: "technology",
    title: label("SAP architecture & engineering", "SAP Architektur & Entwicklung", "Arquitectura y desarrollo SAP"),
    roles: [
      role("architect", "SAP S/4HANA solution architect", "SAP S/4HANA Lösungsarchitektur", "Arquitectura de soluciones SAP S/4HANA", "S4 Hana cloud public private ECC"),
      role("enterprise", "Enterprise architect · SAP LeanIX", "Unternehmensarchitektur · SAP LeanIX", "Arquitectura empresarial · SAP LeanIX"),
      role("btp", "SAP BTP architect", "SAP BTP Architektur", "Arquitectura SAP BTP", "CAP clean core"),
      role("integration", "SAP Integration Suite / CPI", "SAP Integration Suite / CPI", "SAP Integration Suite / CPI", "interfaces PI PO BTP EDI middleware"),
      role("abap", "SAP ABAP developer", "SAP ABAP Entwicklung", "Desarrollo SAP ABAP", "RAP CDS ABAP OO"),
      role("fiori", "SAP Fiori / UI5 developer", "SAP Fiori / UI5 Entwicklung", "Desarrollo SAP Fiori / UI5"),
      role("basis", "SAP Basis & HANA administration", "SAP Basis & HANA Administration", "Administración SAP Basis y HANA", "DBA"),
      role("rise", "RISE with SAP · Cloud migration", "RISE with SAP · Cloud-Migration", "RISE with SAP · Migración a la nube", "infrastructure"),
      role("security", "SAP security & authorisations", "SAP Sicherheit & Berechtigungen", "Seguridad y autorizaciones SAP", "IAM identity"),
      role("grc", "SAP GRC · Risk & compliance", "SAP GRC · Risiko & Compliance", "SAP GRC · Riesgos y cumplimiento", "audit SoD"),
      role("alm", "SAP Cloud ALM / Solution Manager", "SAP Cloud ALM / Solution Manager", "SAP Cloud ALM / Solution Manager", "SolMan"),
      role("automation", "SAP Build & automation", "SAP Build & Automatisierung", "SAP Build y automatización", "workflow RPA"),
    ],
  },
  {
    id: "executive",
    title: label("Interim executives & finance", "Interim-Management & Finanzen", "Dirección interina y finanzas"),
    roles: [
      role("cfo", "Interim CFO · Chief financial officer", "Interim-CFO · Finanzleitung", "CFO interino · Dirección financiera", "finance director"),
      role("coo", "Interim COO · Operations", "Interim-COO · Operative Leitung", "COO interino · Dirección de operaciones"),
      role("ceo", "Interim CEO / Managing director", "Interim-CEO / Geschäftsführung", "CEO interino / Dirección general"),
      role("cio", "Interim CIO · Information systems", "Interim-CIO · IT-Leitung", "CIO interino · Dirección de sistemas"),
      role("cto", "Interim CTO · Technology", "Interim-CTO · Technische Leitung", "CTO interino · Dirección tecnológica"),
      role("cpo", "Interim CPO · Procurement", "Interim-CPO · Einkaufsleitung", "CPO interino · Dirección de compras"),
      role("chro", "Interim CHRO · Human resources", "Interim-CHRO · Personalleitung", "CHRO interino · Dirección de RR. HH."),
      role("cro", "Chief restructuring officer", "Leitung Restrukturierung", "Dirección de reestructuración", "CRO turnaround"),
      role("finance-director", "Finance director", "Kaufmännische Leitung", "Dirección de finanzas"),
      role("controlling", "Financial controller", "Finanzcontrolling", "Control de gestión financiera"),
      role("plant-controller", "Plant controller", "Werkscontrolling", "Control de gestión de planta"),
      role("fpa", "FP&A · Financial planning & analysis", "FP&A · Finanzplanung und Analyse", "FP&A · Planificación y análisis financiero"),
      role("treasury", "Treasury & working capital", "Treasury & Liquiditätsmanagement", "Tesorería y capital circulante"),
      role("accounting", "Accounting & group reporting", "Rechnungswesen & Konzernabschluss", "Contabilidad y consolidación", "IFRS"),
      role("finance-transformation", "Finance transformation lead", "Leitung Finanztransformation", "Dirección de transformación financiera", "shared services SSC"),
    ],
  },
  {
    id: "supply",
    title: label("Supply chain & logistics", "Lieferkette & Logistik", "Cadena de suministro y logística"),
    roles: [
      role("scm", "Supply chain director", "Leitung Supply Chain", "Dirección de cadena de suministro", "CSCO SCM"),
      role("planning", "Planning cluster lead", "Leitung Planungscluster", "Responsable del área de planificación"),
      role("planning-ba", "Business analyst · Supply planning & performance", "Business Analyst · Planung & Leistungssteuerung", "Analista de negocio · Planificación y rendimiento", "supply chain planning performance management KPI"),
      role("sop", "S&OP / IBP manager", "Leitung S&OP / IBP", "Responsable de S&OP / IBP", "sales operations planning"),
      role("demand", "Demand planner", "Bedarfsplanung", "Planificación de demanda"),
      role("supply-planner", "Supply & inventory planner", "Versorgungs- und Bestandsplanung", "Planificación de suministro e inventario"),
      role("material", "Materials planner", "Materialdisposition", "Planificación de materiales", "MRP"),
      role("logistics", "Logistics manager", "Logistikleitung", "Dirección de logística"),
      role("warehouse", "Warehouse manager", "Lagerleitung", "Responsable de almacén", "WMS"),
      role("transport", "Transport & freight manager", "Transport- und Frachtleitung", "Responsable de transporte y fletes", "TMS 3PL"),
      role("customs", "Customs & trade compliance", "Zoll und Außenhandel", "Aduanas y comercio exterior"),
      role("sourcing", "Strategic buyer / category manager", "Strategischer Einkauf / Warengruppenmanagement", "Compras estratégicas y gestión de categorías", "procurement sourcing"),
      role("orders", "Customer service & order fulfilment", "Kundenservice und Auftragsabwicklung", "Atención al cliente y gestión de pedidos", "order to delivery OTD"),
    ],
  },
  {
    id: "operations",
    title: label("Plant operations & quality", "Werksbetrieb & Qualität", "Operaciones de planta y calidad"),
    roles: [
      role("plant", "Plant manager", "Werksleitung", "Dirección de planta", "site manager factory"),
      role("production", "Production manager", "Produktionsleitung", "Responsable de producción"),
      role("scheduler", "Production planner", "Fertigungsplanung", "Planificación de fabricación"),
      role("lean", "Operational excellence / Lean lead", "Leitung Operational Excellence / Lean", "Responsable de excelencia operativa / Lean", "six sigma continuous improvement"),
      role("industrial", "Industrial engineer", "Industrial Engineering", "Ingeniería industrial", "process engineering"),
      role("industrialisation", "Industrialisation & launch manager", "Industrialisierung und Anlaufmanagement", "Industrialización y lanzamiento", "ramp up automotive"),
      role("maintenance", "Maintenance manager", "Leitung Instandhaltung", "Responsable de mantenimiento"),
      role("quality", "Quality manager", "Qualitätsleitung", "Dirección de calidad", "IATF ISO"),
      role("supplier", "Supplier quality & development engineer", "Lieferantenqualität und -entwicklung", "Ingeniería de calidad y desarrollo de proveedores", "SQE SQA APQP PPAP"),
      role("audit", "Process auditor", "Prozessaudit", "Auditoría de procesos", "VDA 6.3 IATF"),
      role("recovery", "Supplier recovery lead", "Leitung Lieferantenstabilisierung", "Responsable de recuperación de proveedores", "expediting task force"),
      role("safety", "Health, safety & environment manager", "Leitung Arbeits- und Umweltschutz", "Responsable de seguridad, salud y medioambiente", "HSE EHS"),
    ],
  },
  {
    id: "delivery",
    title: label("Programme delivery & change", "Programmleitung & Veränderung", "Dirección de programas y cambio"),
    roles: [
      role("programme", "SAP S/4HANA programme director", "SAP S/4HANA Programmleitung", "Dirección de programa SAP S/4HANA", "program manager"),
      role("project", "SAP project manager", "SAP Projektleitung", "Dirección de proyectos SAP", "activate agile scrum"),
      role("pmo", "PMO lead / analyst", "PMO Leitung / Analyse", "Responsable / analista de PMO"),
      role("workstream", "Workstream lead", "Teilprojektleitung", "Responsable de área de proyecto", "cluster lead"),
      role("process", "Global process owner", "Globale Prozessverantwortung", "Responsable global de procesos", "GPO"),
      role("ba", "Business analyst", "Business Analyst", "Analista de negocio", "requirements process analyst"),
      role("rollout", "Site rollout lead", "Standortleitung Rollout", "Responsable de implantación local"),
      role("test", "Test manager / UAT lead", "Testmanagement / UAT-Leitung", "Responsable de pruebas / UAT", "SIT Tricentis Tosca QA"),
      role("cutover", "Cutover manager", "Cutover-Management", "Responsable de transición a producción", "go live"),
      role("change", "Change & communications lead", "Change Management & Kommunikation", "Gestión del cambio y comunicación", "OCM"),
      role("training", "SAP trainer / key user", "SAP Schulung / Key User", "Formación SAP / Usuario clave", "enable now"),
      role("support", "Hypercare & support lead", "Leitung Hypercare & Support", "Responsable de soporte tras el arranque", "AMS service delivery"),
    ],
  },
  {
    id: "data",
    title: label("Data, analytics & integration", "Daten, Analysen & Integration", "Datos, análisis e integración"),
    roles: [
      role("migration", "SAP data migration lead", "Leitung SAP Datenmigration", "Responsable de migración de datos SAP", "LTMC LSMW BODS ETL"),
      role("mdg", "SAP MDG · Master data governance", "SAP MDG · Stammdatenmanagement", "SAP MDG · Gobierno de datos maestros", "MDM"),
      role("data-quality", "Data quality & stewardship", "Datenqualität und Datenpflege", "Calidad y gestión de datos"),
      role("bw", "SAP BW/4HANA developer", "SAP BW/4HANA Entwicklung", "Desarrollo SAP BW/4HANA", "business warehouse"),
      role("sac", "SAP Analytics Cloud", "SAP Analytics Cloud", "SAP Analytics Cloud", "SAC dashboards"),
      role("datasphere", "SAP Datasphere / Business Data Cloud", "SAP Datasphere / Business Data Cloud", "SAP Datasphere / Business Data Cloud", "BDC"),
      role("signavio", "SAP Signavio · Process mining", "SAP Signavio · Prozessanalyse", "SAP Signavio · Minería de procesos"),
      role("bi", "Power BI & reporting specialist", "Power BI & Berichtswesen", "Especialista en Power BI e informes", "business intelligence dashboard"),
      role("engineer", "Data engineer / architect", "Datenengineering / Datenarchitektur", "Ingeniería / arquitectura de datos"),
      role("analyst", "Data & performance analyst", "Daten- und Leistungsanalyse", "Análisis de datos y rendimiento", "KPI"),
      role("edi", "EDI & interface specialist", "EDI- und Schnittstellenmanagement", "Especialista en EDI e interfaces", "IDoc B2B"),
    ],
  },
];

export const otherRole = role("other", "Other specialism", "Anderes Fachgebiet", "Otra especialidad");
export const networkRoles = [...roleGroups.flatMap(group => group.roles), otherRole];
export const rolesById = new Map(networkRoles.map(item => [item.id, item]));

export function findRoles(search: string) {
  const clean = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const terms = search.split(/\s+/).map(clean).filter(Boolean);
  if (!terms.length) return roleGroups;
  return roleGroups.map(group => ({
    ...group,
    roles: group.roles.filter(item => {
      const corpus = [item.id, item.en, item.de, item.es, item.keywords];
      if (["ewm", "tm", "ewm-tm", "wm", "warehouse", "transport", "logistics", "customs"].includes(item.id)) {
        corpus.push("logistics", "logistik", "logística");
      }
      if (["manufacturing", "logistics", "finance", "technology"].includes(group.id)) corpus.push("SAP");
      const words = corpus.flatMap(value => value.split(/[^a-z0-9]+/i).map(clean));
      return terms.every(term => term.length === 2 ? words.includes(term) : corpus.some(value => clean(value).includes(term)));
    }),
  })).filter(group => group.roles.length);
}
