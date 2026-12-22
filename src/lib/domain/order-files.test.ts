import { describe, expect, it } from "vitest";
import { canAddFiles, filesDeletedOn } from "./order-files";
import { ORDER_STATUSES } from "./order-state";

describe("order files", () => {
  it("accepts files only while a paid order is open", () => {
    expect(ORDER_STATUSES.filter(canAddFiles).sort()).toEqual(["delivered", "disputed", "in_progress", "payment_confirmed", "revision_requested"]);
  });
  it("deletes files 7 days after the order ends, never while it is open", () => {
    expect(filesDeletedOn(null)).toBeNull();
    expect(filesDeletedOn("2026-12-21T10:00:00Z")?.toISOString()).toBe("2026-12-28T10:00:00.000Z");
  });
});
