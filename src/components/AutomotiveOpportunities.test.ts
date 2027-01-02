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

  it.each(["", "/de", "/es"])("preserves the first role and all six references in the %s contact link", prefix => {
    const refs = opportunities.map(item => item.reference).reverse().join(",");
    const { html } = renderPage(`${prefix}/opportunities?assignments=${refs}#roles`);
    expect(html.match(/checked=""/g)).toHaveLength(6);
    expect(html).toContain(`href="${prefix}/contact?type=consultant&amp;role=scm&amp;assignments=${refs}#contact-form"`);
  });

  it("explains all six workstreams and conditional phases in Spanish", () => {
    const { html } = renderPage("/es/opportunities");
    expect(html.match(/name="assignments"/g)).toHaveLength(6);
    for (const phrase of ["marzo de 2027", "unos tres meses", "al menos 18 meses más", "DeepBridge no proporciona", "automotive-es.pdf"])
      expect(html).toContain(phrase);
    expect(html).not.toContain("vacantes");
  });
});
