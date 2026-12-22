import { describe, expect, it } from "vitest";
import { safeNext } from "./backend";

describe("safeNext", () => {
  it("keeps addresses on this site", () => {
    expect(safeNext("/dashboard/orders/1?paid=1")).toBe("/dashboard/orders/1?paid=1");
  });
  it("refuses every way out of the site", () => {
    for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "/\\\\evil.example", "javascript:alert(1)"])
      expect(safeNext(bad), String(bad)).toBe("/dashboard");
  });
});
