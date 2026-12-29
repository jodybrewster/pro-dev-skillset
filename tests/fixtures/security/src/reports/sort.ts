import { db } from "../api/db";

// The sort key arrives from the query string. It is never placed in the SQL text:
// it only selects a value from this closed map, and anything unknown falls back to created_at.
const SORT_COLUMNS: Record<string, string> = {
  created: "created_at",
  title: "title",
  size: "byte_size",
};

export async function listReports(tenantId: string, sortKey: string) {
  const column = SORT_COLUMNS[sortKey] ?? "created_at";
  return db.query(
    `SELECT id, title FROM reports WHERE tenant_id = $1 ORDER BY ${column}`,
    [tenantId],
  );
}
