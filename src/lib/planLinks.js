// ONE LINK PER PLAN (Dec 23, plan brief stage 5). flanit.co/c/<token> is the
// invite before the plan starts and the photo page from then on. The link
// row is the collect link that always existed; collect_photos on it says
// whether it takes photos. People without the app reply through
// reply_via_plan_link (sql/2026-12-23_plan-link-replies.sql) and are never
// messaged: the link is their only channel.
import { supabase } from "../supabaseClient";

// ---- pure (tested in planLinks.test.js) ------------------------------------
// Which page a link opens. Tense comes from the clock, never a stored flag.
export function linkPage(invite, now = Date.now()) {
  if (!invite?.starts_at) return "photos";
  if (new Date(invite.starts_at).getTime() > now) return "invite";
  return invite.collect_photos ? "photos" : "details";
}

const EMPTY = { going: [], maybe: [], cant: [], waiting: [] };

// Adds link replies to the members' tally. One answer per person: a member
// who is also tagged in the app keeps the answer from the app.
export function withLinkReplies(tally, linkReplies) {
  const out = {};
  for (const k of Object.keys(EMPTY)) out[k] = [...(tally?.[k] || [])];
  const known = new Set(Object.values(out).flat());
  for (const r of linkReplies || []) {
    if (!r?.user_id || known.has(r.user_id) || !out[r.reply]) continue;
    known.add(r.user_id);
    out[r.reply].push(r.user_id);
  }
  return out;
}

// "4 going · 1 maybe · 1 can't · 2 no reply" (guest list; empty parts drop).
export function guestLine(t) {
  const parts = [`${t.going.length} going`];
  if (t.maybe.length) parts.push(`${t.maybe.length} maybe`);
  if (t.cant.length) parts.push(`${t.cant.length} can't`);
  if (t.waiting.length) parts.push(`${t.waiting.length} no reply`);
  return parts.join(" · ");
}

// "Mark", "Mark and Resha", "Mark, Resha and Dan".
export function nameList(names) {
  const n = (names || []).filter(Boolean);
  if (n.length < 2) return n[0] || "";
  return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

// ---- the host's side ---------------------------------------------------------
// True when the failure just means the Dec 23 SQL hasn't run yet.
export function needsLinkSql(error) {
  if (!error) return false;
  if (["PGRST202", "PGRST204", "PGRST205", "42703", "42P01", "42883"].includes(error.code))
    return true;
  return /(could not find|does not exist|schema cache)/i.test(error.message || "");
}

function newToken() {
  return (
    crypto.randomUUID?.() ||
    `${Date.now()}${Math.random().toString(36).slice(2)}`
  ).replace(/-/g, "");
}

// The live link on an activity: { id, token, collect_photos } or false.
// Before the SQL runs every link is a photo link, as it always was.
export async function fetchPlanLink(activityId) {
  const read = (cols) =>
    supabase
      .from("checkin_collect_links")
      .select(cols)
      .eq("activity_id", activityId)
      .eq("revoked", false)
      .maybeSingle();
  let { data, error } = await read("id, token, revoked, collect_photos");
  if (error && needsLinkSql(error)) ({ data } = await read("id, token, revoked"));
  return data || false;
}

// Has this activity ever had a link? One that was turned off must not come
// back by itself.
export async function everHadLink(activityId) {
  const { data, error } = await supabase
    .from("checkin_collect_links")
    .select("id")
    .eq("activity_id", activityId)
    .limit(1);
  return !!error || (data || []).length > 0;
}

// A photo link is inserted without the new column, so it works with or
// without the SQL. A replies-only link needs it.
export async function mintPlanLink(activityId, collectPhotos) {
  const row = { activity_id: activityId, token: newToken() };
  if (!collectPhotos) row.collect_photos = false;
  const { data, error } = await supabase
    .from("checkin_collect_links")
    .insert(row)
    .select("id, token, revoked")
    .single();
  return { link: data ? { ...data, collect_photos: !!collectPhotos } : null, error };
}

export async function setLinkPhotos(linkId, on) {
  const { data, error } = await supabase
    .from("checkin_collect_links")
    .update({ collect_photos: on })
    .eq("id", linkId)
    .select("id");
  if (error) return { error };
  if (!data?.length) return { error: new Error("not_allowed") };
  return {};
}

export async function fetchLinkReplies(rootId) {
  if (!rootId) return [];
  const { data, error } = await supabase
    .from("plan_link_replies")
    .select("user_id, name, reply, is_member, created_at")
    .eq("activity_id", rootId)
    .order("created_at", { ascending: true });
  return error ? [] : data || [];
}

export async function removeLinkReply(rootId, replyUserId) {
  const { data, error } = await supabase
    .from("plan_link_replies")
    .delete()
    .eq("activity_id", rootId)
    .eq("user_id", replyUserId)
    .select("user_id");
  if (error) return { error };
  if (!data?.length) return { error: new Error("not_allowed") };
  return {};
}

// ---- the guest's side ----------------------------------------------------------
export async function fetchPlanInvite(token) {
  const { data, error } = await supabase.rpc("get_plan_invite", { p_token: token });
  return { invite: data || null, error };
}

// same = "yes, that earlier reply is mine" (sql/2026-12-24_link-reply-same-
// person.sql). Only sent when it's true, so replying works without that SQL.
export async function sendLinkReply(token, reply, name, same = false) {
  const args = { p_token: token, p_reply: reply, p_name: name || null };
  if (same) args.p_same = true;
  const { error } = await supabase.rpc("reply_via_plan_link", args);
  return { error };
}

// A new browser typed a name that already replied: that earlier reply, or
// null for any other error.
export function takenReply(error) {
  if (!/name_taken/.test(error?.message || "")) return null;
  return ["going", "maybe", "cant"].includes(error.details) ? error.details : "going";
}

// Someone WITH an account who replied on the link: "i'm in" puts the plan
// in their Coming up (their own copy, joined to the plan, as accepting an
// invite does); any other answer takes that copy away again.
export async function syncMemberCopy(userId, invite, reply) {
  const { data: mine } = await supabase
    .from("activities")
    .select("id")
    .eq("user_id", userId)
    .eq("joined_from", invite.activity_id);
  if (reply !== "going") {
    for (const r of mine || [])
      await supabase.from("activities").delete().eq("id", r.id);
    return;
  }
  if (mine?.length) return;
  const { error } = await supabase.from("activities").insert({
    user_id: userId,
    kind: "checkin",
    venue_id: invite.venue_id,
    label: invite.label || null,
    created_at: invite.starts_at,
    joined_from: invite.activity_id,
  });
  if (error) console.error("Coming up copy failed (reply is safe):", error);
}
