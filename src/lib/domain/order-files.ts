import type { OrderStatus } from "../types";

/** Days an order's files stay after it ends. Keep in step with order_files_keep() in migration 0008. */
export const ORDER_FILE_DAYS = 7;

/** Files can be added while a paid order is open (the database enforces the same list). */
export const canAddFiles = (s: OrderStatus) => ["payment_confirmed", "in_progress", "delivered", "revision_requested", "disputed"].includes(s);

/** When an ended order's files are deleted, or null while the order is open. */
export const filesDeletedOn = (closedAt?: string | null) => (closedAt ? new Date(new Date(closedAt).getTime() + ORDER_FILE_DAYS * 86_400_000) : null);
