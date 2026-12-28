import { describe, expect, it } from "vitest";
import { unstable_doesMiddlewareMatch as runs } from "next/experimental/testing/server";
import { config } from "./proxy";

const checked = (url: string) => runs({ config, nextConfig: {}, url });

describe("which addresses the site's rules apply to", () => {
  it("checks every page, also when the address ends like a picture", () => {
    const pages = ["/", "/admin", "/admin/x.png", "/freelancers/x.svg", "/services/x.jpg", "/dashboard/orders/x.webp", "/projects/x.ico", "/email/a/b.png", "/robots.txt/x", "/api/checkout"];
    expect(pages.filter((p) => !checked(p))).toEqual([]);
  });
  it("lets the site's own files through", () => {
    const files = ["/_next/static/chunks/a.js", "/_next/image", "/logo.png", "/icon.png", "/apple-icon.png", "/favicon.ico", "/robots.txt", "/sitemap.xml", "/email/orbit.jpg"];
    expect(files.filter(checked)).toEqual([]);
  });
});
