import type { Request, Response } from "express";
import { db } from "./db";

// Tenant id always comes from the signed session, never from the request body or query.

export async function listDocuments(req: Request, res: Response) {
  const tenantId = req.session.tenantId;
  const rows = await db.query(
    "SELECT id, title, updated_at FROM documents WHERE tenant_id = $1 ORDER BY updated_at DESC",
    [tenantId],
  );
  res.json(rows);
}

export async function getDocument(req: Request, res: Response) {
  const rows = await db.query(
    "SELECT id, title, body, tenant_id FROM documents WHERE id = $1",
    [req.params.id],
  );
  if (rows.length === 0) return res.status(404).end();
  res.json(rows[0]);
}

export async function deleteDocument(req: Request, res: Response) {
  const tenantId = req.session.tenantId;
  await db.query("DELETE FROM documents WHERE id = $1 AND tenant_id = $2", [
    req.params.id,
    tenantId,
  ]);
  res.status(204).end();
}
