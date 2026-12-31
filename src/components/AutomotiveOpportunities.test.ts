import { describe, expect, it } from "vitest";
import { opportunities } from "../../shared/opportunities";
import { renderPage } from "../entry-server";

describe("automotive consulting opportunities", () => {
  it.each(["en", "de"] as const)("prerenders six %s roles, conditional timing and a separate general profile link", locale => {
    const prefix = locale === "de" ? "/de" : "";
    const { html } = renderPage(prefix + "/opportunities");
    expect(html.match(/name="assignments"/g)).toHaveLength(6);
    for (const role of opportunities) {
      expect(html).toContain(`value="${role.reference}"`);
      expect(html).toContain(role[locale].replaceAll("&", "&amp;"));
    }
    expect(html).toContain(locale === "de" ? "März 2027" : "March 2027");
    expect(html).toContain(locale === "de" ? "rund drei Monaten" : "about three months");
    expect(html).toContain(locale === "de" ? "mindestens 18 weiteren Monaten" : "at least 18 additional months");
    expect(html).toContain(`href="${prefix}/contact?type=consultant#contact-form"`);
    expect(html).not.toContain("type=consultant&amp;role=");
  });

  it.each(["", "/de"])("preserves the first role and all six references in the %s contact link", prefix => {
    const refs = opportunities.map(item => item.reference).reverse().join(",");
    const { html } = renderPage(`${prefix}/opportunities?assignments=${refs}#roles`);
    expect(html.match(/checked=""/g)).toHaveLength(6);
    expect(html).toContain(`href="${prefix}/contact?type=consultant&amp;role=scm&amp;assignments=${refs}#contact-form"`);
  });

  it("keeps the existing Spanish directory", () => {
    const { html } = renderPage("/es/opportunities");
    expect(html).toContain("Encuentre su especialidad");
    expect(html).not.toContain('name="assignments"');
  });
});
