import { describe, expect, it } from "vitest";
import { twoStepOnEmail } from "./mail-template";
import { CODE_COUNT, hashCode, makeCodes } from "./recovery";

describe("recovery codes", () => {
  it("are different, easy to read and never the same twice", () => {
    const codes = [...makeCodes(), ...makeCodes()];
    expect(new Set(codes).size).toBe(CODE_COUNT * 2);
    for (const c of codes) expect(c).toMatch(/^([2-9A-HJKMNP-Z]{4}-){2}[2-9A-HJKMNP-Z]{4}$/);
  });
  it("match however they are typed, and only for their own account", () => {
    expect(hashCode("a", "abcd efgh-2345")).toBe(hashCode("a", "ABCD-EFGH-2345"));
    expect(hashCode("b", "ABCD-EFGH-2345")).not.toBe(hashCode("a", "ABCD-EFGH-2345"));
  });
  it("are never in the email, which still says what happened", () => {
    const html = twoStepOnEmail("https://mylance.in/dashboard/settings");
    expect(html).toContain("Two-step login is on");
    expect(html).not.toMatch(/([2-9A-HJKMNP-Z]{4}-){2}[2-9A-HJKMNP-Z]{4}/);
  });
});
