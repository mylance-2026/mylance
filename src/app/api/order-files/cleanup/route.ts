import { NextResponse } from "next/server";
import { adminSupabase } from "@/lib/server/stripe";

/**
 * Deletes the files of orders that ended more than 7 days ago. Called every hour by a scheduled job
 * in the database (pg_cron). It takes no input: the database alone decides which files are due, so
 * anyone calling it can only make already-due deletions happen sooner.
 */
const BATCH = 100;
const MAX_BATCHES = 10;

export async function POST() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ skipped: "not configured" });
  const db = adminSupabase();
  let deleted = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { data: due, error } = await db.rpc("due_order_files", { p_limit: BATCH });
    if (error) return NextResponse.json({ error: "Could not list files.", deleted }, { status: 500 });
    const paths = (due ?? []) as string[];
    if (!paths.length) break;
    const { data: removed, error: failed } = await db.storage.from("order-files").remove(paths);
    if (failed || !removed?.length) return NextResponse.json({ error: "Could not delete files.", deleted }, { status: 500 });
    deleted += removed.length;
  }
  const { error } = await db.rpc("clear_deleted_order_files");
  if (error) return NextResponse.json({ error: "Could not clear the file list.", deleted }, { status: 500 });
  return NextResponse.json({ deleted });
}
