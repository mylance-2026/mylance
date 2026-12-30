import { describe, expect, it } from "vitest";
import type { ReviewRec } from "../demo/store";
import { ratingOf, scores, spread, workReviews } from "./ratings";

let n = 0;
const rev = (toId: string, rating: number, forFreelancer = true): ReviewRec => ({ id: `r${++n}`, orderId: `o${n}`, fromId: "c", toId, rating, text: "", at: `2026-12-${String(n).padStart(2, "0")}`, forFreelancer });

describe("freelancer ratings", () => {
  const all = [rev("leo", 5), rev("leo", 4), rev("leo", 1, false), rev("nina", 5), rev("sam", 2)];
  it("counts only reviews of someone's work as a freelancer, newest first", () => {
    const leo = workReviews(all, "leo");
    expect(leo.map((r) => r.rating)).toEqual([4, 5]);
    expect(ratingOf(leo)).toEqual({ average: 4.5, count: 2 });
    expect(spread(leo).map((x) => x.count)).toEqual([1, 1, 0, 0, 0]);
    expect(ratingOf([])).toEqual({ average: 0, count: 0 });
  });
  it("puts many good reviews above one perfect one, and unrated people last", () => {
    const s = scores([...Array.from({ length: 20 }, (_, i) => rev("many", i < 18 ? 5 : 4)), ...all]);
    expect(["new", "sam", "nina", "many"].sort((a, b) => s(b) - s(a))).toEqual(["many", "nina", "sam", "new"]);
  });
});
