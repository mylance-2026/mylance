import { describe, expect, it } from "vitest";
import { openToAll } from "./opening";
import { FOOTER } from "./site";

describe("opening soon", () => {
  it("keeps the homepage, legal pages and background calls open", () => {
    const open = ["/", "/owner", "/owner/", ...FOOTER.Legal.map((l) => l.href), "/api/stripe/webhook", "/api/notify", "/api/order-files/cleanup", "/api/stats", "/api/two-step", "/opengraph-image-abc123"];
    expect(open.filter((p) => !openToAll(p))).toEqual([]);
  });
  it("closes everything else", () => {
    const closed = ["/login", "/signup", "/home", "/explore", "/projects/new", "/dashboard", "/admin", "/auth/callback", "/forgot-password", "/reset-password",
      "/api/checkout", "/api/account", "/api/admin/resolve-dispute", "/owner/x", "/terms/../login", "/LOGIN", "/login.rsc", "//login", "/anything"];
    expect(closed.filter(openToAll)).toEqual([]);
  });
});
