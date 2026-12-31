// Stable references identify project interests. A network role is a separate,
// editable description of a professional’s experience.
export const opportunities = [
  { reference: "DB-AUTO-01", role: "planning", en: "Planning Transformation Lead", de: "Teilprojektleitung Produktionsplanung", es: "Responsable de planificación de la producción" },
  { reference: "DB-AUTO-02", role: "quality", en: "Quality Transformation Lead", de: "Teilprojektleitung Qualitätsmanagement", es: "Responsable de transformación de calidad" },
  { reference: "DB-AUTO-03", role: "lean", en: "Process Excellence Lead", de: "Teilprojektleitung Prozessoptimierung", es: "Responsable de mejora de procesos" },
  { reference: "DB-AUTO-04", role: "pmo", en: "PMO & Transformation Manager", de: "PMO-Manager – Transformation", es: "Responsable de PMO y transformación" },
  { reference: "DB-AUTO-05", role: "bi", en: "BI Analyst – Power BI & SAP", de: "BI-Analyst – Power BI & SAP", es: "Analista de BI – Power BI y SAP" },
  { reference: "DB-AUTO-06", role: "scm", en: "Supply Chain Transformation Lead", de: "Teilprojektleitung Supply Chain", es: "Responsable de transformación de la cadena de suministro" },
];

export const opportunitiesByRef = new Map(opportunities.map(item => [item.reference, item]));

export function selectedOpportunities(params: URLSearchParams) {
  const values = params.getAll("assignments").flatMap(value => value.split(","));
  return [...new Set(values.filter(ref => opportunitiesByRef.has(ref)))];
}
