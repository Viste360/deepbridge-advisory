import { expect, it } from "vitest";
import { renderPage } from "../entry-server";
import { engagementTopics } from "../content/siteContent";
import { rolesById } from "../../shared/networkRoles";

it.each(["en", "de", "es"] as const)("keeps %s client projects separate from partner specialisms", lang => {
  const prefix = lang === "en" ? "" : "/" + lang;
  const { html } = renderPage(prefix + "/expertise");
  expect(engagementTopics.size).toBe(12);
  for (const [id, topic] of engagementTopics) {
    expect(rolesById.has(id)).toBe(true);
    expect(html).toContain(topic[lang]);
    expect(html).toContain(prefix + "/contact?type=client&amp;role=" + id + "#contact-form");
  }
  const client = renderPage(prefix + "/contact?type=client&role=cfo").html;
  expect(client).toContain('value="' + engagementTopics.get("cfo")![lang] + '"');
  const partner = renderPage(prefix + "/contact?type=consultant&role=cfo").html;
  expect(partner).toContain('value="cfo" selected=""');
  expect(partner).toContain('name="cv"');
});
