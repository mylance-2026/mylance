import { describe, expect, it } from "vitest";
import { ACCOUNT_EMAILS, notificationEmail } from "./mail-template";

describe("emails sent by the site", () => {
  const html = notificationEmail('<b>Sam</b>', 'New proposal on "Logo" <img src=x>', "https://mylance.in/dashboard/orders/1?a=1&b=2", "https://mylance.in/dashboard/settings");
  it("escapes what people typed", () => {
    expect(html).not.toContain("<b>Sam");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("a=1&amp;b=2");
  });
  it("says where to get help and how to stop the emails", () => {
    expect(html).toContain("mailto:support@mylance.in");
    expect(html).toContain('href="https://mylance.in/dashboard/settings"');
  });
  it.each(Object.entries(ACCOUNT_EMAILS))("keeps the copy to paste into Supabase up to date: %s", async (name, { html }) => {
    expect(html).toContain('href="{{ .ConfirmationURL }}"');
    await expect(html).toMatchFileSnapshot(`../../../supabase/email-templates/${name}.html`);
  });
});
