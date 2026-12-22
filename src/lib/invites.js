// PLAN INVITES (Dec 22, plan brief stage 3). A future plan can carry an
// invite: one tall 4:5 picture that becomes the card's cover. This stage is
// "your own" only: the host uploads a finished invite, fits it to the
// shape, and it is shown exactly as it is (the app writes nothing on top).
// Needs sql/2026-12-22_plan-invites.sql (table activity_invites + the
// storage read rule). App-drawn invites per look are stage 6.
import { supabase } from "../supabaseClient";

const BUCKET = "checkin-photos";
export const INVITE_W = 1080;
export const INVITE_H = 1350; // 4:5, Mark's ruling (one tall shape)
export const MAX_ZOOM = 4;

// ---- the fit maths (pure, tested in invites.test.js) ----------------------
// A fit is { zoom, cx, cy }: zoom 1 = the picture just covers the 4:5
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

// Draw the fitted part of the picture into a 1080x1350 JPEG. The host's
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

// The invite for a plan, with a signed link to its picture, or null. Quiet
// on every failure (no SQL yet, not allowed, no invite): the card must
// still open.
export async function fetchInvite(activityId) {
  if (!activityId) return null;
  const { data, error } = await supabase
    .from("activity_invites")
    .select("kind, image_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  if (error || !data?.image_path) return null;
  const { data: signed } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(data.image_path, 3600);
  if (!signed?.signedUrl) return null;
  return { kind: data.kind, path: data.image_path, url: signed.signedUrl };
}

export async function removeInvite(activityId) {
  const { data: old } = await supabase
    .from("activity_invites")
    .select("image_path")
    .eq("activity_id", activityId)
    .maybeSingle();
  const { error } = await supabase
    .from("activity_invites")
    .delete()
    .eq("activity_id", activityId);
  if (error) throw error;
  if (old?.image_path) {
    await supabase.storage.from(BUCKET).remove([old.image_path]);
  }
}
