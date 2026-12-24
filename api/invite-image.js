// INVITE DESIGN for people without the app (Dec 23, plan brief stage 5).
// The pictures live in private storage, so a signed-out visitor can't open
// one. This checks the plan's link (the token is the key, like
// collect-teaser) and hands over a short-lived link to that one picture.
// GET /api/invite-image?token=... → 302 to the picture, or 404.
// (Dec 24) An invite can also be one the app draws, with the host's photo
// behind it. Same key, two more answers:
//   &meta=1 → { kind, bg }: which design, and whether there is a photo
//   &bg=1   → 302 to the host's background photo, or 404.
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.REACT_APP_SUPABASE_URL || process.env.SUPABASE_URL;

export default async function handler(req, res) {
  const token = String(req.query?.token || "").trim();
  if (!token) return res.status(400).json({ error: "no token" });
  if (!SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: "not configured" });
  }
  const admin = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  res.setHeader("Cache-Control", "no-store");

  const { data: link } = await admin
    .from("checkin_collect_links")
    .select("activity_id, revoked")
    .eq("token", token)
    .maybeSingle();
  // Unknown and turned-off links look the same.
  if (!link || link.revoked) return res.status(404).json({ error: "gone" });

  // The design lives on the plan's root.
  const { data: rootId } = await admin.rpc("night_root", {
    p_activity_id: link.activity_id,
  });
  const { data: inv } = await admin
    .from("activity_invites")
    .select("kind, image_path, bg_path")
    .eq("activity_id", rootId || link.activity_id)
    .maybeSingle();
  if (req.query?.meta) {
    return res.status(200).json({ kind: inv?.kind || null, bg: !!inv?.bg_path });
  }
  const path = req.query?.bg ? inv?.bg_path : inv?.image_path;
  if (!path) return res.status(404).json({ error: "none" });

  const { data: signed } = await admin.storage
    .from("checkin-photos")
    .createSignedUrl(path, 60 * 60);
  if (!signed?.signedUrl) return res.status(404).json({ error: "none" });
  res.setHeader("Location", signed.signedUrl);
  return res.status(302).end();
}
