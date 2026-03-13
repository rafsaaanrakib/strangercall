import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabase";

/**
 * POST /api/report
 * Body: { roomId, category, reporterHash }
 * Stores an anonymized report in Supabase.
 * The reporterHash is a SHA-256 of the ephemeral sessionId — not reversible.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();

  const { roomId, category, reporterHash } = req.body ?? {};
  if (!roomId || !category) return res.status(400).json({ error: "missing fields" });

  // Insert into `reports` table (see README for schema)
  const { error } = await supabase.from("reports").insert({
    room_id: roomId ?? "unknown",
    category: String(category).slice(0, 50),
    reporter_hash: String(reporterHash ?? "").slice(0, 64),
    // created_at is auto-set; a cron job / DB trigger can purge old rows
  });

  if (error) {
    console.error("report insert error", error.message);
    return res.status(500).json({ error: "failed" });
  }

  return res.status(200).json({ ok: true });
}
