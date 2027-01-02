import { opportunities, opportunitiesByRef } from "./opportunities.js";
import { rolesById, type Language } from "./networkRoles.js";

export const consentVersion = "network-1.2";
export const maxCvBytes = 2 * 1024 * 1024;

const choice = (id: string, en: string, de: string, es: string) => ({ id, en, de, es });
export const businessTypes = [
  choice("independent", "Self-employed consultant", "Selbstständige Beratung", "Profesional autónomo"),
  choice("company", "Own limited company", "Eigene Kapitalgesellschaft", "Sociedad propia"),
  choice("firm", "Consulting firm", "Beratungsunternehmen", "Empresa de consultoría"),
];
export const coverOptions = [
  choice("held", "Both policies in place", "Beide Versicherungen vorhanden", "Ambas pólizas en vigor"),
  choice("arrange", "Will arrange before starting", "Abschluss vor Projektstart", "Las contrataré antes de empezar"),
  choice("discuss", "Need to discuss requirements", "Anforderungen klären", "Necesito aclarar los requisitos"),
];
export const invoiceOptions = [
  choice("yes", "Yes", "Ja", "Sí"),
  choice("no", "Not yet", "Noch nicht", "Todavía no"),
];
export const availabilityOptions = [
  choice("now", "Available now", "Ab sofort", "Inmediata"),
  choice("month", "Within a month", "Innerhalb eines Monats", "En un mes"),
  choice("quarter", "In 1–3 months", "In 1–3 Monaten", "En 1–3 meses"),
  choice("later", "Later / by arrangement", "Später / nach Absprache", "Más adelante / a convenir"),
];
export const workingLanguages = [
  choice("de", "German", "Deutsch", "Alemán"),
  choice("en", "English", "Englisch", "Inglés"),
  choice("es", "Spanish", "Spanisch", "Español"),
  choice("fr", "French", "Französisch", "Francés"),
  choice("it", "Italian", "Italienisch", "Italiano"),
  choice("other", "Other", "Weitere", "Otros"),
];
export const modes = [
  choice("flexible", "Flexible", "Flexibel", "Flexible"),
  choice("onsite", "On site", "Vor Ort", "Presencial"),
  choice("hybrid", "Hybrid", "Hybrid", "Híbrido"),
  choice("remote", "Remote only", "Nur remote", "Solo en remoto"),
];

export type Registration = {
  name: string;
  businessType: string;
  businessName: string;
  registrationCountry: string;
  cover: string;
  invoice: string;
  email: string;
  currentLocation: string;
  roles: string[];
  opportunities: string[];
  otherRole: string;
  languages: string[];
  otherLanguages: string;
  availability: string;
  mode: string;
  linkedin: string;
  message: string;
  language: Language;
  consentVersion: string;
  consent: boolean;
};

export const limits = { businessName: 160, registrationCountry: 100, name: 140, email: 254, currentLocation: 140, otherRole: 120, otherLanguages: 100, linkedin: 500, message: 1800 };
export type FieldError = "required" | "email" | "url" | "tooLong" | "selection" | "pdf";
export type ProfileErrors = Partial<Record<keyof Registration | "cv", FieldError>>;
export type NetworkProfile = Omit<Registration, "consent"> & {
  id: string;
  cvStatus?: "pending" | "clean" | "infected" | "failed" | null;
  registeredAt: string;
  expiresAt: string;
  shortlisted: boolean;
};
export type NetworkFilter = { query: string; role: string; opportunity: string; language: string; availability: string; shortlisted: boolean; page: number };
export type NetworkRequest = ({ action: "search" } & NetworkFilter)
  | { action: "remove"; id: string }
  | { action: "shortlist"; id: string; selected: boolean };
export type NetworkResults = { profiles: NetworkProfile[]; total: number };

const validChoice = (options: { id: string }[], id: string) => options.some(o => o.id === id);
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const list = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === "string") ? [...new Set<string>(value)] : [];

// Accept only the fields needed to consider a person for a future project.
export function parseRegistration(input: Record<string, unknown>) {
  const language = input.language;
  const roles = list(input.roles);
  const selected = input.opportunities === undefined ? [] : input.opportunities;
  const languages = list(input.languages);
  const profile: Registration = {
    language: language === "es" || language === "de" ? language : "en",
    name: text(input.name),
    businessType: text(input.businessType),
    businessName: text(input.businessName),
    registrationCountry: text(input.registrationCountry),
    cover: text(input.cover),
    invoice: text(input.invoice),
    email: text(input.email).toLowerCase(),
    currentLocation: text(input.currentLocation),
    roles, languages, opportunities: list(selected),
    otherRole: roles.includes("other") ? text(input.otherRole) : "",
    otherLanguages: languages.includes("other") ? text(input.otherLanguages) : "",
    availability: text(input.availability),
    mode: text(input.mode),
    linkedin: text(input.linkedin),
    message: text(input.message),
    consent: input.consent === true,
    consentVersion: text(input.consentVersion),
  };
  const errors: ProfileErrors = {};
  if (language !== profile.language) errors.language = "selection";
  for (const key of ["name", "email", "currentLocation"] as const) {
    if (!profile[key]) errors[key] = "required";
  }
  if (profile.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(profile.email)) errors.email = "email";
  if (profile.linkedin) {
    try {
      const url = new URL(profile.linkedin);
      if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !/(^|\.)linkedin\.com$/.test(url.hostname) || !/^\/in\/[^/]+/.test(url.pathname)) errors.linkedin = "url";
      else profile.linkedin = url.origin + url.pathname;
    } catch { errors.linkedin = "url"; }
  }
  if (!Array.isArray(selected) || selected.length > opportunities.length
    || !selected.every(ref => typeof ref === "string" && opportunitiesByRef.has(ref))) errors.opportunities = "selection";
  if (!roles.length || roles.length > 3 || !roles.every(id => rolesById.has(id))) errors.roles = "selection";
  if (!languages.length || !languages.every(id => validChoice(workingLanguages, id))) errors.languages = "selection";
  if (roles.includes("other") && !profile.otherRole) errors.otherRole = "required";
  if (languages.includes("other") && !profile.otherLanguages) errors.otherLanguages = "required";
  if (!validChoice(availabilityOptions, profile.availability)) errors.availability = "selection";
  if (!validChoice(modes, profile.mode)) errors.mode = "selection";
  if (!profile.consent || profile.consentVersion !== consentVersion) errors.consent = "required";
  if (!validChoice(businessTypes, profile.businessType)) errors.businessType = "selection";
  if (!validChoice(coverOptions, profile.cover)) errors.cover = "selection";
  if (!validChoice(invoiceOptions, profile.invoice)) errors.invoice = "selection";
  if (!profile.businessName) errors.businessName = "required";
  if (!profile.registrationCountry) errors.registrationCountry = "required";
  for (const key of Object.keys(limits) as Array<keyof typeof limits>) {
    if (profile[key].length > limits[key]) errors[key] = "tooLong";
    if (profile[key].includes("\u0000")) errors[key] = "selection";
  }
  return { profile, errors };
}

export function parseNetworkRequest(input: Record<string, unknown>): NetworkRequest | null {
  const { action, id, selected } = input;
  if (action === "search") {
    const { query, role, opportunity = "", language, availability, shortlisted, page } = input;
    if (typeof query !== "string" || query.length > 120 || typeof role !== "string" || (role && !rolesById.has(role))
      || typeof opportunity !== "string" || (opportunity && !opportunitiesByRef.has(opportunity))
      || typeof language !== "string" || (language && !validChoice(workingLanguages, language))
      || typeof availability !== "string" || (availability && !validChoice(availabilityOptions, availability))
      || typeof shortlisted !== "boolean" || typeof page !== "number" || !Number.isSafeInteger(page) || page < 0 || page > 100000) return null;
    return { action, query: query.trim(), role, opportunity, language, availability, shortlisted, page };
  }
  if (typeof id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return null;
  if (action === "remove") return { action, id };
  if (action === "shortlist" && typeof selected === "boolean") return { action, id, selected };
  return null;
}
