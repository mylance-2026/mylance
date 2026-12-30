"use client";

import { Star } from "lucide-react";
import { useDb, type ReviewRec } from "@/lib/demo/store";
import { ratingOf, spread, workReviews } from "@/lib/domain/ratings";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5 text-amber-500" role="img" aria-label={`${Number.isInteger(value) ? value : value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} className={value >= n - 0.25 ? "fill-current" : "opacity-30"} aria-hidden />)}
    </span>
  );
}

/** A freelancer's score in one short line, for cards and lists. Says "New" until there is a review. */
export function FreelancerRating({ id, className = "" }: { id: string; className?: string }) {
  const { average, count } = ratingOf(workReviews(useDb().reviews, id));
  if (!count) return <span className={`text-sm text-muted ${className}`}>New, no ratings yet</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`}>
      <Star size={15} className="fill-current text-amber-500" aria-hidden />
      <strong><span className="sr-only">Rated </span>{average.toFixed(1)}<span className="sr-only"> out of 5</span></strong>
      <span className="text-muted">({count} review{count === 1 ? "" : "s"})</span>
    </span>
  );
}

/** The average with how many people gave each score, then every review in words. */
export function ReviewList({ reviews, empty }: { reviews: ReviewRec[]; empty: string }) {
  const db = useDb();
  if (!reviews.length) return <p className="text-sm text-muted">{empty}</p>;
  const { average, count } = ratingOf(reviews);
  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-10 sm:p-6">
        <div className="shrink-0">
          <p className="text-4xl font-bold tabular-nums">{average.toFixed(1)}</p>
          <Stars value={average} />
          <p className="mt-1 text-sm text-muted">{count} review{count === 1 ? "" : "s"}, all from finished orders</p>
        </div>
        <ul className="w-full max-w-md space-y-1.5">
          {spread(reviews).map((x) => (
            <li key={x.stars} className="flex items-center gap-3 text-xs text-muted">
              <span className="w-12 shrink-0">{x.stars} star{x.stars === 1 ? "" : "s"}</span>
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-fg/10"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${(x.count / count) * 100}%` }} /></span>
              <span className="w-5 text-right tabular-nums">{x.count}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Stars value={r.rating} size={14} />
              <span className="font-medium">{db.users.find((u) => u.id === r.fromId)?.name ?? "Mylance member"}</span>
              <time dateTime={r.at} className="text-muted">{new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
            </div>
            {r.text && <p className="mt-2 whitespace-pre-line text-sm text-muted">{r.text}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const WORDS = ["", "Poor", "Below what I hoped", "Okay", "Good", "Excellent"];

/** Five stars to pick from. Nothing is chosen in advance, so a score is always the person's own. */
export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <fieldset>
      <legend className="label">Your rating</legend>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="p-1.5" aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={value === n} onClick={() => onChange(n)}>
              <Star size={30} className={value >= n ? "fill-amber-500 text-amber-500" : "text-muted"} aria-hidden />
            </button>
          ))}
        </div>
        <span className="text-sm text-muted" aria-live="polite">{WORDS[value]}</span>
      </div>
    </fieldset>
  );
}
