import type { ServiceRec, User } from "../demo/store";

/**
 * The categories a freelancer hears about. Until they choose, those of their published services.
 * Same rule as notify_matching_freelancers() in supabase/migrations/0014_project_alerts.sql.
 */
export function alertCategories(user: Pick<User, "id" | "workCategories">, services: Pick<ServiceRec, "sellerId" | "categorySlug" | "status" | "moderation">[]): string[] {
  if (user.workCategories) return user.workCategories;
  return [...new Set(services.filter((s) => s.sellerId === user.id && s.status === "published" && s.moderation === "approved").map((s) => s.categorySlug))];
}
