import { describe, expect, it } from "vitest";
import { botName, deviceOf, isCounted, pageGroup, sourceOf } from "./stats";
import { FOOTER, NAV, VISITOR_NAV, withContent } from "../site";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("visitor statistics", () => {
  it("groups detail pages and unknown addresses", () => {
    expect(["/", "/faq/", "/categories/design", "/services/logo-x1", "/services/logo-x1/checkout", "/freelancers/sam", "/projects/new", "/projects/abc", "/wp-admin"].map(pageGroup))
      .toEqual(["/", "/faq", "/categories/design", "A service", "Checkout", "A freelancer profile", "/projects/new", "A project", "Other"]);
  });
  it("never counts private areas", () => {
    expect(["/dashboard", "/dashboard/orders/1", "/admin", "/api/x", "/"].map(isCounted)).toEqual([false, false, false, false, true]);
  });
  it("keeps the site someone came from, never the full address", () => {
    expect(sourceOf("https://www.google.com/search?q=private", "")).toBe("google.com");
    expect(sourceOf("https://mylance.in/faq", "")).toBe("Direct");
    expect(sourceOf("https://t.co/x", "Flyer")).toBe("flyer");
    expect(sourceOf("", "<script>")).toBe("Direct");
  });
  it("tells bots from ordinary browsers", () => {
    expect([IPHONE, CHROME].map(botName)).toEqual([null, null]);
    expect(botName("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe("googlebot");
    expect(botName("Mozilla/5.0 (compatible; SomethingBot/1.0)")).toBe("Other bot");
    expect(botName("")).toBe("No name given");
    expect([IPHONE, CHROME].map(deviceOf)).toEqual(["phone", "computer"]);
  });
});

describe("links to empty lists", () => {
  const hrefs = (has: Parameters<typeof withContent>[1]) => withContent([...NAV, ...VISITOR_NAV, ...FOOTER.Marketplace], has).map((l) => l.href);
  it("are hidden while empty and return with content", () => {
    const none = hrefs({ services: false, projects: false, freelancers: false });
    for (const h of ["/explore", "/projects", "/freelancers", "/categories"]) expect(none).not.toContain(h);
    expect(none).toContain("/how-it-works");
    expect(hrefs({ services: true, projects: true, freelancers: true })).toHaveLength(NAV.length + VISITOR_NAV.length + FOOTER.Marketplace.length);
  });
});
