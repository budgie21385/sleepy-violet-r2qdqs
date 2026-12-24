// PLAN INVITES (Dec 22, plan brief stage 3). A future plan can carry an
// invite: one tall picture that becomes the card's cover. The shape is the
// standard invite size, 5 x 7 (Mark, Dec 24; it was 4:5 for two days, and
// invites uploaded then are simply shown at the shape they were saved).
//
// Two kinds (activity_invites.kind):
//   "upload"  the host's own finished invite, fitted to the shape and shown
//             exactly as it is (the app writes nothing on top). image_path.
//   a drawn one ("plain", "darkroom", "magazine", "sheet"; stage 6, Dec 24):
//             the app draws it live from what the plan knows, through the
//             look's Invite part (components/nightLooks.js). Nothing is
//             baked, so a renamed plan redraws. bg_path is the host's
//             optional background photo, already fitted to the shape.
// The invite and the album look stay two separate choices (Mark's ruling).
// Needs sql/2026-12-22_plan-invites.sql (table activity_invites + the
// storage read rule, which already covers bg_path).
import { supabase } from "../supabaseClient";

const BUCKET = "checkin-photos";
export const INVITE_W = 1080;
export const INVITE_H = 1512; // 5 x 7, Mark's ruling Dec 24 (one tall shape)
export const INVITE_RATIO = "5 / 7"; // for CSS aspect-ratio
// The invites the app can draw. "plain" is the app's own; the rest are the
// album looks' (each look's Invite part).
export const DRAWN_INVITES = ["plain", "darkroom", "magazine", "sheet"];
export function isDrawnInvite(kind) {
  return DRAWN_INVITES.includes(kind);
}
export const MAX_ZOOM = 4;

// ---- the fit maths (pure, tested in invites.test.js) ----------------------
// A fit is { zoom, cx, cy }: zoom 1 = the picture just covers the 5:7
// frame; cx, cy = where the frame's centre sits on the picture, as 0..1 of
// its width and height. frameRect returns the part of the picture that
// shows, in picture pixels. The frame can never leave the picture.
export function frameRect(imgW, imgH, fit = {}) {
  const ratio = INVITE_W / INVITE_H;
  const zoom = Math.min(MAX_ZOOM, Math.max(1, Number(fit.zoom) || 1));
  let sw;
  let sh;
  if (imgW / imgH > ratio) {
    sh = imgH;
    sw = imgH * ratio;
  } else {
    sw = imgW;
    sh = imgW / ratio;
  }
  sw /= zoom;
  sh /= zoom;
  const cx = (Number.isFinite(fit.cx) ? fit.cx : 0.5) * imgW;
  const cy = (Number.isFinite(fit.cy) ? fit.cy : 0.5) * imgH;
  const sx = Math.min(Math.max(0, cx - sw / 2), imgW - sw);
  const sy = Math.min(Math.max(0, cy - sh / 2), imgH - sh);
  return { sx, sy, sw, sh, zoom };
}

// The same fit with its centre pulled back inside the picture, so a drag
// past the edge doesn't build up invisible travel.
export function clampFit(imgW, imgH, fit = {}) {
  const r = frameRect(imgW, imgH, fit);
  return {
    zoom: r.zoom,
    cx: (r.sx + r.sw / 2) / imgW,
    cy: (r.sy + r.sh / 2) / imgH,
  };
}

// ---- pictures --------------------------------------------------------------
export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_unreadable"));
    img.src = url;
  });
}

// Draw the fitted part of the picture into a 1080x1512 JPEG. The host's
// file itself is never changed; this is the copy the card shows.
export function renderInvite(img, fit) {
  const { sx, sy, sw, sh } = frameRect(img.naturalWidth, img.naturalHeight, fit);
  const canvas = document.createElement("canvas");
  canvas.width = INVITE_W;
  canvas.height = INVITE_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, INVITE_W, INVITE_H);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, INVITE_W, INVITE_H);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("render_failed"))),
      "image/jpeg",
      0.9
    )
  );
}

// ---- storage + table -------------------------------------------------------
// True when the failure just means the Dec 22 SQL hasn't run yet.
export function needsInviteSql(error) {
  if (!error) return false;
  if (["PGRST205", "PGRST204", "42P01"].includes(error.code)) return true;
  return /activity_invites/i.test(error.message || "") &&
    /(could not find|does not exist|schema cache)/i.test(error.message || "");
}

// Save (or replace) a plan's invite. activityId is the plan's ROOT and the
// caller must own it. Throws on failure; the caller words the toast.
export async function saveInvite(userId, activityId, blob) {
  const { data: old, error: readErr } = await supabase
    .from("activity_invites")
    .select("image_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  if (readErr) throw readErr; // no table yet: stop before uploading anything
  const path = `${userId}/${activityId}/invite_${Date.now()}.jpg`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg" });
  if (upErr) throw upErr;
  const { error } = await supabase.from("activity_invites").upsert({
    activity_id: activityId,
    kind: "upload",
    image_path: path,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
  if (old?.image_path && old.image_path !== path) {
    await supabase.storage.from(BUCKET).remove([old.image_path]);
  }
  return path;
}

// The invite for a plan, or null. Quiet on every failure (no SQL yet, not
// allowed, no invite): the card must still open.
//   { kind, drawn, shown, path, url, bgPath, bgUrl }
// drawn = the app draws it; shown = there is something to put on the card
// (an uploaded picture, or a drawn kind). A row can exist with neither:
// the host added a background photo but hasn't chosen a design yet.
export async function fetchInvite(activityId) {
  if (!activityId) return null;
  const { data, error } = await supabase
    .from("activity_invites")
    .select("kind, image_path, bg_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  if (error || !data) return null;
  const drawn = isDrawnInvite(data.kind);
  const sign = async (path) => {
    if (!path) return null;
    const { data: signed } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 3600);
    return signed?.signedUrl || null;
  };
  const [url, bgUrl] = await Promise.all([
    drawn ? null : sign(data.image_path),
    sign(data.bg_path),
  ]);
  if (!drawn && !url && !bgUrl) return null;
  return {
    kind: data.kind,
    drawn,
    shown: drawn || !!url,
    path: data.image_path,
    url,
    bgPath: data.bg_path,
    bgUrl,
  };
}

// Choose one of the app-drawn invites (kind is one of DRAWN_INVITES). An
// uploaded design it replaces is deleted; the background photo is kept.
export async function saveDrawnInvite(activityId, kind) {
  if (!isDrawnInvite(kind)) throw new Error("unknown_invite");
  const { data: old, error: readErr } = await supabase
    .from("activity_invites")
    .select("image_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  if (readErr) throw readErr;
  const { error } = await supabase.from("activity_invites").upsert({
    activity_id: activityId,
    kind,
    image_path: null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  if (old?.image_path) {
    await supabase.storage.from(BUCKET).remove([old.image_path]);
  }
}

// The host's own photo behind a drawn invite (already fitted to the shape
// by "Fit it"). Belongs to the invite, not to one design: every drawn
// invite redraws with it. Choosing nothing yet keeps kind as it is.
export async function saveInviteBg(userId, activityId, blob) {
  const { data: old, error: readErr } = await supabase
    .from("activity_invites")
    .select("bg_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  if (readErr) throw readErr;
  const path = `${userId}/${activityId}/invite_bg_${Date.now()}.jpg`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg" });
  if (upErr) throw upErr;
  const { error } = await supabase.from("activity_invites").upsert({
    activity_id: activityId,
    bg_path: path,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
  if (old?.bg_path && old.bg_path !== path) {
    await supabase.storage.from(BUCKET).remove([old.bg_path]);
  }
  return path;
}

export async function removeInviteBg(activityId) {
  const { data: old } = await supabase
    .from("activity_invites")
    .select("bg_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  const { error } = await supabase
    .from("activity_invites")
    .update({ bg_path: null, updated_at: new Date().toISOString() })
    .eq("activity_id", activityId);
  if (error) throw error;
  if (old?.bg_path) await supabase.storage.from(BUCKET).remove([old.bg_path]);
}

export async function removeInvite(activityId) {
  const { data: old } = await supabase
    .from("activity_invites")
    .select("image_path, bg_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  const { error } = await supabase
    .from("activity_invites")
    .delete()
    .eq("activity_id", activityId);
  if (error) throw error;
  const paths = [old?.image_path, old?.bg_path].filter(Boolean);
  if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
}
