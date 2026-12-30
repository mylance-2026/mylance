import type { ReviewRec } from "../demo/store";

export interface Rating { average: number; count: number }

/** Reviews a person received for their work as a freelancer (not as a client), newest first. */
export const workReviews = (reviews: ReviewRec[], freelancerId: string) =>
  reviews.filter((r) => r.forFreelancer && r.toId === freelancerId).sort((a, b) => b.at.localeCompare(a.at));

export function ratingOf(reviews: ReviewRec[]): Rating {
  return { average: reviews.length ? reviews.reduce((n, r) => n + r.rating, 0) / reviews.length : 0, count: reviews.length };
}

/** How many reviews gave each score, from 5 stars down to 1. */
export const spread = (reviews: ReviewRec[]) =>
  [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));

/**
 * Order for "Top rated": the average, pulled towards 4 while there are few reviews, so that a single
 * 5-star review does not beat twenty reviews at 4.9. People without a review come last.
 */
export const rankScore = ({ average, count }: Rating) => (count ? (average * count + 4 * 2) / (count + 2) : 0);

/** One score per freelancer, worked out in a single pass for lists. */
export function scores(reviews: ReviewRec[]): (freelancerId: string) => number {
  const sums = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    if (!r.forFreelancer) continue;
    const x = sums.get(r.toId) ?? { sum: 0, count: 0 };
    sums.set(r.toId, { sum: x.sum + r.rating, count: x.count + 1 });
  }
  return (id) => { const x = sums.get(id); return x ? rankScore({ average: x.sum / x.count, count: x.count }) : 0; };
}
