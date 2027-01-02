export type Locale = "en" | "de" | "es";

// Keep existing deep links while describing the work the client wants to discuss.
export const engagementTopics = new Map([
  ["pp-qm", { en: "Production and quality", de: "Produktion und Qualität", es: "Producción y calidad" }],
  ["ewm-tm", { en: "Warehouse and transport", de: "Lager und Transport", es: "Almacén y transporte" }],
  ["fico", { en: "Finance and controlling", de: "Finanzen und Controlling", es: "Finanzas y control de gestión" }],
  ["migration", { en: "SAP data migration", de: "SAP-Datenmigration", es: "Migración de datos SAP" }],
  ["planning", { en: "Production scheduling", de: "Produktionsplanung", es: "Programación de la producción" }],
  ["planning-ba", { en: "Capacity planning", de: "Kapazitätsplanung", es: "Planificación de capacidad" }],
  ["logistics", { en: "Material flow", de: "Materialfluss", es: "Flujo de materiales" }],
  ["supplier", { en: "Supplier recovery", de: "Lieferfähigkeit sichern", es: "Recuperación del suministro" }],
  ["cfo", { en: "Finance transition", de: "Übergang im Finanzbereich", es: "Transición financiera" }],
  ["coo", { en: "Operations turnaround", de: "Betrieb stabilisieren", es: "Estabilización operativa" }],
  ["plant", { en: "Plant leadership transition", de: "Wechsel der Werksleitung", es: "Relevo en dirección de planta" }],
  ["programme", { en: "Programme governance", de: "Programmsteuerung", es: "Gobierno del programa" }],
]);

export const expertiseAreas = [
  { id: "sap", image: "assembly" },
  { id: "operations", image: "warehouse" },
  { id: "leadership", image: "finance" },
] as const;

export type Expertise = {
  code: string;
  title: string;
  summary: string;
  details: string[];
  situation: string;
  assignment: string;
  outputs: string;
  start: string;
};

const expertiseByLocale: Record<Locale, Expertise[]> = {
  en: [
    {
      code: "01 / SAP",
      title: "SAP & Business Transformation",
      summary: "From SAP S/4HANA design to go-live, we connect production planning, warehouse operations and finance.",
      details: ["SAP and ERP transformation", "Planning and process improvement", "Business analysis", "Data and Power BI reporting", "Workstream coordination"],
      situation: "An SAP programme changes how planning, production or finance works. Business requirements, operational data and decisions need to stay connected.",
      assignment: "We map what happens to a production order across SAP, the warehouse and finance. We then test the revised process with the people who use it.",
      outputs: "Depending on the scope: documented requirements, process maps, reporting specifications, agreed dashboards or a workstream plan with clear owners.",
      start: "We choose one process with the client, agree how to measure it and identify which sites, SAP modules and data it touches.",
    },
    {
      code: "02 / OPERATIONS",
      title: "Operations & Supply Chain",
      summary: "We help plants keep materials moving, resolve shortages with suppliers and get deliveries back on schedule.",
      details: ["Production and operations leadership", "Supply chain planning", "Customer service and order-to-delivery", "Inventory and logistics", "Operational stabilisation"],
      situation: "Planning is under pressure, delivery priorities are changing, or a production or logistics team needs additional experience during a period of transition.",
      assignment: "We work with the plant and suppliers to identify which shortages put deliveries at risk, agree recovery dates and test a daily planning routine.",
      outputs: "Depending on the scope: an operational assessment, prioritised improvement actions, planning routines, clearer responsibilities or a practical handover plan.",
      start: "We compare the production plan with orders, available stock and supplier commitments to see where deliveries first slip.",
    },
    {
      code: "03 / LEADERSHIP",
      title: "Interim Leadership & Finance",
      summary: "We take on defined leadership responsibilities during transitions in finance, plant operations and programme management.",
      details: ["Interim management", "Finance and controlling", "Programme and project leadership", "Transformation PMO", "Business and operational coordination"],
      situation: "A key role is temporarily vacant, reporting needs greater structure, or a transformation programme requires experienced leadership and coordination.",
      assignment: "We lead an agreed transition in finance, plant operations or programme management. We stabilise reporting, resolve outstanding decisions and prepare the team taking over.",
      outputs: "Depending on the scope: a transition plan, management reporting, a decision and risk register, programme routines or documented knowledge transfer.",
      start: "We agree which decisions we can make, what the board needs to see and how the handover will work.",
    },
  ],
  de: [
    {
      code: "01 / SAP",
      title: "SAP & Unternehmenstransformation",
      summary: "Von der Konzeption bis zum Start mit SAP S/4HANA verbinden wir Produktionsplanung, Lagerlogistik und Finanzwesen.",
      details: ["SAP- und ERP-Transformation", "Planung und Prozessverbesserung", "Business-Analyse", "Daten und Power-BI-Reporting", "Koordination von Teilprojekten"],
      situation: "Ein SAP-Programm verändert Abläufe in Planung, Produktion oder Finance. Fachliche Anforderungen, operative Daten und Entscheidungen müssen aufeinander abgestimmt bleiben.",
      assignment: "Wir verfolgen einen Fertigungsauftrag durch SAP, Lager und Finanzbuchhaltung. Den geänderten Prozess testen wir mit den Mitarbeitenden, die ihn täglich nutzen.",
      outputs: "Je nach Auftrag: dokumentierte Anforderungen, Prozessdarstellungen, Reporting-Spezifikationen, abgestimmte Dashboards oder ein Teilprojektplan mit klaren Verantwortlichkeiten.",
      start: "Wir wählen mit dem Kunden einen Prozess, legen Messgrößen fest und klären, welche Werke, SAP-Module und Daten betroffen sind.",
    },
    {
      code: "02 / OPERATIONS",
      title: "Operations & Supply Chain",
      summary: "Wir sichern den Materialfluss im Werk, beheben Engpässe mit Lieferanten und bringen Lieferungen wieder in den Zeitplan.",
      details: ["Produktions- und Betriebsleitung", "Supply-Chain-Planung", "Kundenservice und Order-to-Delivery", "Bestände und Logistik", "Operative Stabilisierung"],
      situation: "Die Planung steht unter Druck, Lieferprioritäten ändern sich oder ein Produktions- beziehungsweise Logistikteam benötigt zusätzliche Erfahrung in einer Übergangsphase.",
      assignment: "Mit Werk und Lieferanten klären wir, welche Fehlteile die Liefertermine gefährden. Wir vereinbaren Nachlieferungen und erproben einen täglichen Planungsablauf.",
      outputs: "Je nach Auftrag: eine operative Bestandsaufnahme, priorisierte Verbesserungsmaßnahmen, Planungsroutinen, klarere Zuständigkeiten oder ein praxisnaher Übergabeplan.",
      start: "Wir vergleichen den Produktionsplan mit Bestellungen, Beständen und Lieferzusagen und ermitteln, wo Verzögerungen entstehen.",
    },
    {
      code: "03 / FÜHRUNG",
      title: "Interim Management & Finance",
      summary: "Wir übernehmen auf Zeit vereinbarte Führungsaufgaben in Finanzen, Werksleitung und Programmsteuerung.",
      details: ["Interim Management", "Finance und Controlling", "Programm- und Projektleitung", "Transformations-PMO", "Betriebliche und operative Koordination"],
      situation: "Eine Schlüsselposition ist vorübergehend unbesetzt, das Berichtswesen braucht mehr Struktur oder ein Transformationsprogramm benötigt erfahrene Führung und Koordination.",
      assignment: "Wir steuern den Übergang in Finanzen, Werksleitung oder Programmmanagement. Wir sichern die Berichterstattung, klären offene Entscheidungen und bereiten die Übergabe vor.",
      outputs: "Je nach Auftrag: ein Übergangsplan, Managementberichte, eine Entscheidungs- und Risikoübersicht, regelmäßige Programmabstimmungen oder dokumentierter Wissenstransfer.",
      start: "Wir vereinbaren den Entscheidungsspielraum, die Berichte für die Geschäftsleitung und den Ablauf der Übergabe.",
    },
  ],
  es: [
    {
      code: "01 / SAP",
      title: "SAP y transformación empresarial",
      summary: "Conectamos la planificación de producción, el almacén y las finanzas desde el diseño de SAP S/4HANA hasta la puesta en marcha.",
      details: ["Transformación SAP y ERP", "Planificación y mejora de procesos", "Análisis de negocio", "Datos e informes con Power BI", "Coordinación de líneas de trabajo"],
      situation: "Un programa SAP cambia la forma de trabajar en planificación, producción o finanzas. Las necesidades del negocio, los datos operativos y las decisiones deben mantenerse alineados.",
      assignment: "Seguimos una orden de producción por SAP, el almacén y finanzas. Después probamos el proceso revisado con quienes lo utilizan a diario.",
      outputs: "Según el alcance: requisitos documentados, mapas de procesos, especificaciones de informes, cuadros de mando acordados o un plan de trabajo con responsables definidos.",
      start: "Elegimos un proceso con el cliente, acordamos cómo medirlo e identificamos las plantas, módulos SAP y datos implicados.",
    },
    {
      code: "02 / OPERACIONES",
      title: "Operaciones y cadena de suministro",
      summary: "Aseguramos el flujo de materiales, resolvemos faltantes con los proveedores y ayudamos a recuperar los plazos de entrega.",
      details: ["Dirección de producción y operaciones", "Planificación de la cadena de suministro", "Atención al cliente y gestión del pedido a la entrega", "Inventario y logística", "Estabilización operativa"],
      situation: "La planificación está bajo presión, cambian las prioridades de entrega o un equipo de producción o logística necesita experiencia adicional durante una transición.",
      assignment: "Junto con la planta y los proveedores identificamos qué faltantes ponen en riesgo las entregas. Acordamos fechas de reposición y probamos una rutina diaria de planificación.",
      outputs: "Según el alcance: un diagnóstico operativo, acciones de mejora priorizadas, rutinas de planificación, responsabilidades más claras o un plan práctico de traspaso.",
      start: "Comparamos el plan de producción con los pedidos, las existencias y los compromisos de proveedores para localizar el origen de los retrasos.",
    },
    {
      code: "03 / DIRECCIÓN",
      title: "Dirección interina y finanzas",
      summary: "Asumimos responsabilidades de dirección durante las transiciones en finanzas, operaciones de planta y gestión de programas.",
      details: ["Dirección interina", "Finanzas y control de gestión", "Dirección de programas y proyectos", "Oficina de proyectos de transformación (PMO)", "Coordinación empresarial y operativa"],
      situation: "Un puesto clave está temporalmente vacante, los informes necesitan más estructura o un programa de transformación requiere dirección y coordinación con experiencia.",
      assignment: "Dirigimos la transición en finanzas, operaciones de planta o gestión del programa. Estabilizamos los informes, resolvemos decisiones pendientes y preparamos el relevo.",
      outputs: "Según el alcance: un plan de transición, informes de gestión, un registro de decisiones y riesgos, rutinas de seguimiento del programa o transferencia de conocimiento documentada.",
      start: "Acordamos qué decisiones podemos tomar, qué necesita conocer la dirección y cómo organizaremos el traspaso.",
    },
  ],
};

const processByLocale = {
  en: [
    { number: "01", title: "Define", text: "Clarify the requirement, scope, expected outputs, working model and client dependencies." },
    { number: "02", title: "Form the team", text: "Bring plant, finance and technology specialists together around a shared delivery plan." },
    { number: "03", title: "Mobilise", text: "Align responsibilities, engagement arrangements, onboarding and reporting." },
    { number: "04", title: "Oversee", text: "Maintain agreed progress reviews, coordinate issues and manage changes as the work develops." },
    { number: "05", title: "Hand over", text: "Verify the result with the client and hand over working routines, documentation and any open decisions." },
  ],
  de: [
    { number: "01", title: "Auftrag klären", text: "Anforderungen, Leistungsumfang, erwartete Arbeitsergebnisse, Arbeitsmodell und Mitwirkung des Kunden abstimmen." },
    { number: "02", title: "Projektteam bilden", text: "Fachleute aus Werk, Finanzen und IT auf einen gemeinsamen Umsetzungsplan abstimmen." },
    { number: "03", title: "Einsatz vorbereiten", text: "Verantwortlichkeiten, vertragliche Rahmenbedingungen, Einarbeitung und Berichterstattung abstimmen." },
    { number: "04", title: "Umsetzung begleiten", text: "Vereinbarte Fortschrittsgespräche führen, Probleme koordinieren und Änderungen im Projektverlauf abstimmen." },
    { number: "05", title: "Übergeben", text: "Das Ergebnis mit dem Kunden prüfen und Abläufe, Dokumentation und offene Entscheidungen übergeben." },
  ],
  es: [
    { number: "01", title: "Definir", text: "Aclarar la necesidad, el alcance, los entregables previstos, el modelo de trabajo y las aportaciones necesarias del cliente." },
    { number: "02", title: "Formar el equipo", text: "Reunir a especialistas de planta, finanzas y tecnología para acordar un plan común de trabajo." },
    { number: "03", title: "Preparar el inicio", text: "Acordar responsabilidades, condiciones de colaboración, incorporación e informes de seguimiento." },
    { number: "04", title: "Acompañar la ejecución", text: "Mantener las revisiones de avance acordadas, coordinar incidencias y gestionar los cambios durante el trabajo." },
    { number: "05", title: "Hacer el traspaso", text: "Verificar el resultado con el cliente y transferir los procedimientos, la documentación y las decisiones pendientes." },
  ],
};

const content = {
  en: {
    engagementModels: [
      { number: "01", title: "Transformation programme", text: "We coordinate an agreed programme across sites and disciplines, with shared milestones and a clear handover to operations." },
      { number: "02", title: "Workstream delivery", text: "An integrated team takes on a defined outcome, such as getting SAP production planning and warehouse processes ready for go-live." },
      { number: "03", title: "Interim leadership", text: "An experienced leader takes responsibility for agreed decisions, stabilisation and the transition to the permanent team." },
    ],
    clientServices: [
      { title: "Scope and responsibilities", text: "Agree the work, intended outputs, decision owners and client dependencies. Define what DeepBridge and each professional will coordinate or deliver." },
      { title: "Team and delivery plan", text: "Bring the relevant disciplines together and agree deliverables, access, decision points and acceptance criteria." },
      { title: "Progress and escalation", text: "Agree review points and reporting. Keep decisions, emerging issues and changes visible, with a named route for escalation." },
      { title: "Handover and continuity", text: "Test the new routine with the client team, document decisions and agree who will take over each outstanding action." },
    ],
    clientInputs: ["The operating challenge and required work", "Expected start, duration and immediate priorities", "Project location, travel and working model", "Required expertise and languages", "Decision owners, available data and dependencies", "Commercial parameters and onboarding requirements"],
    consultantExpectations: ["Clear assignment context and responsibilities", "Open discussion of rates and engagement arrangements", "Realistic travel and onsite expectations", "Agreed scope, invoicing and acceptance criteria", "Coordinated onboarding and agreed reporting", "Continued contact, issue coordination and planned handover"],
    consultantInformation: ["Relevant project experience and areas of expertise", "Location, availability and languages", "Professional profile or optional LinkedIn link", "Preferred working model and travel availability", "Rate expectations, discussed for a relevant assignment", "Company, invoicing and work-authorisation details at the appropriate stage"],
    consultantJourney: [
      { title: "Introduce your business", text: "Tell us what your consultancy delivers, where you work and when you could start." },
      { title: "Plan the work", text: "Together we review a client challenge, the disciplines involved and the result your business could deliver." },
      { title: "Agree the scope", text: "We discuss deliverables, decision owners, timing, travel and fees with you." },
      { title: "Prepare to start", text: "We confirm the agreement and check business details and evidence of your own insurance in the portal." },
      { title: "Deliver and hand over", text: "We review progress together. You test the change with the client team and hand over the agreed work." },
    ],
    principles: [
      { title: "Understand the assignment", text: "Start with the work and the operating environment. Good scope makes responsibilities and the expertise required easier to define." },
      { title: "Choose relevant experience", text: "Consider what a professional has done, how they work and where their experience fits the assignment." },
      { title: "Remain involved", text: "Agree how progress is reviewed and how issues, changes and continuity will be coordinated throughout the engagement." },
      { title: "Make the handover practical", text: "Plan the transfer of knowledge and responsibility so that the client team can carry the work forward." },
    ],
    operatingRegions: [
      { city: "london", name: "London", detail: "UK company base and a connection to clients and professionals across Europe." },
      { city: "munich", name: "Munich", detail: "A strategic focus for developing relationships around German industrial programmes." },
      { city: "madrid", name: "Madrid", detail: "A strategic focus for connections with Spain and wider European project delivery." },
    ],
  },
  de: {
    engagementModels: [
      { number: "01", title: "Transformationsprogramm", text: "Wir koordinieren das vereinbarte Programm über Standorte und Fachbereiche hinweg, mit gemeinsamen Meilensteinen und klarer Übergabe an den Betrieb." },
      { number: "02", title: "Arbeitspaket", text: "Ein Team verantwortet ein konkretes Ergebnis, etwa die Vorbereitung von SAP-Produktionsplanung und Lagerprozessen auf den Produktivstart." },
      { number: "03", title: "Interimsführung", text: "Eine erfahrene Führungskraft übernimmt vereinbarte Entscheidungen, stabilisiert den Betrieb und begleitet die Übergabe an das bestehende Team." },
    ],
    clientServices: [
      { title: "Auftrag und Verantwortung", text: "Aufgaben, angestrebte Arbeitsergebnisse, Entscheidungsbefugnisse und Mitwirkung des Kunden abstimmen. Festlegen, was DeepBridge und die einzelnen Fachleute koordinieren oder umsetzen." },
      { title: "Team und Umsetzungsplan", text: "Fachbereiche zusammenbringen und Arbeitsergebnisse, Zugänge, Entscheidungen und Abnahmekriterien festlegen." },
      { title: "Fortschritt und Eskalation", text: "Fortschrittsgespräche und Berichterstattung vereinbaren. Entscheidungen, aufkommende Probleme und Änderungen transparent halten und einen Eskalationsweg benennen." },
      { title: "Übergabe und Kontinuität", text: "Neue Abläufe mit dem Team prüfen, Entscheidungen festhalten und Verantwortliche für offene Punkte benennen." },
    ],
    clientInputs: ["Operative Herausforderung und konkrete Aufgaben", "Geplanter Beginn, Dauer und erste Prioritäten", "Projektstandort, Reisetätigkeit und Arbeitsmodell", "Benötigte Expertise und Sprachen", "Entscheidungsverantwortliche, verfügbare Daten und Abhängigkeiten", "Kommerzielle Rahmenbedingungen und Anforderungen an die Einarbeitung"],
    consultantExpectations: ["Klarer Auftragskontext und eindeutige Verantwortlichkeiten", "Offener Austausch zu Honorar und vertraglichen Rahmenbedingungen", "Realistische Reise- und Präsenzanforderungen", "Direkte Kommunikation im Auswahlprozess", "Koordinierte Einarbeitung und vereinbarte Berichterstattung", "Fortlaufender Austausch, Problemkoordination und geplante Übergabe"],
    consultantInformation: ["Relevante Projekterfahrung und Fachgebiete", "Standort, Verfügbarkeit und Sprachen", "Berufliches Profil oder optional ein LinkedIn-Link", "Bevorzugtes Arbeitsmodell und Reisebereitschaft", "Honorarvorstellungen im Gespräch über einen passenden Einsatz", "Unternehmens-, Rechnungs- und Arbeitserlaubnisangaben zum geeigneten Zeitpunkt"],
    consultantJourney: [
      { title: "Beratung vorstellen", text: "Beschreiben Sie Ihre Leistungen, Ihre Einsatzregion und Ihre Verfügbarkeit." },
      { title: "Arbeit planen", text: "Gemeinsam klären wir die Aufgabe des Kunden, die Fachgebiete und Ihren konkreten Beitrag." },
      { title: "Umfang abstimmen", text: "Wir vereinbaren Ergebnisse, Zuständigkeiten, Zeitplan, Reisen und Honorar." },
      { title: "Start vorbereiten", text: "Wir klären den Vertrag und prüfen im Portal Ihre Unternehmensdaten und die Nachweise Ihrer eigenen Versicherungen." },
      { title: "Umsetzen und übergeben", text: "Wir prüfen den Fortschritt gemeinsam. Sie testen die Änderung mit dem Kunden und übergeben die vereinbarten Ergebnisse." },
    ],
    principles: [
      { title: "Den Auftrag verstehen", text: "Ausgangspunkt sind die Aufgabe und das betriebliche Umfeld. Ein klarer Umfang hilft, Verantwortung und benötigte Expertise zu bestimmen." },
      { title: "Passende Erfahrung auswählen", text: "Wir betrachten die bisherigen Aufgaben, die Arbeitsweise und die Erfahrung einer Fachkraft im Hinblick auf den konkreten Einsatz." },
      { title: "Die Umsetzung begleiten", text: "Wir vereinbaren, wie Fortschritte besprochen und Probleme, Änderungen sowie Kontinuität während des Einsatzes koordiniert werden." },
      { title: "Die Übergabe vorbereiten", text: "Wir planen die Weitergabe von Wissen und Verantwortung, damit das Kundenteam die Arbeit weiterführen kann." },
    ],
    operatingRegions: [
      { city: "london", name: "London", detail: "Sitz der britischen Gesellschaft und Verbindung zu Kunden und Fachleuten in Europa." },
      { city: "munich", name: "München", detail: "Strategischer Fokus für den Aufbau von Beziehungen rund um Industrieprojekte in Deutschland." },
      { city: "madrid", name: "Madrid", detail: "Strategischer Fokus für Verbindungen nach Spanien und die Zusammenarbeit in europäischen Projekten." },
    ],
  },
  es: {
    engagementModels: [
      { number: "01", title: "Programa de transformación", text: "Coordinamos el programa entre plantas y áreas con hitos comunes y un traspaso claro a operaciones." },
      { number: "02", title: "Ejecución por áreas", text: "Un equipo asume un resultado concreto, como preparar la planificación de producción y el almacén para la puesta en marcha de SAP." },
      { number: "03", title: "Dirección interina", text: "Un responsable con experiencia asume las decisiones acordadas, estabiliza la operación y organiza el traspaso al equipo permanente." },
    ],
    clientServices: [
      { title: "Alcance y responsabilidades", text: "Acordar el trabajo, los entregables previstos, quién toma las decisiones y las aportaciones del cliente. Definir qué coordinará o ejecutará DeepBridge y cada profesional." },
      { title: "Equipo y plan de ejecución", text: "Reunir las áreas y acordar entregables, accesos, decisiones y criterios de aceptación." },
      { title: "Seguimiento y escalado de incidencias", text: "Acordar revisiones e informes de avance. Mantener visibles las decisiones, las incidencias y los cambios, con un cauce definido para su escalado." },
      { title: "Traspaso y continuidad", text: "Comprobar el proceso con el equipo del cliente, documentar decisiones y asignar las acciones pendientes." },
    ],
    clientInputs: ["El reto operativo y el trabajo necesario", "Inicio previsto, duración y prioridades inmediatas", "Ubicación del proyecto, desplazamientos y modelo de trabajo", "Especialización e idiomas necesarios", "Responsables de las decisiones, datos disponibles y dependencias", "Condiciones comerciales y requisitos de incorporación"],
    consultantExpectations: ["Contexto del encargo y responsabilidades claros", "Conversación abierta sobre honorarios y condiciones de colaboración", "Expectativas realistas de desplazamiento y presencia", "Alcance, facturación y criterios de aceptación acordados", "Incorporación coordinada e informes de seguimiento acordados", "Contacto continuo, coordinación de incidencias y traspaso planificado"],
    consultantInformation: ["Experiencia relevante en proyectos y áreas de especialización", "Ubicación, disponibilidad e idiomas", "Perfil profesional o enlace opcional a LinkedIn", "Modelo de trabajo preferido y disponibilidad para viajar", "Expectativas de honorarios, tratadas para un encargo concreto", "Datos de empresa, facturación y autorización de trabajo en la fase correspondiente"],
    consultantJourney: [
      { title: "Presentar su actividad", text: "Describa los servicios de su consultoría, dónde trabaja y cuándo podría empezar." },
      { title: "Planificar el trabajo", text: "Revisamos juntos el reto del cliente, las áreas implicadas y el resultado que puede aportar." },
      { title: "Acordar el alcance", text: "Definimos entregables, responsables, calendario, desplazamientos y honorarios." },
      { title: "Preparar el inicio", text: "Confirmamos el contrato y verificamos los datos de su actividad y los certificados de sus propios seguros en el portal." },
      { title: "Ejecutar y entregar", text: "Revisamos juntos el avance. Usted comprueba los cambios con el cliente y entrega los resultados acordados." },
    ],
    principles: [
      { title: "Comprender el encargo", text: "Partir del trabajo y del entorno operativo. Un alcance claro facilita la definición de las responsabilidades y la experiencia necesaria." },
      { title: "Seleccionar experiencia relevante", text: "Considerar qué ha hecho un profesional, cómo trabaja y cómo encaja su experiencia con el encargo." },
      { title: "Mantener la implicación", text: "Acordar cómo se revisará el avance y cómo se coordinarán las incidencias, los cambios y la continuidad durante la colaboración." },
      { title: "Preparar un traspaso práctico", text: "Planificar la transferencia de conocimiento y responsabilidades para que el equipo del cliente pueda dar continuidad al trabajo." },
    ],
    operatingRegions: [
      { city: "london", name: "Londres", detail: "Sede de la sociedad británica y conexión con clientes y profesionales de toda Europa." },
      { city: "munich", name: "Múnich", detail: "Foco estratégico para desarrollar relaciones en torno a proyectos industriales en Alemania." },
      { city: "madrid", name: "Madrid", detail: "Foco estratégico para las conexiones con España y la ejecución de proyectos europeos." },
    ],
  },
};

export const getExpertise = (locale: Locale) => expertiseByLocale[locale];
export const getProcessSteps = (locale: Locale) => processByLocale[locale];
export const getSiteContent = (locale: Locale) => content[locale];

// English exports remain available to existing integrations and content consumers.
export const expertise = getExpertise("en");
export const processSteps = getProcessSteps("en");
export const {
  engagementModels,
  clientServices,
  clientInputs,
  consultantExpectations,
  consultantInformation,
  consultantJourney,
  principles,
  operatingRegions,
} = getSiteContent("en");

export const industries = ["Manufacturing", "Industrial products", "Supply chain & logistics", "Consumer & packaged goods", "Technology-enabled transformation"];
export const transformationStages = processSteps;
export const transformationFoundations = [
  { title: "Business operations", text: "Processes, planning and the operating context behind the assignment." },
  { title: "Technology & data", text: "SAP, operational data and reporting connected to business requirements." },
  { title: "Project leadership", text: "Clear responsibilities, practical coordination and planned handover." },
];
