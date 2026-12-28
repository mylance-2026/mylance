import { describe, expect, it } from "vitest";
import { openToAll } from "./opening";
import { FOOTER } from "./site";

describe("opening soon", () => {
  it("keeps the homepage, legal pages and background calls open", () => {
    const open = ["/", "/owner", "/owner/", ...FOOTER.Legal.map((l) => l.href), "/api/stripe/webhook", "/api/notify", "/api/order-files/cleanup", "/api/stats", "/opengraph-image-abc123"];
    expect(open.filter((p) => !openToAll(p))).toEqual([]);
  });
  it("lets people create an account and reach its page", () => {
    expect(["/signup", "/login", "/forgot-password", "/reset-password", "/auth/callback", "/welcome", "/api/password-check", "/api/account"].filter((p) => !openToAll(p))).toEqual([]);
  });
  it("closes everything else", () => {
    const closed = ["/onboarding", "/home", "/explore", "/projects/new", "/dashboard", "/dashboard/settings", "/admin", "/admin/news", "/auth/other", "/verify-email",
      "/api/checkout", "/api/admin/resolve-dispute", "/owner/x", "/terms/../home", "/HOME", "/home.rsc", "//home", "/welcome/x", "/anything"];
    expect(closed.filter(openToAll)).toEqual([]);
  });
});
