import { SUPABASE_URL } from "../backend";
import type { StatRow } from "../domain/stats";

/** A flood of requests stops being written after this many a minute; the site itself is not affected. */
const MAX_PER_MINUTE = 300;
let minute = 0;
let used = 0;

/** Adds one view to today's totals. Never throws: statistics must not break a page. */
export async function countView(row: StatRow): Promise<void> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !SUPABASE_URL) return;
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) { minute = now; used = 0; }
  if (++used > MAX_PER_MINUTE) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/count_view`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_page: row.page, p_source: row.source, p_device: row.device, p_kind: row.kind, p_visit: row.visit }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Not counted; nothing else depends on it.
  }
}
