// Stable references identify project interests. A network role is a separate,
// editable description of a professional’s experience.
export const opportunities = [
  { reference: "DB-AUTO-01", role: "planning", en: "Production planning", de: "Produktionsplanung", es: "Planificación de producción" },
  { reference: "DB-AUTO-02", role: "quality", en: "Quality management", de: "Qualitätsmanagement", es: "Gestión de calidad" },
  { reference: "DB-AUTO-03", role: "lean", en: "Process improvement", de: "Prozessoptimierung", es: "Mejora de procesos" },
  { reference: "DB-AUTO-04", role: "pmo", en: "Programme coordination", de: "Programmsteuerung", es: "Coordinación del programa" },
  { reference: "DB-AUTO-05", role: "bi", en: "SAP data and Power BI", de: "SAP-Daten und Power BI", es: "Datos SAP y Power BI" },
  { reference: "DB-AUTO-06", role: "scm", en: "Supply chain and logistics", de: "Lieferkette und Logistik", es: "Cadena de suministro y logística" },
];

export const opportunitiesByRef = new Map(opportunities.map(item => [item.reference, item]));

export function selectedOpportunities(params: URLSearchParams) {
  const values = params.getAll("assignments").flatMap(value => value.split(","));
  return [...new Set(values.filter(ref => opportunitiesByRef.has(ref)))];
}
