// RSVPs for people with the app (Dec 22, plan brief stage 4). A reply is
// read off the invite's tag row, so the old two answers keep working:
//   going = the tag is ACCEPTED (and their own shard exists: Coming up)
//   cant  = the tag is REMOVED
//   maybe = the tag is still pending with rsvp 'maybe' (new column,
//           sql/2026-12-22_rsvps.sql)
// Nothing here stores a tense: replies only show while the plan is coming
// up, and that comes from the clock.
import { supabase } from "../supabaseClient";
import { fetchCheckinPhotos, deleteCheckinPhoto } from "./photos";

// ---- pure (tested in rsvp.test.js) -----------------------------------------
export function replyOf(tag) {
  if (!tag) return null;
  if (tag.status === "accepted") return "going";
  if (tag.status === "removed") return "cant";
  if (tag.status === "pending" && tag.rsvp === "maybe") return "maybe";
  return null; // invited, no reply yet
}

const RANK = { going: 3, maybe: 2, cant: 1 };

// Who's said what, one answer per person, host first among "going".
// Leaves out reciprocal rows (the "with [host]" mirror on a guest's own
// shard), join requests the host hasn't answered, and the host's own name.
export function tallyReplies(tags, hostId) {
  const best = new Map();
  for (const t of tags || []) {
    if (!t || !t.tagged_user_id) continue;
    if (t.reciprocal) continue;
    if (t.tagged_user_id === hostId) continue;
    if (t.status === "pending" && t.requested_by === t.tagged_user_id) continue;
    const r = replyOf(t);
    const prev = best.get(t.tagged_user_id);
    if (prev === undefined || (RANK[r] || 0) > (RANK[prev] || 0)) {
      best.set(t.tagged_user_id, r);
    }
  }
  const out = { going: [], maybe: [], cant: [], waiting: [] };
  if (hostId) out.going.push(hostId);
  for (const [id, r] of best) out[r || "waiting"].push(id);
  return out;
}

// "4 going · 1 maybe · 1 can't" (zero parts dropped; going always shown).
export function tallyLine(t) {
  const parts = [`${t.going.length} going`];
  if (t.maybe.length) parts.push(`${t.maybe.length} maybe`);
  if (t.cant.length) parts.push(`${t.cant.length} can't`);
  return parts.join(" · ");
}

// ---- reading -----------------------------------------------------------------
// True when the failure just means the Dec 22 RSVP SQL hasn't run yet.
export function needsRsvpSql(error) {
  if (!error) return false;
  if (["PGRST204", "42703"].includes(error.code)) return true;
  return /\brsvp\b/i.test(error.message || "") &&
    /(could not find|does not exist|schema cache)/i.test(error.message || "");
}

// Every tag on a plan's activities, with the rsvp column when it exists
// (a second, forgiving read: before the SQL runs the plan must still open).
export async function fetchReplyTags(activityIds) {
  const ids = (activityIds || []).filter(Boolean);
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from("activity_tags")
    .select("id, activity_id, tagged_user_id, status, requested_by, reciprocal")
    .in("activity_id", ids);
  if (error) return [];
  const rows = data || [];
  const maybe = await fetchRsvpByTag(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, rsvp: maybe[r.id] || null }));
}

// { tagId: rsvp } for the given tag rows; {} when the column isn't there.
export async function fetchRsvpByTag(tagIds) {
  const ids = (tagIds || []).filter(Boolean);
  if (!ids.length) return {};
  const { data, error } = await supabase
    .from("activity_tags")
    .select("id, rsvp")
    .in("id", ids);
  if (error) return {};
  return Object.fromEntries((data || []).map((r) => [r.id, r.rsvp || null]));
}

// ---- the "Ask for RSVPs" switch ----------------------------------------------
// activities.ask_rsvps on the plan's ROOT (sql/2026-12-22_ask-rsvps.sql).
// Default ON; any read failure (no SQL yet) also means on.
export async function saveAskRsvps(rootId, on) {
  const { data, error } = await supabase
    .from("activities")
    .update({ ask_rsvps: on })
    .eq("id", rootId)
    .select("id");
  if (error) return { error };
  // RLS-filtered updates succeed with ZERO rows.
  if (!data || data.length === 0) return { error: new Error("not_allowed") };
  return {};
}

// Of these activities, the ones whose plan has RSVPs switched off (a Set).
// A tag can sit on a guest's shard, so follow joined_from up to the root.
export async function fetchRsvpsOff(activityIds) {
  const start = Array.from(new Set((activityIds || []).filter(Boolean)));
  const off = new Set();
  const rows = {};
  let want = start;
  for (let hop = 0; hop < 4 && want.length; hop++) {
    const { data, error } = await supabase
      .from("activities")
      .select("id, joined_from, ask_rsvps")
      .in("id", want);
    if (error) return off;
    for (const r of data || []) rows[r.id] = r;
    want = (data || [])
      .map((r) => r.joined_from)
      .filter((id) => id && !rows[id]);
  }
  for (const id of start) {
    if (rootAsksRsvps(rows, id) === false) off.add(id);
  }
  return off;
}

// Pure: walk up to the root and read its switch. Unknown = on.
export function rootAsksRsvps(rows, id) {
  let r = rows[id];
  for (let hop = 0; r?.joined_from && rows[r.joined_from] && hop < 4; hop++) {
    r = rows[r.joined_from];
  }
  return r?.ask_rsvps !== false;
}

// ---- replying -----------------------------------------------------------------
async function stampRsvp(tagId, value) {
  // Best effort: going and can't are already carried by the tag's status.
  const { error } = await supabase
    .from("activity_tags")
    .update({ rsvp: value })
    .eq("id", tagId);
  if (error && !needsRsvpSql(error)) console.error("rsvp stamp failed:", error);
}

// "I'm in": the same mechanics as accepting a tag in Activity. Your own
// shard is created at the plan's time (or an existing same-night check-in
// is linked), the tag is accepted, and the mirror tag is written.
// plan = { activityId, hostId, venueId, label, timestamp }
export async function replyGoing(userId, tagId, plan) {
  const ts = new Date(plan.timestamp).getTime();
  const W = 12 * 60 * 60 * 1000;
  const { data: existing } = await supabase
    .from("activities")
    .select("id, joined_from")
    .eq("user_id", userId)
    .eq("venue_id", plan.venueId)
    .eq("kind", "checkin")
    .gte("created_at", new Date(ts - W).toISOString())
    .lte("created_at", new Date(ts + W).toISOString())
    .limit(1);
  let act = existing?.[0] || null;
  if (act) {
    if (!act.joined_from && act.id !== plan.activityId) {
      await supabase
        .from("activities")
        .update({ joined_from: plan.activityId })
        .eq("id", act.id);
    }
  } else {
    const ins = await supabase
      .from("activities")
      .insert({
        user_id: userId,
        kind: "checkin",
        venue_id: plan.venueId,
        label: plan.label || null,
        created_at: plan.timestamp,
        joined_from: plan.activityId,
      })
      .select("id")
      .single();
    if (ins.error) return { error: ins.error };
    act = ins.data;
  }
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("activity_tags")
    .update({ status: "accepted", responded_at: now })
    .eq("id", tagId);
  if (error) return { error };
  await stampRsvp(tagId, "going");
  if (act?.id && plan.hostId) {
    await supabase.from("activity_tags").upsert(
      {
        activity_id: act.id,
        tagged_user_id: plan.hostId,
        status: "accepted",
        responded_at: now,
        reciprocal: true,
      },
      { onConflict: "activity_id,tagged_user_id", ignoreDuplicates: true }
    );
  }
  return { activityId: act?.id || null };
}

// "Maybe" or "Can't". If they had said "I'm in", their own shard of the
// plan comes off first (it is what put the plan in their Coming up).
// value = "maybe" | "cant"
export async function replyNotGoing(userId, tagId, planActivityId, value) {
  const { data: shards } = await supabase
    .from("activities")
    .select("id")
    .eq("user_id", userId)
    .eq("joined_from", planActivityId);
  for (const s of shards || []) {
    try {
      const mine = (await fetchCheckinPhotos(s.id)).filter(
        (p) => p.user_id === userId
      );
      for (const m of mine) await deleteCheckinPhoto(m);
    } catch {}
    await supabase.from("activities").delete().eq("id", s.id);
  }
  const now = new Date().toISOString();
  if (value === "maybe") {
    const { error } = await supabase
      .from("activity_tags")
      .update({ status: "pending", rsvp: "maybe", responded_at: now })
      .eq("id", tagId);
    return error ? { error } : {};
  }
  const { error } = await supabase
    .from("activity_tags")
    .update({ status: "removed", responded_at: now })
    .eq("id", tagId);
  if (error) return { error };
  await stampRsvp(tagId, "cant");
  return {};
}
