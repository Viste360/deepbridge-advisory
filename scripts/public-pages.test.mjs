import { describe, expect, it } from "vitest";
import { networkRoles } from "../shared/networkRoles";
import { renderPage } from "../src/entry-server";
import { locales, localizePath } from "../src/i18n";
import { parseMarkup } from "./check-site-links.mjs";

function page(route, locale) {
  return parseMarkup(renderPage(localizePath(route, locale)).html);
}

describe.each(locales)("public journeys in %s", (locale) => {
  it("makes one slide active and links each service to the corresponding section", () => {
    const { tags } = page("/", locale);
    const { ids } = page("/expertise", locale);
    const destinations = tags.filter(tag => tag.name === "a").map(tag => tag.attrs.href);

    expect(tags.filter(tag => tag.name === "h1")).toHaveLength(1);
    const slides = tags.filter(tag => tag.attrs.role === "group" && tag.attrs["aria-roledescription"]);
    expect(slides).toHaveLength(3);
    expect(slides.filter(tag => !("inert" in tag.attrs))).toHaveLength(1);
    for (const id of ["sap", "operations", "leadership"]) {
      expect(destinations).toContain(localizePath(`/expertise#${id}`, locale));
      expect(ids.has(id)).toBe(true);
    }
    for (const type of ["client", "consultant"]) {
      expect(destinations).toContain(localizePath(`/contact?type=${type}#contact-form`, locale));
    }
  });

  it("can start a registration from every role and preselects only the requested role", () => {
    const { tags } = page("/for-consultants", locale);
    const links = tags.filter(tag => tag.name === "a").map(tag => tag.attrs.href);
    for (const { id } of networkRoles) {
      expect(links).toContain(localizePath(`/contact?type=consultant&role=${id}#contact-form`, locale));
    }
    const form = page("/contact?type=consultant&role=ewm-tm#contact-form", locale).tags;
    const selected = form.filter(tag => tag.name === "option" && "selected" in tag.attrs);
    expect(selected.map(tag => tag.attrs.value)).toContain("ewm-tm");
    expect(form.find(tag => tag.attrs.name === "consent").attrs).not.toHaveProperty("checked");
    expect(form.find(tag => tag.name === "form").attrs.action).toBe("/api/network");
  });

  it.each(["client", "consultant", "general"])("offers all contact choices with only %s selected", (type) => {
    const { tags } = page(`/contact?type=${type}#contact-form`, locale);
    const choices = tags.filter(tag => tag.name === "button" && tag.attrs.id?.startsWith("enquiry-type-"));
    expect(choices).toHaveLength(3);
    for (const choice of choices) {
      expect(choice.attrs["aria-pressed"]).toBe(String(choice.attrs.id === `enquiry-type-${type}`));
    }
    expect(choices.filter(choice => choice.attrs["aria-pressed"] === "true")).toHaveLength(1);
  });
});
