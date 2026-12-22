// Activity surface — renders as the Activity bottom tab (asTab) or the legacy
// right-side slide-in drawer. Items are derived on the fly from existing
// tables (no `notifications` table yet — that's D.5): friend requests (inline
// Accept/Decline), accepted-back, session invites, "sent their picks" (host),
// "you're going to X" (guest), and connect-with-session-people rows.
// NEW vs EARLIER split via a localStorage timestamp: `flanit_drawer_last_seen`.
// Items with their relevant timestamp after last_seen are NEW. Updated when
// the drawer closes. Extracted verbatim from App.js (July 10, 2026).
import { useState, useEffect, useRef } from "react";
import { X, UserPlus, Check, MapPin, MessageCircle, Camera, Clock, CalendarDays, Bell } from "lucide-react";
import { pushState, enablePush, sendPush } from "../lib/push";
import { fetchRsvpByTag, fetchRsvpsOff, replyNotGoing, needsRsvpSql } from "../lib/rsvp";
import { spotCategory } from "./SpotSheet";
import {
  sendFriendRequest,
  acceptFriendRequest,
  friendRequestToast,
} from "../lib/friendships";

// Priority tiers for the Activity list (Mark, July 18): items that deal
// with the person directly outrank ambient news regardless of age.
// INBOX CUTOVER (Sep 22 — the notifications table, option B ruled Sep 7).
// Kinds listed here render from the inbox table for rows born after the
// epoch; their DERIVED twins are capped to before it. One source per item,
// no dupes, history preserved. Every other kind's rows accumulate silently
// until that kind is flipped over in a later pass.
const INBOX_EPOCH_MS = new Date("2026-09-23T00:00:00Z").getTime();
// map_shared (Dec 14): "Mark shared a map", taps through to /m/<token>.
const INBOX_RENDER_KINDS = new Set(["comment", "photos", "venue_share", "map_shared"]);

const KIND_WEIGHT = {
  tag_nudge: 0, // someone checked you in — answer them
  request_received: 0, // friend request — answer them
  join_request: 0, // someone joined your night — answer them
  session_invite: 1,
  session_nudge: 1,
  photo_nudge: 1,
  plan_reminder: 1, // today's plan — outranks ambient news, still dismissible
  session_timeup: 1, // your session ended on the clock — go decide
  event_reminder: 1, // today's event — same tier as the plan reminder
};
function itemWeight(i) {
  return KIND_WEIGHT[i.kind] ?? 2;
}

// Local midnight of the Monday strictly AFTER the given time — the session
// "Did you go?" nudge fires then for evening outings (Mark: following
// Monday covers the weekend).
function followingMonday(ts) {
  const d = new Date(ts);
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() + (((8 - m.getDay()) % 7) || 7));
  return m;
}

// Daytime outings (cafés) get asked the SAME afternoon (Mark, July 21:
// "if it's a coffee thing prompt in the afternoon") — 3pm local, or two
// hours later if the plan was already made after 3.
function afternoonAfter(ts) {
  const d = new Date(ts);
  const three = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    15,
    0,
    0
  ).getTime();
  return ts < three ? three : ts + 2 * 60 * 60 * 1000;
}

// DATED plans ask the day after the night (Aug 1, Mark: "If we have a date
// we should also ask them the day after — did you go here"). 10am local:
// late enough to be polite, early enough that the night is fresh.
function morningAfter(ts) {
  const d = new Date(ts);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + 1,
    10,
    0,
    0
  ).getTime();
}
import { supabase } from "../supabaseClient";
import { FriendAvatar } from "./FriendAvatar";
import { CheckinThreadSheet } from "./CheckinThreadSheet";
import { timeAgoShort, whenAgo } from "../lib/checkins";
import { realName } from "../lib/names";
import { readDismissed, dismissItems } from "../lib/dismissed";

// Tiny corner timestamp on every Activity card (Mark, July 25): "2h" while
// fresh, "yesterday", then a date — same ladder as the check-in card.
function whenLabel(ts) {
  if (!ts) return "";
  const ms = Date.now() - new Date(ts).getTime();
  if (ms < 0) return ""; // future-dated nudge windows — say nothing
  // Short form in a corner: "2h", "yesterday", "18 Jul" — same calendar
  // rules as lib/checkins' whenAgo, minus the "ago".
  return whenAgo(ts).replace(/ ago$/, "");
}

// SWIPE-LEFT TO DISMISS (Aug, Mark: the ✕ overlay "is especially bad when
// there is also a CTA" — the right edge already belongs to chevrons and
// comment buttons). No visible control: the standard notification-tray
// gesture. touch-action pan-y keeps vertical scroll native; the row only
// captures the gesture once it's clearly horizontal. Tier-0 rows (pending
// asks) don't swipe — canDismiss gates the whole thing.
function DismissableRow({ canDismiss, onDismiss, children }) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const touch = useRef(null); // {x, y, horizontal}
  if (!canDismiss) return children;
  return (
    <div className="relative overflow-hidden" style={{ touchAction: "pan-y" }}>
      {/* The reveal behind the card — light red (Mark's call). */}
      {dx < -8 && (
        <div className="absolute inset-0 flex items-center justify-end rounded-2xl bg-[#b3261e]/10 pr-5 text-xs font-medium text-[#b3261e]">
          Dismiss
        </div>
      )}
      <div
        style={{
          transform: `translateX(${dx}px)`,
          transition: touch.current ? "none" : "transform 0.18s ease",
          opacity: leaving ? 0 : 1,
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = { x: t.clientX, y: t.clientY, horizontal: false };
        }}
        onTouchMove={(e) => {
          const s = touch.current;
          if (!s) return;
          const t = e.touches[0];
          const mx = t.clientX - s.x;
          const my = t.clientY - s.y;
          if (!s.horizontal) {
            if (Math.abs(mx) < 8 || Math.abs(mx) < Math.abs(my)) return;
            s.horizontal = true;
          }
          setDx(Math.min(0, mx)); // left only
        }}
        onTouchEnd={() => {
          const wasHorizontal = touch.current?.horizontal;
          touch.current = null;
          if (wasHorizontal && dx < -72) {
            setLeaving(true);
            setDx(-window.innerWidth);
            setTimeout(onDismiss, 180);
          } else {
            setDx(0);
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Last loaded items, module-level — reopening the tab paints instantly from
// this while load() refreshes in the background (stale-while-revalidate).
let drawerCache = null; // { uid, items }

export function ActivityDrawer({ userId, onClose, onOpenProfile, onOpenSession, onOpenVenue, onCheckIn, onOpenSpot, profileIncomplete = false, onFinishProfile, showToast, asTab = false }) {
  const [items, setItems] = useState(() =>
    drawerCache && drawerCache.uid === userId ? drawerCache.items : null
  ); // null = loading
  // Dismissed ids (Aug, Mark) — per-device, see lib/dismissed.js.
  const [dismissed, setDismissed] = useState(() => readDismissed());
  function dismiss(ids) {
    dismissItems(ids);
    setDismissed(readDismissed());
    // Inbox rows (nx_<id>) dismiss SERVER-SIDE too — this is the whole
    // point of the table: dismissed follows the account, not the device.
    const inboxIds = ids
      .filter((id) => String(id).startsWith("nx_"))
      .map((id) => Number(String(id).slice(3)))
      .filter((n) => Number.isFinite(n));
    if (inboxIds.length > 0) {
      supabase
        .from("notifications")
        .update({ dismissed_at: new Date().toISOString() })
        .in("id", inboxIds)
        .then(() => {}, () => {});
    }
  }
  const [acting, setActing] = useState(null); // friendship.id mid-update
  const [thread, setThread] = useState(null); // open comment thread sheet
  const [visibleCount, setVisibleCount] = useState(10); // "Show more" paging
  // Push enable prompt: shown until granted/dismissed. iOS needs the app
  // installed first — that state points at /install instead.
  const [pushPrompt, setPushPrompt] = useState(() => {
    try {
      if (localStorage.getItem("flanit_push_prompt_dismissed")) return null;
    } catch {}
    const s = pushState();
    return s === "default" || s === "need-install" ? s : null;
  });
  const [lastSeen] = useState(() => {
    const stored = localStorage.getItem("flanit_drawer_last_seen");
    return stored ? new Date(stored) : new Date(0);
  });

  // ---- Session "Did you go?" nudge helpers (Mark, July 16: fires the
  // following Monday, no matter when the outing was — one weekly moment).
  const SESSION_NUDGE_DONE_KEY = "flanit_session_nudges_done";
  function readNudgesDone() {
    try {
      return new Set(
        JSON.parse(localStorage.getItem(SESSION_NUDGE_DONE_KEY) || "[]")
      );
    } catch {
      return new Set();
    }
  }
  function markNudgeDone(sessionId) {
    const done = readNudgesDone();
    done.add(sessionId);
    try {
      localStorage.setItem(
        SESSION_NUDGE_DONE_KEY,
        JSON.stringify(Array.from(done))
      );
    } catch {}
  }

  async function load() {
    if (!userId) return;
    const [incomingRes, acceptedRes, hostedRes, myPartsRes, invitesRes, myFriendsRes] =
      await Promise.all([
      // Pending requests where I'm addressee — actionable items.
      supabase
        .from("friendships")
        .select("id, requester_id, created_at, status")
        .eq("addressee_id", userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      // Accepted requests where I'm requester, recently — they accepted me.
      supabase
        .from("friendships")
        .select("id, addressee_id, responded_at, status")
        .eq("requester_id", userId)
        .eq("status", "accepted")
        .not("responded_at", "is", null)
        .order("responded_at", { ascending: false })
        .limit(20),
      // Sessions I host — guests' submissions + time's-up items both need
      // the clock and decision fields (July 31).
      supabase
        .from("match_sessions")
        .select("id, name, mode, expires_at, decided_venue_id, expected_others")
        .eq("host_user_id", userId),
      // Sessions I'm in — to surface a host's final decision.
      supabase
        .from("session_participants")
        .select("session_id")
        .eq("user_id", userId),
      // Sessions a friend invited me to (that I haven't joined yet).
      supabase
        .from("session_invites")
        .select("session_id, inviter_id, created_at")
        .eq("invitee_id", userId)
        .order("created_at", { ascending: false }),
      // All my accepted friendships (both directions) — for check-in items.
      supabase
        .from("friendships")
        .select("requester_id, addressee_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
    ]);

    const incomingRows = incomingRes.data || [];
    const acceptedRows = acceptedRes.data || [];

    // Hydrate profiles for every referenced other-party user_id.
    const otherIds = new Set();
    incomingRows.forEach((r) => otherIds.add(r.requester_id));
    acceptedRows.forEach((r) => otherIds.add(r.addressee_id));

    // All derivation blocks below run CONCURRENTLY — they only depend on the
    // phase-1 results, and running them in sequence was the drawer's whole
    // slowness (each block is 1–4 further round-trips).
    const requestsP = (async () => {
      let profilesById = {};
      if (otherIds.size > 0) {
        const { data: profileRows } = await supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", Array.from(otherIds));
        profilesById = Object.fromEntries(
          (profileRows || []).map((p) => [p.id, p])
        );
      }
      const incomingItems = incomingRows.map((r) => ({
        kind: "request_received",
        id: `req_${r.id}`,
        friendshipId: r.id,
        otherId: r.requester_id,
        profile: profilesById[r.requester_id] || null,
        timestamp: r.created_at,
      }));
      const acceptedItems = acceptedRows.map((r) => ({
        kind: "request_accepted",
        id: `acc_${r.id}`,
        otherId: r.addressee_id,
        profile: profilesById[r.addressee_id] || null,
        timestamp: r.responded_at,
      }));
      return [incomingItems, acceptedItems];
    })();

    // ---- Host: guests who submitted their picks on sessions I host ----
    const hostedRows = hostedRes.data || [];
    const hostedNameById = Object.fromEntries(
      hostedRows.map((s) => [s.id, s.name])
    );
    const submittedP = (async () => {
      let submittedItems = [];
      if (hostedRows.length === 0) return submittedItems;
      const { data: subRows } = await supabase
        .from("session_participants")
        .select("session_id, user_id, display_name, submitted_at")
        .in("session_id", hostedRows.map((s) => s.id))
        .neq("user_id", userId)
        .not("submitted_at", "is", null)
        .order("submitted_at", { ascending: false })
        .limit(30);
      submittedItems = (subRows || []).map((r) => ({
        kind: "session_submitted",
        id: `sub_${r.session_id}_${r.user_id}`,
        sessionId: r.session_id,
        guestName: r.display_name || "A guest",
        sessionName: hostedNameById[r.session_id] || "your session",
        timestamp: r.submitted_at,
      }));
      return submittedItems;
    })();

    // ---- Host: sessions whose CLOCK ended them, undecided, with votes ----
    // (July 31, Mark: "session time up — 2 out of 3 submitted, see results").
    // The push at expiry comes from whichever guest device noticed; this item
    // is the host's durable record of the same moment. 7-day window; skipped
    // once decided or when nobody submitted (nothing to decide from).
    const timeUpP = (async () => {
      const items = [];
      const now = Date.now();
      const WEEK = 7 * 24 * 60 * 60 * 1000;
      const ended = hostedRows.filter(
        (s) =>
          s.mode === "concurrent" &&
          !s.decided_venue_id &&
          s.expires_at &&
          now > new Date(s.expires_at).getTime() &&
          now - new Date(s.expires_at).getTime() < WEEK
      );
      if (ended.length === 0) return items;
      const { data: parts } = await supabase
        .from("session_participants")
        .select("session_id, user_id, submitted_at")
        .in("session_id", ended.map((s) => s.id));
      for (const s of ended) {
        const others = (parts || []).filter(
          (p) => p.session_id === s.id && p.user_id !== userId
        );
        const submitted = others.filter((p) => p.submitted_at).length;
        if (submitted === 0) continue;
        items.push({
          kind: "session_timeup",
          id: `stu_${s.id}`,
          sessionId: s.id,
          sessionName: s.name || "your session",
          submitted,
          expected: s.expected_others || others.length,
          timestamp: s.expires_at,
        });
      }
      return items;
    })();

    // ---- Guest: a host's final pick on a session I'm in (not hosting) ----
    const myPartRows = myPartsRes.data || [];
    const decidedP = (async () => {
      let decidedItems = [];
      if (myPartRows.length === 0) return decidedItems;
      const { data: decidedRows } = await supabase
        .from("match_sessions")
        .select("id, name, host_user_id, decided_venue_id, decided_for, updated_at")
        .in("id", myPartRows.map((p) => p.session_id))
        .not("decided_venue_id", "is", null)
        .neq("host_user_id", userId);
      // Host names for the headline (Mark, Aug 20: "[Host] has decided —
      // you're going to [Venue]") — one lookup for all decided sessions.
      const hostIds = Array.from(
        new Set((decidedRows || []).map((s) => s.host_user_id).filter(Boolean))
      );
      let hostNameById = {};
      if (hostIds.length > 0) {
        const { data: hostProfs } = await supabase
          .from("profiles")
          .select("id, display_name")
          .in("id", hostIds);
        hostNameById = Object.fromEntries(
          (hostProfs || []).map((p) => [
            p.id,
            (p.display_name || "").split(" ")[0],
          ])
        );
      }
      // Resolve venue names via the shortlist RPC (bypasses venues RLS so
      // host-imported decided venues still show their name).
      decidedItems = await Promise.all(
        (decidedRows || []).map(async (s) => {
          let venueName = "a spot";
          const { data: vts } = await supabase.rpc(
            "get_session_shortlist_venues",
            { p_session_id: s.id }
          );
          const v = (vts || []).find((x) => x.id === s.decided_venue_id);
          if (v?.name) venueName = v.name;
          return {
            kind: "session_decided",
            id: `dec_${s.id}`,
            sessionId: s.id,
            venueName,
            hostName: hostNameById[s.host_user_id] || null,
            sessionName: s.name || "your session",
            decidedFor: s.decided_for || null, // the plan's WHEN (Aug 1)
            timestamp: s.updated_at,
          };
        })
      );
      return decidedItems;
    })();

    // ---- Connect: people from my sessions I'm not yet connected with ----
    // Add (signed-up) or invite (anon) each one — actionable from the drawer.
    const connectP = (async () => {
      let connectItems = [];
      if (myPartRows.length === 0) return connectItems;
      const [coPartsRes, myFriendshipsRes] = await Promise.all([
        supabase
          .from("session_participants")
          .select("session_id, user_id, display_name, joined_at")
          .in("session_id", myPartRows.map((p) => p.session_id))
          .neq("user_id", userId)
          .order("joined_at", { ascending: false }),
        supabase
          .from("friendships")
          .select("requester_id, addressee_id, status")
          .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
      ]);
      // Skip anyone I already have any friendship history with (any status).
      const hasFriendship = new Set();
      (myFriendshipsRes.data || []).forEach((f) => {
        hasFriendship.add(
          f.requester_id === userId ? f.addressee_id : f.requester_id
        );
      });
      const coById = new Map();
      (coPartsRes.data || []).forEach((p) => {
        if (!p.user_id || hasFriendship.has(p.user_id)) return;
        if (!coById.has(p.user_id)) coById.set(p.user_id, p);
      });
      const coIds = Array.from(coById.keys());
      if (coIds.length > 0) {
        const { data: acctRows } = await supabase.rpc("get_account_user_ids", {
          p_user_ids: coIds,
        });
        const signedUp = new Set((acctRows || []).map((r) => r.user_id));
        const { data: avRows } = await supabase
          .from("profiles")
          .select("id, avatar_url")
          .in("id", coIds);
        const avatarByUid = new Map(
          (avRows || []).filter((r) => r.avatar_url).map((r) => [r.id, r.avatar_url])
        );
        // A guest who signs up mid-session exists TWICE in the participants —
        // their abandoned anon uid and their real account, same name, same
        // session (July 31, Mark: Dama showed as both "Add" and "Invite").
        // The real account is the person; the anon shell's Invite row is
        // noise. Dedupe by name-within-session, keeping the signed-up uid.
        const signedUpNameKeys = new Set(
          coIds
            .filter((uid) => signedUp.has(uid))
            .map((uid) => {
              const p = coById.get(uid);
              return `${p.session_id}|${(realName(p.display_name) || "").toLowerCase()}`;
            })
            .filter((k) => !k.endsWith("|"))
        );
        connectItems = coIds
          .filter((uid) => {
            if (signedUp.has(uid)) return true;
            const p = coById.get(uid);
            const key = `${p.session_id}|${(realName(p.display_name) || "").toLowerCase()}`;
            return key.endsWith("|") || !signedUpNameKeys.has(key);
          })
          .map((uid) => {
            const p = coById.get(uid);
            return {
              kind: signedUp.has(uid) ? "connect_add" : "connect_invite",
              id: `con_${uid}`,
              otherId: uid,
              // realName: rows written before the July 31 fix can carry the
              // trigger's "New user" placeholder — "Someone" reads as intended.
              name: realName(p.display_name) || "Someone",
              avatar: avatarByUid.get(uid) || null,
              timestamp: p.joined_at,
            };
          });
      }
      return connectItems;
    })();

    // ---- Friend check-ins ("[Name] is at [venue]") — last 7 days ----
    const friendIds = Array.from(
      new Set(
        (myFriendsRes.data || []).map((f) =>
          f.requester_id === userId ? f.addressee_id : f.requester_id
        )
      )
    );
    const checkinP = (async () => {
      let checkinItems = [];
      if (friendIds.length === 0) return checkinItems;
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data: checkinRows } = await supabase
        .from("activities")
        .select("id, user_id, venue_id, created_at, label, show_live")
        .eq("kind", "checkin")
        .in("user_id", friendIds)
        .gte("created_at", weekAgo)
        // UPCOMING nights stay silent until they happen (Aug 1, Mark) — a
        // future created_at passes the week window AND reads as ultra-fresh
        // ("MB is at X · Right now" for an event next Tuesday). The item
        // appears naturally once the date arrives.
        .lte("created_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(20);
      if (checkinRows && checkinRows.length > 0) {
        const checkinUserIds = Array.from(new Set(checkinRows.map((r) => r.user_id)));
        const venueIds = Array.from(new Set(checkinRows.map((r) => r.venue_id)));
        const [profsRes, venuesRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, display_name, username, avatar_url")
            .in("id", checkinUserIds),
          // Plain venues read — RLS may hide a friend's own unverified venue;
          // those fall back to "a spot" rather than leaking or breaking.
          supabase.from("venues").select("*").in("id", venueIds),
        ]);
        const profById = Object.fromEntries(
          (profsRes.data || []).map((p) => [p.id, p])
        );
        const venueById = Object.fromEntries(
          (venuesRes.data || []).map((v) => [v.id, v])
        );
        // Comment counts for these check-ins, one query (RLS trims to what
        // the viewer may see anyway).
        const countByActivity = {};
        {
          const { data: cRows } = await supabase
            .from("activity_comments")
            .select("activity_id")
            .in("activity_id", checkinRows.map((r) => r.id));
          for (const c of cRows || []) {
            countByActivity[c.activity_id] =
              (countByActivity[c.activity_id] || 0) + 1;
          }
        }
        // "with [names]" — ACCEPTED tags only (July 31, Mark: SayIdo saw "MB
        // checked in · with Resha" when Resha hadn't accepted, and isn't
        // SayIdo's friend).
        //
        // These items are shown to a THIRD PARTY — a friend of the check-in's
        // owner — and this block used to render pending tags too. A pending tag
        // is an ASK, not a fact: publishing it names someone who never agreed
        // to appear, to an audience they didn't choose, and it breaks the
        // promise the tag picker makes ("They'll be asked before their friends
        // see anything"). Acceptance IS the consent to be named on the card, so
        // acceptance is the gate.
        const withByActivity = {};
        {
          const { data: rawTRows } = await supabase
            .from("activity_tags")
            .select("activity_id, tagged_user_id, status, requested_by")
            .in("activity_id", checkinRows.map((r) => r.id))
            .eq("status", "accepted");
          const tRows = rawTRows || [];
          const taggedIds = Array.from(
            new Set((tRows || []).map((t) => t.tagged_user_id))
          );
          let tagProfById = {};
          if (taggedIds.length > 0) {
            const { data: tp } = await supabase
              .from("profiles")
              .select("id, display_name")
              .in("id", taggedIds);
            tagProfById = Object.fromEntries((tp || []).map((p) => [p.id, p]));
          }
          for (const t of tRows || []) {
            const nm = (tagProfById[t.tagged_user_id]?.display_name || "").split(" ")[0];
            if (!nm) continue;
            (withByActivity[t.activity_id] = withByActivity[t.activity_id] || []).push(nm);
          }
        }
        checkinItems = checkinRows.map((r) => ({
          kind: "friend_checkin",
          id: `chk_${r.id}`,
          activityId: r.id,
          otherId: r.user_id,
          profile: profById[r.user_id] || null,
          venueObj: venueById[r.venue_id] || null,
          venueName: venueById[r.venue_id]?.name || "a spot",
          label: r.label || null,
          withNames: withByActivity[r.id] || [],
          commentCount: countByActivity[r.id] || 0,
          // Presence is the toggle (Aug, Mark): a quiet check-in renders
          // as history ("checked in at"), never as a live "is at".
          showLive: r.show_live !== false,
          timestamp: r.created_at,
        }));
      }
      return checkinItems;
    })();

    // ---- Tag nudges: "[Name] checked you in at [venue]" (pending only) ----
    const tagNudgeP = (async () => {
      let tagNudgeItems = [];
      const { data: rawTagRows } = await supabase
        .from("activity_tags")
        .select("id, activity_id, created_at, requested_by")
        .eq("tagged_user_id", userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(10);
      // Exclude my own join requests — those are the OWNER's to answer.
      const tagRows = (rawTagRows || []).filter(
        (t) => t.requested_by !== userId
      );
      if (tagRows && tagRows.length > 0) {
        const actIds = tagRows.map((t) => t.activity_id);
        const { data: acts } = await supabase
          .from("activities")
          .select("id, user_id, venue_id, label, created_at")
          .in("id", actIds);
        const actById = Object.fromEntries((acts || []).map((a) => [a.id, a]));
        const taggerIds = Array.from(
          new Set((acts || []).map((a) => a.user_id))
        );
        const venueIds = Array.from(
          new Set((acts || []).map((a) => a.venue_id).filter(Boolean))
        );
        const [profsRes, venuesRes] = await Promise.all([
          taggerIds.length
            ? supabase
                .from("profiles")
                .select("id, display_name, username, avatar_url")
                .in("id", taggerIds)
            : { data: [] },
          venueIds.length
            ? supabase.from("venues").select("*").in("id", venueIds)
            : { data: [] },
        ]);
        const tProfById = Object.fromEntries(
          (profsRes.data || []).map((p) => [p.id, p])
        );
        const vById2 = Object.fromEntries(
          (venuesRes.data || []).map((v) => [v.id, v])
        );
        // RSVPs (Dec 22): a "maybe" keeps its row here as a reminder.
        // A plan with "Ask for RSVPs" off keeps I'm in / Can't, no Maybe.
        const [rsvpByTag, rsvpsOff] = await Promise.all([
          fetchRsvpByTag(tagRows.map((t) => t.id)),
          fetchRsvpsOff(tagRows.map((t) => t.activity_id)),
        ]);
        tagNudgeItems = tagRows
          .filter((t) => actById[t.activity_id])
          .map((t) => {
            const act = actById[t.activity_id];
            return {
              rsvp: rsvpByTag[t.id] || null,
              askRsvps: !rsvpsOff.has(t.activity_id),
              kind: "tag_nudge",
              id: `tag_${t.id}`,
              tagId: t.id,
              activityId: t.activity_id,
              otherId: act.user_id,
              profile: tProfById[act.user_id] || null,
              venueId: act.venue_id,
              venueName: vById2[act.venue_id]?.name || "a spot",
              venueObj: vById2[act.venue_id] || null, // accept → card opens wired
              label: act.label || null,
              checkinTimestamp: act.created_at,
              timestamp: t.created_at,
            };
          });
      }
      // MUTUAL CONSENT ACROSS SHARDS (July 24 — Mark + Renasha's coffee):
      // both answered "Did you go?" separately, then each tagged the OTHER
      // from their own card. Two consents existed on two shards, yet both
      // got asked to accept. Rule: if I've already tagged the tagger on my
      // OWN same-night check-in at the same venue, my consent is on record
      // — auto-accept their tag silently, link my shard into the night, and
      // render no ask. (Their side resolves symmetrically when they open
      // Activity; my outgoing tag is theirs to complete, not mine.)
      if (tagNudgeItems.length > 0) {
        const W = 12 * 60 * 60 * 1000;
        const kept = [];
        for (const it of tagNudgeItems) {
          try {
            if (!it.venueId) {
              kept.push(it);
              continue;
            }
            const ts = new Date(it.checkinTimestamp).getTime();
            const { data: myActs } = await supabase
              .from("activities")
              .select("id, joined_from")
              .eq("user_id", userId)
              .eq("kind", "checkin")
              .eq("venue_id", it.venueId)
              .gte("created_at", new Date(ts - W).toISOString())
              .lte("created_at", new Date(ts + W).toISOString());
            if (!myActs || myActs.length === 0) {
              kept.push(it);
              continue;
            }
            const { data: myTags } = await supabase
              .from("activity_tags")
              .select("id, activity_id, requested_by")
              .in("activity_id", myActs.map((a) => a.id))
              .eq("tagged_user_id", it.otherId);
            // My initiative only — their self-request on my shard is THEIR
            // consent, not mine.
            const myConsent = (myTags || []).find(
              (t) => t.requested_by !== it.otherId
            );
            if (!myConsent) {
              kept.push(it);
              continue;
            }
            // Two consents → complete silently. No push, no toast.
            await supabase
              .from("activity_tags")
              .update({
                status: "accepted",
                responded_at: new Date().toISOString(),
              })
              .eq("id", it.tagId);
            // Link my shard into their night — unless THEIR shard already
            // points at mine (they resolved first; a back-edge would cycle
            // the root walk).
            const shard = myActs.find((a) => a.id === myConsent.activity_id);
            if (shard && !shard.joined_from && shard.id !== it.activityId) {
              const { data: theirs } = await supabase
                .from("activities")
                .select("joined_from")
                .eq("id", it.activityId)
                .maybeSingle();
              if (theirs?.joined_from !== shard.id) {
                await supabase
                  .from("activities")
                  .update({ joined_from: it.activityId })
                  .eq("id", shard.id);
              }
            }
          } catch (e) {
            console.error("Cross-shard auto-accept failed:", e);
            kept.push(it); // fall back to the manual ask
          }
        }
        tagNudgeItems = kept;
      }
      return tagNudgeItems;
    })();

    // ---- Join requests: "[X] is here too — add them to your check-in?" ----
    // Self-requested tags on MY check-ins (requested_by = tagged user),
    // awaiting MY accept (their name renders nowhere until then).
    const joinReqP = (async () => {
      const reqItems = [];
      const { data: myActs } = await supabase
        .from("activities")
        .select("id, venue_id")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .gte(
          "created_at",
          new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
        );
      if (!myActs || myActs.length === 0) return reqItems;
      const { data: reqs } = await supabase
        .from("activity_tags")
        .select("id, activity_id, tagged_user_id, requested_by, created_at, status")
        .in("activity_id", myActs.map((a) => a.id))
        .eq("status", "pending");
      const selfReqs = (reqs || []).filter(
        (t) => t.requested_by === t.tagged_user_id
      );
      if (selfReqs.length === 0) return reqItems;
      const actById = Object.fromEntries(myActs.map((a) => [a.id, a]));
      const uids = Array.from(new Set(selfReqs.map((t) => t.tagged_user_id)));
      const venueIds = Array.from(
        new Set(
          selfReqs
            .map((t) => actById[t.activity_id]?.venue_id)
            .filter(Boolean)
        )
      );
      const [profsRes, vensRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", uids),
        venueIds.length
          ? supabase.from("venues").select("id, name").in("id", venueIds)
          : { data: [] },
      ]);
      const pById = Object.fromEntries((profsRes.data || []).map((p) => [p.id, p]));
      const vNameById = Object.fromEntries(
        (vensRes.data || []).map((v) => [v.id, v.name])
      );
      for (const t of selfReqs) {
        reqItems.push({
          kind: "join_request",
          id: `jr_${t.id}`,
          tagId: t.id,
          activityId: t.activity_id,
          otherId: t.tagged_user_id,
          profile: pById[t.tagged_user_id] || null,
          venueName: vNameById[actById[t.activity_id]?.venue_id] || "your check-in",
          timestamp: t.created_at,
        });
      }
      return reqItems;
    })();

    // ---- Morning-after photo nudge: MY photoless check-ins, 12–36h old ----
    // The one deliberate self-item: prompts collection at the moment people
    // relive the night. Self-expires (window), disappears once photos exist.
    const photoNudgeP = (async () => {
      const nudgeItems = [];
      const from = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
      const to = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
      const { data: acts } = await supabase
        .from("activities")
        .select("id, venue_id, label, created_at, is_album")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .gte("created_at", from)
        .lte("created_at", to);
      if (!acts || acts.length === 0) return nudgeItems;
      const [photosRes, vensRes] = await Promise.all([
        supabase
          .from("activity_photos")
          .select("activity_id")
          .in("activity_id", acts.map((a) => a.id)),
        supabase
          .from("venues")
          .select("*")
          .in("id", Array.from(new Set(acts.map((a) => a.venue_id)))),
      ]);
      const hasPhotos = new Set((photosRes.data || []).map((p) => p.activity_id));
      const venById = Object.fromEntries(
        (vensRes.data || []).map((v) => [v.id, v])
      );
      for (const a of acts) {
        if (hasPhotos.has(a.id)) continue;
        nudgeItems.push({
          kind: "photo_nudge",
          id: `pn_${a.id}`,
          activityId: a.id,
          ownerId: userId,
          venueObj: venById[a.venue_id] || null,
          venueName: venById[a.venue_id]?.name || "that spot",
          label: a.label || null,
          // Album door #2 (Aug 21): a PLAIN night's nudge offers the album;
          // an album that's merely photoless keeps the add-photos ask.
          isAlbum: a.is_album === true,
          checkinTimestamp: a.created_at,
          // Surfaces as NEW the morning after, not buried at check-in time.
          timestamp: new Date(
            new Date(a.created_at).getTime() + 12 * 60 * 60 * 1000
          ).toISOString(),
        });
      }
      return nudgeItems;
    })();

    // ---- Session "Did you go?" nudge: decided sessions I hosted or joined,
    // surfaced the FOLLOWING MONDAY after the outing (event_at for planned
    // sessions, decision time for Right Now). Yes → backdated check-in +
    // photos; Not yet → dismissed (localStorage). Window: that one week.
    const sessionNudgeP = (async () => {
      const nudges = [];
      const sessIds = Array.from(
        new Set([
          ...hostedRows.map((s) => s.id),
          ...myPartRows.map((p) => p.session_id),
        ])
      );
      if (sessIds.length === 0) return nudges;
      const doneSet = readNudgesDone();
      const { data: sess } = await supabase
        .from("match_sessions")
        .select("id, name, decided_venue_id, decided_for, event_at, updated_at")
        .in("id", sessIds)
        .not("decided_venue_id", "is", null);
      const now = Date.now();
      const WEEK = 7 * 24 * 60 * 60 * 1000;
      // The outing's reference time: the PLAN'S when (decided_for) beats the
      // decide moment — a Tuesday plan locked on Sunday should nudge off
      // Tuesday, not Sunday. ref <= now keeps upcoming plans silent.
      const nudgeRef = (s) =>
        new Date(s.decided_for || s.event_at || s.updated_at).getTime();
      // Loose prefilter — the real window depends on the VENUE TYPE (café =
      // same afternoon, else following Monday), decided per candidate below.
      const candidates = (sess || []).filter((s) => {
        if (doneSet.has(s.id)) return false;
        const ref = nudgeRef(s);
        return ref <= now && now - ref < 16 * 24 * 60 * 60 * 1000;
      });
      if (candidates.length === 0) return nudges;
      // If they checked in near the outing, we already know they went.
      const { data: myCheckins } = await supabase
        .from("activities")
        .select("venue_id, created_at")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .in(
          "venue_id",
          Array.from(new Set(candidates.map((s) => s.decided_venue_id)))
        );
      // Venues read DIRECTLY (July 31 — Mark decided on a café at 11:31, no
      // nudge by 4:30). The old path resolved through the CURATED shortlist
      // RPC, which returns nothing for a Right Now session — so `type` was
      // undefined, the café test failed, and every Right Now café quietly
      // waited for Monday. Open venue reads (July 13) made the RPC workaround
      // unnecessary for signed-in users anyway.
      const { data: nudgeVens } = await supabase
        .from("venues")
        .select("*")
        .in(
          "id",
          Array.from(new Set(candidates.map((s) => s.decided_venue_id)))
        );
      const nudgeVenById = new Map((nudgeVens || []).map((v) => [v.id, v]));
      for (const s of candidates) {
        const ref = nudgeRef(s);
        const went = (myCheckins || []).some(
          (c) =>
            c.venue_id === s.decided_venue_id &&
            Math.abs(new Date(c.created_at).getTime() - ref) <
              48 * 60 * 60 * 1000
        );
        if (went) continue;
        const v = nudgeVenById.get(s.decided_venue_id) || null;
        const venueObj = v;
        const venueName = v?.name || "the spot you picked";
        // Café = same-afternoon ask; everything else waits for Monday.
        // Case-INSENSITIVE and loose on purpose: the data holds "cafe",
        // "Cafe" and could hold "Café" or "Coffee shop" — the second bug
        // behind the missing nudge was `=== "cafe"` failing on a capital C.
        const t = (v?.type || "").toLowerCase();
        const isDaytime = t.includes("caf") || t.includes("coffee");
        // DATED plan (decided_for meaningfully after the decide write) →
        // ask the morning after the night. Right-now decides keep the
        // outing-aware rule: café = same afternoon, else following Monday.
        const dated =
          s.decided_for &&
          new Date(s.decided_for).getTime() -
            new Date(s.updated_at).getTime() >
            60 * 60 * 1000;
        const start = dated
          ? morningAfter(ref)
          : isDaytime
          ? afternoonAfter(ref)
          : followingMonday(ref).getTime();
        if (now < start || now >= start + WEEK) continue;
        nudges.push({
          kind: "session_nudge",
          id: `sn_${s.id}`,
          sessionId: s.id,
          venueId: s.decided_venue_id,
          venueName,
          venueObj,
          sessionName: s.name || null,
          refTimestamp: s.event_at || s.updated_at,
          timestamp: new Date(start).toISOString(), // NEW when the ask opens
        });
      }
      return nudges;
    })();

    // ---- PLAN REMINDER (Aug 20, Mark: "the date set should nudge as a
    // reminder. You're going here tonight"). On the DAY of a locked plan —
    // host and guests alike — one item: "You're going to [venue] tonight".
    // Shows from midnight until 3h after the slot, timestamped at the slot
    // so it surfaces as NEW as the moment approaches. Drawer half only;
    // the lock-screen push at the right time is the server cron's job.
    const reminderP = (async () => {
      const items = [];
      const ids = Array.from(
        new Set([
          ...hostedRows.map((s) => s.id),
          ...myPartRows.map((p) => p.session_id),
        ])
      );
      if (ids.length === 0) return items;
      const { data: sess } = await supabase
        .from("match_sessions")
        .select("id, decided_venue_id, decided_for")
        .in("id", ids)
        .not("decided_venue_id", "is", null)
        .not("decided_for", "is", null);
      const now = Date.now();
      const todays = (sess || []).filter((s) => {
        const t = new Date(s.decided_for);
        return (
          t.toDateString() === new Date().toDateString() &&
          now < t.getTime() + 3 * 60 * 60 * 1000
        );
      });
      for (const s of todays) {
        let venueName = "your spot";
        const { data: vts } = await supabase.rpc(
          "get_session_shortlist_venues",
          { p_session_id: s.id }
        );
        const v = (vts || []).find((x) => x.id === s.decided_venue_id);
        if (v?.name) venueName = v.name;
        // Pick Together sessions have NO shortlist rows, so the RPC comes
        // back empty and the item read "your spot" (Oct 9 field find).
        // Venue reads are open — resolve directly.
        if (venueName === "your spot") {
          const { data: dv } = await supabase
            .from("venues")
            .select("name")
            .eq("id", s.decided_venue_id)
            .maybeSingle();
          if (dv?.name) venueName = dv.name;
        }
        items.push({
          kind: "plan_reminder",
          id: `rem_${s.id}`,
          sessionId: s.id,
          venueName,
          decidedFor: s.decided_for,
          timestamp: s.decided_for,
        });
      }
      return items;
    })();

    // ---- "[Friend] added [Name] as a friend" — social-graph news via the
    // friends_new_friendships SECURITY DEFINER RPC (friendships RLS is
    // party-only). 7-day window; errors (RPC not yet run) fail silent.
    const friendNewsP = (async () => {
      const newsItems = [];
      const since = new Date(
        Date.now() - 7 * 24 * 60 * 60 * 1000
      ).toISOString();
      const { data: rows, error } = await supabase.rpc(
        "friends_new_friendships",
        { p_since: since }
      );
      if (error || !rows || rows.length === 0) return newsItems;
      // Both-sides-my-friend pairs come back twice — dedupe by pair.
      const seenPair = new Set();
      const clean = rows
        .filter((r) => {
          const k = [r.friend_id, r.other_id].sort().join("_");
          if (seenPair.has(k)) return false;
          seenPair.add(k);
          return true;
        })
        .slice(0, 15);
      const ids = Array.from(
        new Set(clean.flatMap((r) => [r.friend_id, r.other_id]))
      );
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids);
      const pById = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      for (const r of clean) {
        newsItems.push({
          kind: "friend_new_friend",
          id: `fnf_${[r.friend_id, r.other_id].sort().join("_")}`,
          friendId: r.friend_id,
          otherId: r.other_id,
          friendProfile: pById[r.friend_id] || null,
          otherProfile: pById[r.other_id] || null,
          timestamp: r.responded_at,
        });
      }
      return newsItems;
    })();

    // ---- Comments + reactions on MY check-ins ----
    const commentP = (async () => {
      // Comments + reactions across MY NIGHTS (July 25 doctrine, Mark-
      // approved): comments are conversation — every participant gets the
      // item, wherever in the night they landed. Reactions: card-level →
      // every participant; photo/comment reactions → only the author.
      // Night = my shard's root + one level (same walk as the photo items).
      let commentItems = [];
      let reactionItems = [];
      // 60 DAYS, not 7 (Aug 30, Mark's field find: "New comment" pushes on
      // older nights had no drawer item). The window is on MY SHARD's
      // timestamp, but pushes have no window — and the cron era made late
      // activity on old nights normal (morning-after invites, backdated
      // did-you-go check-ins), so a week silently ate real items. The
      // comment/reaction queries stay recency-capped by order+limit.
      const lookback = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const { data: myActs } = await supabase
        .from("activities")
        .select("id, venue_id, created_at, label, joined_from")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .gte("created_at", lookback)
        .order("created_at", { ascending: false })
        .limit(200);
      if (myActs && myActs.length > 0) {
        const cRootIds = Array.from(
          new Set(myActs.map((a) => a.joined_from || a.id))
        );
        const [cRootsRes, cKidsRes] = await Promise.all([
          supabase
            .from("activities")
            .select("id, joined_from")
            .in("id", cRootIds),
          supabase
            .from("activities")
            .select("id, joined_from")
            .in("joined_from", cRootIds),
        ]);
        const cActById = {};
        for (const a of [
          ...(cRootsRes.data || []),
          ...(cKidsRes.data || []),
          ...myActs,
        ])
          cActById[a.id] = a;
        const cNightIds = Object.keys(cActById).map(Number);
        const cRootOf = (id) => {
          const a = cActById[id];
          return a ? a.joined_from || a.id : id;
        };
        const myShardByRoot = {};
        for (const m of myActs) {
          const r = m.joined_from || m.id;
          if (!myShardByRoot[r]) myShardByRoot[r] = m;
        }
        const [cRes, rRes] = await Promise.all([
          supabase
            .from("activity_comments")
            .select("id, activity_id, user_id, body, created_at, photo_id")
            .in("activity_id", cNightIds)
            .neq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("activity_reactions")
            .select("id, activity_id, photo_id, comment_id, user_id, emoji, created_at")
            .in("activity_id", cNightIds)
            .neq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(30),
        ]);
        const cRows = (cRes.data || []).filter(
          (c) => myShardByRoot[cRootOf(c.activity_id)]
        );
        let rRows = (rRes.data || []).filter(
          (r) => myShardByRoot[cRootOf(r.activity_id)]
        );
        // Targeted reactions (photo/comment) are applause for the AUTHOR —
        // keep only the ones on MY content.
        const targeted = rRows.filter((r) => r.photo_id || r.comment_id);
        if (targeted.length > 0) {
          const phIds = Array.from(
            new Set(targeted.map((r) => r.photo_id).filter(Boolean))
          );
          const cmIds = Array.from(
            new Set(targeted.map((r) => r.comment_id).filter(Boolean))
          );
          const [phRes, cmRes] = await Promise.all([
            phIds.length
              ? supabase
                  .from("activity_photos")
                  .select("id, user_id")
                  .in("id", phIds)
              : Promise.resolve({ data: [] }),
            cmIds.length
              ? supabase
                  .from("activity_comments")
                  .select("id, user_id")
                  .in("id", cmIds)
              : Promise.resolve({ data: [] }),
          ]);
          const phOwner = Object.fromEntries(
            (phRes.data || []).map((x) => [x.id, x.user_id])
          );
          const cmOwner = Object.fromEntries(
            (cmRes.data || []).map((x) => [x.id, x.user_id])
          );
          rRows = rRows.filter((r) => {
            if (!r.photo_id && !r.comment_id) return true; // card-level
            const owner = r.photo_id ? phOwner[r.photo_id] : cmOwner[r.comment_id];
            return owner === userId;
          });
        }
        if (cRows.length > 0 || rRows.length > 0) {
          const personIds = Array.from(
            new Set([...cRows, ...rRows].map((x) => x.user_id))
          );
          const venueIds = Array.from(
            new Set(
              [...cRows, ...rRows]
                .map(
                  (x) => myShardByRoot[cRootOf(x.activity_id)]?.venue_id
                )
                .filter(Boolean)
            )
          );
          const [profsRes, venuesRes] = await Promise.all([
            supabase
              .from("profiles")
              .select("id, display_name, username, avatar_url")
              .in("id", personIds),
            venueIds.length
              ? supabase.from("venues").select("*").in("id", venueIds)
              : Promise.resolve({ data: [] }),
          ]);
          const profById2 = Object.fromEntries(
            (profsRes.data || []).map((p) => [p.id, p])
          );
          const vById = Object.fromEntries(
            (venuesRes.data || []).map((v) => [v.id, v])
          );
          // One item per NIGHT (latest comment shown), not one per comment.
          const seenAct = new Set();
          for (const c of cRows) {
            const root = cRootOf(c.activity_id);
            if (seenAct.has(root)) continue;
            seenAct.add(root);
            const shard = myShardByRoot[root];
            commentItems.push({
              kind: "checkin_comment",
              id: `cmt_${c.id}`,
              activityId: shard.id, // MY shard — card merges the cluster
              ownerId: userId,
              profile: profById2[c.user_id] || null,
              venueName: vById[shard.venue_id]?.name || "your check-in",
              venueObj: vById[shard.venue_id] || null,
              body: c.body,
              photoId: c.photo_id || null,
              label: shard.label || null,
              checkinTimestamp: shard.created_at,
              timestamp: c.created_at,
            });
          }
          // Same rule for reactions: latest per night.
          const seenRx = new Set();
          for (const r of rRows) {
            const root = cRootOf(r.activity_id);
            if (seenRx.has(root)) continue;
            seenRx.add(root);
            const shard = myShardByRoot[root];
            reactionItems.push({
              kind: "checkin_reaction",
              id: `rx_${r.id}`,
              activityId: shard.id,
              ownerId: userId,
              profile: profById2[r.user_id] || null,
              emoji: r.emoji,
              onPhoto: !!r.photo_id,
              photoId: r.photo_id || null,
              venueName: vById[shard.venue_id]?.name || "your check-in",
              venueObj: vById[shard.venue_id] || null,
              label: shard.label || null,
              checkinTimestamp: shard.created_at,
              timestamp: r.created_at,
            });
          }
        }
      }
      return [commentItems, reactionItems];
    })();

    // ---- Session invites a friend sent me (not ones I've already joined) ----
    const inviteP = (async () => {
      const myPartSessionIds = new Set(myPartRows.map((p) => p.session_id));
      const inviteRows = (invitesRes.data || []).filter(
        (r) => !myPartSessionIds.has(r.session_id)
      );
      let inviteItems = [];
      if (inviteRows.length === 0) return inviteItems;
      const inviterIds = Array.from(new Set(inviteRows.map((r) => r.inviter_id)));
      const invSessionIds = Array.from(new Set(inviteRows.map((r) => r.session_id)));
      const [inviterProfsRes, invSessRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", inviterIds),
        supabase.from("match_sessions").select("id, name").in("id", invSessionIds),
      ]);
      const inviterById = Object.fromEntries(
        (inviterProfsRes.data || []).map((p) => [p.id, p])
      );
      const sessNameById = Object.fromEntries(
        (invSessRes.data || []).map((s) => [s.id, s.name])
      );
      inviteItems = inviteRows.map((r) => {
        const inviter = inviterById[r.inviter_id];
        const inviterName =
          inviter?.display_name?.trim() ||
          (inviter?.username ? `@${inviter.username}` : "A friend");
        return {
          kind: "session_invite",
          id: `inv_${r.session_id}_${r.inviter_id}`,
          sessionId: r.session_id,
          inviterName,
          avatar: inviter?.avatar_url || null,
          sessionName: sessNameById[r.session_id] || "a session",
          timestamp: r.created_at,
        };
      });
      return inviteItems;
    })();

    // ---- Venue shares: "[X] shared [venue] with you" → opens the card ----
    const venueShareP = (async () => {
      const { data: rows } = await supabase
        .from("venue_shares")
        .select("id, from_user, venue_id, created_at")
        .eq("to_user", userId)
        .order("created_at", { ascending: false })
        .limit(10);
      if (!rows || rows.length === 0) return [];
      const fromIds = Array.from(new Set(rows.map((r) => r.from_user)));
      const vIds = Array.from(new Set(rows.map((r) => r.venue_id)));
      const [profsRes, vRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", fromIds),
        supabase.from("venues").select("*").in("id", vIds),
      ]);
      const pById = Object.fromEntries(
        (profsRes.data || []).map((p) => [p.id, p])
      );
      const vShareById = Object.fromEntries(
        (vRes.data || []).map((v) => [v.id, v])
      );
      return rows
        .filter((r) => vShareById[r.venue_id])
        .map((r) => ({
          kind: "venue_share",
          id: `vshare_${r.id}`,
          otherId: r.from_user,
          profile: pById[r.from_user] || null,
          venueName: vShareById[r.venue_id]?.name || "a spot",
          venueObj: vShareById[r.venue_id] || null,
          timestamp: r.created_at,
        }));
    })();

    // ---- New photos on MY nights (July 25 v2): "[Name] added N photos at
    // [venue]". Covers BOTH via-link guests (photos parked on my shard) and
    // participants uploading from the card (photos on THEIR shard in my
    // night) — the in-app path was silent (Mark's field test). Night = my
    // shard's root + one level, same walk as meet-people. ----
    const guestUploadP = (async () => {
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const { data: mineRows } = await supabase
        .from("activities")
        .select("id, venue_id, label, joined_from, created_at")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString())
        .order("created_at", { ascending: false })
        .limit(10);
      const myShards = mineRows || [];
      if (myShards.length === 0) return [];
      const guRootIds = Array.from(
        new Set(myShards.map((a) => a.joined_from || a.id))
      );
      const [guRootsRes, guKidsRes] = await Promise.all([
        supabase
          .from("activities")
          .select("id, user_id, joined_from")
          .in("id", guRootIds),
        supabase
          .from("activities")
          .select("id, user_id, joined_from")
          .in("joined_from", guRootIds),
      ]);
      const gActById = {};
      for (const a of [
        ...(guRootsRes.data || []),
        ...(guKidsRes.data || []),
        ...myShards,
      ])
        gActById[a.id] = a;
      const nightIds = Object.keys(gActById).map(Number);
      const { data: ph } = await supabase
        .from("activity_photos")
        .select("id, activity_id, user_id, created_at")
        .in("activity_id", nightIds)
        .neq("user_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!ph || ph.length === 0) return [];
      const rootOf = (id) => {
        const a = gActById[id];
        return a ? a.joined_from || a.id : id;
      };
      const myShardByRoot = {};
      for (const m of myShards) {
        const r = m.joined_from || m.id;
        if (!myShardByRoot[r]) myShardByRoot[r] = m;
      }
      // One item per (night, uploader): count + newest photo for deep-link.
      const groups = new Map();
      for (const r of ph) {
        const root = rootOf(r.activity_id);
        if (!myShardByRoot[root]) continue;
        const k = `${root}_${r.user_id}`;
        const g =
          groups.get(k) || {
            count: 0,
            latest: r.created_at,
            photoId: r.id,
            root,
            user_id: r.user_id,
          };
        g.count += 1;
        if (r.created_at > g.latest) {
          g.latest = r.created_at;
          g.photoId = r.id;
        }
        groups.set(k, g);
      }
      const list = Array.from(groups.values());
      if (list.length === 0) return [];
      const upIds = Array.from(new Set(list.map((g) => g.user_id)));
      const gVenueIds = Array.from(
        new Set(
          list
            .map((g) => myShardByRoot[g.root]?.venue_id)
            .filter(Boolean)
        )
      );
      const [profsRes, vRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", upIds),
        gVenueIds.length
          ? supabase.from("venues").select("*").in("id", gVenueIds)
          : { data: [] },
      ]);
      const gpById = Object.fromEntries(
        (profsRes.data || []).map((p) => [p.id, p])
      );
      const gvById = Object.fromEntries(
        (vRes.data || []).map((v) => [v.id, v])
      );
      return list.map((g) => {
        const shard = myShardByRoot[g.root];
        return {
          kind: "guest_upload",
          id: `gup_${g.root}_${g.user_id}`,
          activityId: shard.id, // open the card as MY shard; cluster merges
          ownerId: userId,
          photoId: g.photoId,
          count: g.count,
          profile: gpById[g.user_id] || null,
          venueId: shard.venue_id,
          venueName: gvById[shard.venue_id]?.name || "your check-in",
          venueObj: gvById[shard.venue_id] || null,
          label: shard.label || null,
          timestamp: g.latest,
        };
      });
    })();

    // ---- Meet the people from your check-ins (July 25, Mark): for each
    // recent night of MINE with other participants, one item listing
    // everyone — Add buttons for non-friends, display-only for friends.
    // Surfaces only while someone's still addable; ages out after 14 days.
    const meetPeopleP = (async () => {
      const since = new Date(Date.now() - 14 * 864e5).toISOString();
      const { data: mine } = await supabase
        .from("activities")
        .select("id, venue_id, joined_from, created_at")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!mine || mine.length === 0) return [];
      // Night members, one level around each shard: parent (or self) +
      // direct joins + accepted tags. Deep chains are rare; the card
      // handles them — this is a nudge, not the source of truth.
      const rootIds = Array.from(
        new Set(mine.map((a) => a.joined_from || a.id))
      );
      const [rootsRes, kidsRes] = await Promise.all([
        supabase
          .from("activities")
          .select("id, user_id, joined_from")
          .in("id", rootIds),
        supabase
          .from("activities")
          .select("id, user_id, joined_from")
          .in("joined_from", rootIds),
      ]);
      const nightActs = [...(rootsRes.data || []), ...(kidsRes.data || [])];
      const allActIds = Array.from(
        new Set([...nightActs.map((a) => a.id), ...mine.map((a) => a.id)])
      );
      const { data: tagRows2 } = await supabase
        .from("activity_tags")
        .select("activity_id, tagged_user_id")
        .in("activity_id", allActIds)
        .eq("status", "accepted");
      // My standing with everyone (accepted + pending, either direction).
      const { data: frRows } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id, status")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      const relById = {};
      for (const f of frRows || []) {
        const other =
          f.requester_id === userId ? f.addressee_id : f.requester_id;
        if (f.status === "accepted") relById[other] = "friend";
        // Direction-aware (July 25): they asked → Accept, I asked →
        // Requested. Same rule as the check-in card.
        else if (f.status === "pending" && !relById[other])
          relById[other] =
            f.requester_id === userId ? "pending_out" : "pending_in";
      }
      // Group people per night root.
      const peopleByRoot = new Map();
      const addPerson = (root, uid) => {
        if (!uid || uid === userId) return;
        if (!peopleByRoot.has(root)) peopleByRoot.set(root, new Set());
        peopleByRoot.get(root).add(uid);
      };
      const rootOf = (actId) => {
        const a =
          nightActs.find((x) => x.id === actId) ||
          mine.find((x) => x.id === actId);
        return a ? a.joined_from || a.id : actId;
      };
      for (const a of nightActs) addPerson(a.joined_from || a.id, a.user_id);
      for (const t of tagRows2 || [])
        addPerson(rootOf(t.activity_id), t.tagged_user_id);
      // Build one item per MY shard whose night has ≥1 non-friend.
      const candidates = [];
      const seenRoots = new Set();
      for (const m of mine) {
        const root = m.joined_from || m.id;
        if (seenRoots.has(root)) continue;
        seenRoots.add(root);
        const people = Array.from(peopleByRoot.get(root) || []);
        if (people.length === 0) continue;
        if (!people.some((uid) => !relById[uid])) continue; // all connected
        candidates.push({ shard: m, people });
      }
      if (candidates.length === 0) return [];
      const pplIds = Array.from(
        new Set(candidates.flatMap((c) => c.people))
      );
      const mpVenueIds = Array.from(
        new Set(candidates.map((c) => c.shard.venue_id).filter(Boolean))
      );
      const [pplRes, mvRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", pplIds),
        mpVenueIds.length
          ? supabase.from("venues").select("id, name").in("id", mpVenueIds)
          : { data: [] },
      ]);
      const mpProfById = Object.fromEntries(
        (pplRes.data || []).map((p) => [p.id, p])
      );
      const mvById = Object.fromEntries(
        (mvRes.data || []).map((v) => [v.id, v])
      );
      return candidates.map((c) => ({
        kind: "meet_people",
        id: `meet_${c.shard.joined_from || c.shard.id}`,
        activityId: c.shard.id,
        venueName: mvById[c.shard.venue_id]?.name || "your check-in",
        people: c.people.map((uid) => ({
          id: uid,
          profile: mpProfById[uid] || null,
          rel: relById[uid] || "none",
        })),
        timestamp: c.shard.created_at,
      }));
    })();

    // Everything lands together — one concurrent wave instead of a waterfall.
    // Each block is FUSED (July 25: one failing block was blanking the whole
    // drawer — Promise.all rejects as a unit). A failure logs its name and
    // contributes nothing; everyone else still renders.
    // ---- TAG ACCEPTED (Aug 30, Mark's field find: the "Tag accepted 🎉"
    // push had no drawer twin). Accepted tags on MY nights, newest first.
    // reciprocal=false excludes the auto-inserted counter-tags the accept
    // flow writes on the ACCEPTER's shard (drawer_parity.sql). Requires that
    // SQL — before it runs this block errors and the fuse eats it.
    const tagAcceptedP = (async () => {
      const out = [];
      const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const { data: mine } = await supabase
        .from("activities")
        .select("id, venue_id, label, created_at")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .order("created_at", { ascending: false })
        .limit(200);
      if (!mine || mine.length === 0) return out;
      const byId = Object.fromEntries(mine.map((a) => [a.id, a]));
      const { data: accs } = await supabase
        .from("activity_tags")
        .select("id, activity_id, tagged_user_id, responded_at")
        .in("activity_id", mine.map((a) => a.id))
        .eq("status", "accepted")
        .eq("reciprocal", false)
        .neq("tagged_user_id", userId)
        .gte("responded_at", since)
        .order("responded_at", { ascending: false })
        .limit(10);
      if (!accs || accs.length === 0) return out;
      const pIds = Array.from(new Set(accs.map((t) => t.tagged_user_id)));
      const vIds = Array.from(
        new Set(accs.map((t) => byId[t.activity_id]?.venue_id).filter(Boolean))
      );
      const [profsRes, vensRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", pIds),
        vIds.length
          ? supabase.from("venues").select("*").in("id", vIds)
          : Promise.resolve({ data: [] }),
      ]);
      const pById = Object.fromEntries((profsRes.data || []).map((p) => [p.id, p]));
      const vById = Object.fromEntries((vensRes.data || []).map((v) => [v.id, v]));
      for (const t of accs) {
        const act = byId[t.activity_id];
        if (!act) continue;
        out.push({
          kind: "tag_accepted",
          id: `tacc_${t.id}`,
          activityId: act.id,
          ownerId: userId,
          profile: pById[t.tagged_user_id] || null,
          otherId: t.tagged_user_id,
          venueName: vById[act.venue_id]?.name || "your check-in",
          venueObj: vById[act.venue_id] || null,
          label: act.label || null,
          checkinTimestamp: act.created_at,
          timestamp: t.responded_at,
        });
      }
      return out;
    })();

    // ---- EVENT REMINDERS (Aug 30) — the cron's job 5 pushes an hour out;
    // this is its drawer twin: today's is_event nights, mine + accepted
    // invites, from 3h before the slot until midnight after. Errors quietly
    // pre-events_stage2.sql, per the fuse.
    const eventReminderP = (async () => {
      const out = [];
      const nowMs = Date.now();
      const horizon = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();
      const past3h = new Date(nowMs - 3 * 60 * 60 * 1000).toISOString();
      const { data: myEv } = await supabase
        .from("activities")
        .select("id, user_id, venue_id, label, created_at")
        .eq("user_id", userId)
        .eq("kind", "checkin")
        .eq("is_event", true)
        .gte("created_at", past3h)
        .lte("created_at", horizon)
        .limit(10);
      const { data: myTags } = await supabase
        .from("activity_tags")
        .select("activity_id")
        .eq("tagged_user_id", userId)
        .eq("status", "accepted")
        .limit(200);
      let invEv = [];
      const tIds = (myTags || []).map((t) => t.activity_id);
      if (tIds.length > 0) {
        const { data } = await supabase
          .from("activities")
          .select("id, user_id, venue_id, label, created_at")
          .in("id", tIds)
          .eq("is_event", true)
          .gte("created_at", past3h)
          .lte("created_at", horizon);
        invEv = data || [];
      }
      const seen = new Set();
      const evs = [...(myEv || []), ...invEv].filter((a) =>
        seen.has(a.id) ? false : seen.add(a.id)
      );
      if (evs.length === 0) return out;
      const vIds = Array.from(new Set(evs.map((a) => a.venue_id).filter(Boolean)));
      const { data: vens } = vIds.length
        ? await supabase.from("venues").select("*").in("id", vIds)
        : { data: [] };
      const vById = Object.fromEntries((vens || []).map((v) => [v.id, v]));
      for (const a of evs) {
        out.push({
          kind: "event_reminder",
          id: `evrem_${a.id}`,
          activityId: a.id,
          ownerId: a.user_id,
          venueName: vById[a.venue_id]?.name || "your event",
          venueObj: vById[a.venue_id] || null,
          label: a.label || null,
          checkinTimestamp: a.created_at,
          timestamp: a.created_at,
        });
      }
      return out;
    })();

    // ---- SPOTS ADDED (Sep 6) — the friend knowledge layer's quiet drawer
    // item (Mark's ruling: drawer, no push). Friends' spots from the last
    // 14 days; RLS trims the select to your circle. Born WITH parity — no
    // push exists to lag behind. Errors quietly pre-spots.sql, per the fuse.
    const spotAddedP = (async () => {
      const out = [];
      const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const { data: rows } = await supabase
        .from("spots")
        .select("*")
        .neq("user_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(10);
      if (!rows || rows.length === 0) return out;
      const pIds = Array.from(new Set(rows.map((s) => s.user_id)));
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", pIds);
      const pById = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      for (const s of rows) {
        out.push({
          kind: "spot_added",
          id: `spot_${s.id}`,
          spot: { ...s, profile: pById[s.user_id] || null },
          profile: pById[s.user_id] || null,
          otherId: s.user_id,
          timestamp: s.created_at,
        });
      }
      return out;
    })();

    // ---- INBOX (Sep 22) — rows written at send time by /api/send-push and
    // the cron. Render only cutover kinds past the epoch (derived twins
    // cover everything before it); mark fetched rows read server-side so
    // the unread state follows the account.
    const inboxP = (async () => {
      const out = [];
      const { data: rows } = await supabase
        .from("notifications")
        .select("*")
        .is("dismissed_at", null)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!rows || rows.length === 0) return out;
      const unread = rows.filter((r) => !r.read_at).map((r) => r.id);
      if (unread.length > 0) {
        supabase
          .from("notifications")
          .update({ read_at: new Date().toISOString() })
          .in("id", unread)
          .then(() => {}, () => {});
      }
      const show = rows.filter(
        (r) =>
          INBOX_RENDER_KINDS.has(r.kind) &&
          new Date(r.created_at).getTime() >= INBOX_EPOCH_MS
      );
      if (show.length === 0) return out;
      const aIds = Array.from(
        new Set(show.map((r) => r.actor_id).filter(Boolean))
      );
      let pById = {};
      if (aIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .in("id", aIds);
        pById = Object.fromEntries((profs || []).map((p) => [p.id, p]));
      }
      for (const r of show) {
        out.push({
          kind: "inbox",
          id: `nx_${r.id}`,
          inboxKind: r.kind,
          title: r.title,
          body: r.body,
          url: r.url,
          data: r.data || {},
          profile: r.actor_id ? pById[r.actor_id] || null : null,
          otherId: r.actor_id || null,
          timestamp: r.created_at,
        });
      }
      return out;
    })();

    const fuse = (p, name, empty = []) =>
      p.catch((e) => {
        console.error(`Drawer block failed: ${name}`, e);
        return empty;
      });
    const [
      [incomingItems, acceptedItems],
      submittedItems,
      timeUpItems,
      decidedItems,
      connectItems,
      checkinItems,
      tagNudgeItems,
      [commentItems, reactionItems],
      inviteItems,
      photoNudgeItems,
      sessionNudgeItems,
      reminderItems,
      friendNewsItems,
      joinReqItems,
      venueShareItems,
      guestUploadItems,
      meetPeopleItems,
      tagAcceptedItems,
      eventReminderItems,
      spotAddedItems,
      inboxItems,
    ] = await Promise.all([
      fuse(requestsP, "requests", [[], []]),
      fuse(submittedP, "submitted"),
      fuse(timeUpP, "timeUp"),
      fuse(decidedP, "decided"),
      fuse(connectP, "connect"),
      fuse(checkinP, "checkins"),
      fuse(tagNudgeP, "tagNudges"),
      fuse(commentP, "comments", [[], []]),
      fuse(inviteP, "invites"),
      fuse(photoNudgeP, "photoNudges"),
      fuse(sessionNudgeP, "sessionNudges"),
      fuse(reminderP, "planReminders"),
      fuse(friendNewsP, "friendNews"),
      fuse(joinReqP, "joinReqs"),
      fuse(venueShareP, "venueShares"),
      fuse(guestUploadP, "guestUploads"),
      fuse(meetPeopleP, "meetPeople"),
      fuse(tagAcceptedP, "tagAccepted"),
      fuse(eventReminderP, "eventReminders"),
      fuse(spotAddedP, "spotsAdded"),
      fuse(inboxP, "inbox"),
    ]);

    const all = [
      ...incomingItems,
      ...acceptedItems,
      ...submittedItems,
      ...timeUpItems,
      ...decidedItems,
      ...connectItems,
      ...inviteItems,
      ...checkinItems,
      // Cutover kinds: derived twins cover history BEFORE the epoch, the
      // inbox owns everything after — one source per item, never both.
      ...commentItems.filter(
        (i) => new Date(i.timestamp).getTime() < INBOX_EPOCH_MS
      ),
      ...reactionItems,
      ...tagNudgeItems,
      ...photoNudgeItems,
      ...sessionNudgeItems,
      ...reminderItems,
      ...friendNewsItems,
      ...joinReqItems,
      ...venueShareItems.filter(
        (i) => new Date(i.timestamp).getTime() < INBOX_EPOCH_MS
      ),
      ...guestUploadItems.filter(
        (i) => new Date(i.timestamp).getTime() < INBOX_EPOCH_MS
      ),
      ...meetPeopleItems,
      ...tagAcceptedItems,
      ...eventReminderItems,
      ...spotAddedItems,
      ...inboxItems,
    ]
      // Weight before recency (Mark, July 18): items that DEAL WITH the
      // person — a pending tag, a friend request — outrank ambient news no
      // matter their age. Tiers: 0 = act-on-me, 1 = invitations/own nudges,
      // 2 = everything else; newest-first inside a tier.
      .sort(
        (a, b) =>
          itemWeight(a) - itemWeight(b) ||
          new Date(b.timestamp) - new Date(a.timestamp)
      );
    await applyNightNames(all);
    drawerCache = { uid: userId, items: all };
    setItems(all);
  }

  // NAME THE NIGHT, NOT THE LEG (July 31, Mark: "should the notification also
  // mention the venues and not just one of them?").
  //
  // Every block above names an item after the shard the content landed on. On
  // a night that hopped venues that's the wrong handle: Renasha uploads at the
  // third bar and you get "Everleigh" — somewhere you may never have been,
  // since you went home after the first one. Listing the whole trail doesn't
  // fix it either; a drawer row is one short line and "A → B → C" truncates to
  // nothing.
  //
  // So a night is named by its ROOT: the title if it has one, otherwise where
  // it started, plus "+N" for the other stops. Short, stable, and it doesn't
  // change as the night grows.
  //
  // Done ONCE here rather than in a dozen builders, and only for shards that
  // actually have a joined_from — a single-venue night takes no new code path.
  // Wrapped whole: this is presentation, and it must never be the reason the
  // drawer comes back empty (the lesson behind fuse()).
  async function applyNightNames(all) {
    try {
      const ids = Array.from(
        new Set(all.map((i) => i.activityId).filter(Boolean))
      );
      if (ids.length === 0) return;
      const { data: acts } = await supabase
        .from("activities")
        .select("id, joined_from, label")
        .in("id", ids);
      const actById = new Map((acts || []).map((a) => [a.id, a]));
      const linked = (acts || []).filter((a) => a.joined_from);

      // night_root is SECURITY DEFINER and walks the chain for us. Only the
      // linked few, so this stays a handful of calls at most.
      const rootByAct = new Map();
      await Promise.all(
        linked.map(async (a) => {
          const { data: root } = await supabase.rpc("night_root", {
            p_activity_id: a.id,
          });
          if (root) rootByAct.set(a.id, root);
        })
      );
      const rootIds = Array.from(new Set(rootByAct.values()));

      let rootById = new Map();
      let vName = new Map();
      const legCount = new Map();
      if (rootIds.length > 0) {
        const [{ data: roots }, { data: legs }] = await Promise.all([
          supabase
            .from("activities")
            .select("id, venue_id, label")
            .in("id", rootIds),
          supabase
            .from("activities")
            .select("id, joined_from")
            .in("joined_from", rootIds),
        ]);
        rootById = new Map((roots || []).map((r) => [r.id, r]));
        for (const l of legs || []) {
          legCount.set(l.joined_from, (legCount.get(l.joined_from) || 0) + 1);
        }
        const venueIds = Array.from(
          new Set((roots || []).map((r) => r.venue_id).filter(Boolean))
        );
        if (venueIds.length > 0) {
          const { data: vens } = await supabase
            .from("venues")
            .select("id, name")
            .in("id", venueIds);
          vName = new Map((vens || []).map((v) => [v.id, v.name]));
        }
      }

      for (const item of all) {
        if (!item.activityId) continue;
        const rootId = rootByAct.get(item.activityId);
        const root = rootId ? rootById.get(rootId) : null;

        // Where the night STARTED, with "+N" for the other stops.
        if (root) {
          const base = vName.get(root.venue_id);
          if (base) {
            const extra = legCount.get(rootId) || 0;
            item.venueName = extra > 0 ? `${base} +${extra}` : base;
          }
        }

        // TITLE FIRST (Mark, July 31: "prioritise the rest of the app that
        // way"). These rows read as sentences — "added photos at X" — so the
        // title has to occupy the venue slot rather than trail after it, or
        // the sentence names a place when the night has a better name. The
        // separate label suffix is cleared so it can't print twice.
        const title = root?.label || actById.get(item.activityId)?.label;
        if (title) {
          item.venueName = title;
          item.label = null;
        }
      }
    } catch (e) {
      console.error("Night naming skipped:", e);
    }
  }

  // Accept an incoming request by USER (the meet-people rows know uids,
  // not friendship ids). Row-count-checked — a stale request surfaces.
  async function acceptRequestFrom(otherId) {
    setActing(otherId);
    const ok = await acceptFriendRequest(userId, otherId);
    setActing(null);
    showToast?.(ok ? "You're friends now" : "Couldn't accept that");
    if (ok) await load();
  }

  // Shared with every other surface — see lib/friendships.js. The declined-row
  // and 23505 handling that used to live here moved there wholesale.
  async function sendRequest(otherId) {
    setActing(otherId);
    const result = await sendFriendRequest(userId, otherId);
    setActing(null);
    showToast?.(friendRequestToast(result));
    if (result !== "error") await load();
  }

  useEffect(() => {
    load();
    // Stamp the timestamp on close, not open — closing means "you've seen it."
    return () => {
      localStorage.setItem(
        "flanit_drawer_last_seen",
        new Date().toISOString()
      );
    };
    // load only depends on userId.
  }, [userId]);

  // Accept a tag: create YOUR OWN check-in, copying the venue, label, and the
  // ORIGINAL timestamp — a late accept lands as history ("checked in at"),
  // never a false live "is at" pin.
  async function acceptTag(item) {
    setActing(item.tagId);
    // DUPE GUARD (Mark + Renasha field test, July 21): "I'm here too" then
    // Accept created TWO check-ins — join guarded, accept didn't. If a
    // same-night check-in at this venue already exists, accepting just LINKS
    // it (tag accepted + reciprocal) instead of minting a twin.
    const ts = new Date(item.checkinTimestamp).getTime();
    const W = 12 * 60 * 60 * 1000;
    const { data: existing } = await supabase
      .from("activities")
      .select("id, joined_from")
      .eq("user_id", userId)
      .eq("venue_id", item.venueId)
      .eq("kind", "checkin")
      .gte("created_at", new Date(ts - W).toISOString())
      .lte("created_at", new Date(ts + W).toISOString())
      .limit(1);
    let act = existing?.[0] || null;
    let error = null;
    if (act) {
      // Adopt the existing check-in into the tagger's night (edge only).
      if (!act.joined_from && act.id !== item.activityId) {
        await supabase
          .from("activities")
          .update({ joined_from: item.activityId })
          .eq("id", act.id);
      }
    } else {
      const ins = await supabase
        .from("activities")
        .insert({
          user_id: userId,
          kind: "checkin",
          venue_id: item.venueId,
          label: item.label || null,
          created_at: item.checkinTimestamp,
          joined_from: item.activityId, // the night-graph edge
        })
        .select("id")
        .single();
      act = ins.data;
      error = ins.error;
    }
    if (!error) {
      await supabase
        .from("activity_tags")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("id", item.tagId);
      // Reciprocal tag: YOUR check-in says "with [tagger]" too — so your Been
      // list carries the companionship, not just theirs. Consent holds: they
      // tapped to tag you, you tapped to accept — both agreed to the
      // association. Inserted pre-accepted so it never nudges them back.
      if (act?.id) {
        // Upsert-ignore: the reciprocal may already exist (re-accepts,
        // linked-existing-check-in path).
        await supabase.from("activity_tags").upsert(
          {
            activity_id: act.id,
            tagged_user_id: item.otherId,
            status: "accepted",
            responded_at: new Date().toISOString(),
            reciprocal: true, // not a real accept — the tag_accepted drawer
            // item must never fire for these (drawer_parity.sql)
          },
          { onConflict: "activity_id,tagged_user_id", ignoreDuplicates: true }
        );
      }
      sendPush(
        item.otherId,
        "Tag accepted 🎉",
        `Your check-in at ${item.venueName} just got company`
      );
    }
    setActing(null);
    if (error) {
      console.error("Tag accept failed:", error);
      showToast?.("Couldn't check in");
      return;
    }
    await load();
    // Land them ON their new check-in with the camera tile waiting —
    // "Mark checked you in here — add photos" should end in adding photos.
    if (act?.id) {
      setThread({
        activityId: act.id,
        ownerId: userId,
        ownerName: "You",
        venueName: item.venueName,
        label: item.label || null,
        venueObj: item.venueObj || null,
        timestamp: item.checkinTimestamp,
      });
    }
  }

  // "Did you go?" → Yes: backdated check-in at the decided venue (lands in
  // Been, past the fresh window so no live pin), then the card opens with the
  // camera tile ready. Same mechanics as accepting a tag.
  async function sessionNudgeYes(item) {
    setActing(item.id);
    const { data: act, error } = await supabase
      .from("activities")
      .insert({
        user_id: userId,
        kind: "checkin",
        venue_id: item.venueId,
        created_at: item.refTimestamp,
      })
      .select("*")
      .single();
    setActing(null);
    if (error) {
      console.error("Session nudge check-in failed:", error);
      showToast?.("Couldn't add that");
      return;
    }
    markNudgeDone(item.sessionId);
    setItems((prev) => (prev || []).filter((i) => i.id !== item.id));
    // Oct 9 doctrine: the "Create an album?" interstitial RETIRED — the
    // card opens directly and its Add photos link is the album ask.
    setThread({
      activityId: act.id,
      ownerId: userId,
      ownerName: "You",
      venueName: item.venueName,
      venueObj: item.venueObj,
      timestamp: act.created_at,
    });
  }

  function sessionNudgeNo(item) {
    markNudgeDone(item.sessionId);
    setItems((prev) => (prev || []).filter((i) => i.id !== item.id));
  }

  // Join requests: the OWNER answers. Accept → their name joins your
  // with-line; decline → the request disappears (their shard stays in the
  // night either way — the edge was their consent, the name is yours).
  async function acceptJoinReq(item) {
    setActing(item.tagId);
    const { error } = await supabase
      .from("activity_tags")
      .update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("id", item.tagId);
    setActing(null);
    if (error) {
      console.error("Join request accept failed:", error);
      showToast?.("Couldn't add them");
      return;
    }
    sendPush(item.otherId, "You're on the check-in 🎉", `Added at ${item.venueName}`);
    await load();
  }

  async function declineJoinReq(item) {
    setActing(item.tagId);
    const { error } = await supabase
      .from("activity_tags")
      .delete()
      .eq("id", item.tagId);
    setActing(null);
    if (error) {
      console.error("Join request decline failed:", error);
      showToast?.("Couldn't update");
      return;
    }
    await load();
  }

  // "Maybe" on a future plan (Dec 22, RSVPs): the invite stays open and the
  // plan shows in Coming up marked as a maybe.
  async function maybeTag(item) {
    setActing(item.tagId);
    const { error } = await replyNotGoing(userId, item.tagId, item.activityId, "maybe");
    setActing(null);
    if (error) {
      console.error("Maybe failed:", error);
      showToast?.(
        needsRsvpSql(error)
          ? "Maybe needs the database update first"
          : "Couldn't update"
      );
      return;
    }
    showToast?.("Marked as maybe");
    await load();
  }

  // Remove: strips your name off the tagger's check-in too.
  async function removeTag(item) {
    setActing(item.tagId);
    const { error } = await supabase
      .from("activity_tags")
      .update({ status: "removed", responded_at: new Date().toISOString() })
      .eq("id", item.tagId);
    setActing(null);
    if (error) {
      console.error("Tag remove failed:", error);
      showToast?.("Couldn't update");
      return;
    }
    await load();
  }

  async function setStatus(friendshipId, newStatus) {
    setActing(friendshipId);
    const { error } = await supabase
      .from("friendships")
      .update({ status: newStatus })
      .eq("id", friendshipId);
    setActing(null);
    if (error) {
      console.error("Drawer action failed:", error);
      showToast?.("Couldn't update");
      return;
    }
    await load();
  }

  // Show the first 10 (NEW first), "Show more" reveals the rest — trims
  // render work on long histories. (Query cost is unchanged; the item
  // blocks still run — the cache is what makes reopen instant.)
  // Tier-0 items (pending tags, friend requests) sit in the TOP section
  // until dealt with — "seen" doesn't dismiss something awaiting an answer.
  // DISMISSED items (Aug, Mark) are filtered here: tier-0 can't be
  // dismissed (an unanswered ask isn't noise), everything else carries a ✕.
  const visibleItems = (items || []).filter((i) => !dismissed.has(i.id));
  const allNew = visibleItems.filter(
    (i) => itemWeight(i) === 0 || new Date(i.timestamp) > lastSeen
  );
  const allEarlier = visibleItems.filter(
    (i) => itemWeight(i) !== 0 && new Date(i.timestamp) <= lastSeen
  );
  const newItems = allNew.slice(0, visibleCount);
  const earlierItems = allEarlier.slice(
    0,
    Math.max(0, visibleCount - newItems.length)
  );
  const hiddenCount =
    allNew.length + allEarlier.length - newItems.length - earlierItems.length;

  const body = (
    <>
      <div className="flex items-center justify-between mb-4">
        <h2 className="fl-display text-[44px] font-black leading-none tracking-tight">Activity</h2>
        <div className="flex items-center gap-2">
          {/* Clear all (Aug, Mark: "a way to dismiss notifications") —
              sweeps everything dismissable; unanswered asks (tier 0) stay. */}
          {visibleItems.some((i) => itemWeight(i) !== 0) && (
            <button
              type="button"
              onClick={() =>
                dismiss(
                  visibleItems
                    .filter((i) => itemWeight(i) !== 0)
                    .map((i) => i.id)
                )
              }
              className="text-[13px] font-bold text-[#1a3025] px-2 py-1"
            >
              Clear all
            </button>
          )}
          {!asTab && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#1a3025]/75 hover:bg-[#1a3025]/[0.06]"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {pushPrompt && (
        <div className="w-full rounded-[18px] bg-[#90f972] p-3 flex items-center gap-3 mb-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a3025] text-[#90f972] text-base">
            🔔
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#1a3025]">
              Turn on notifications
            </p>
            <p className="text-[11px] text-[#1a3025]">
              {pushPrompt === "need-install"
                ? "Add Flanit to your home screen first. Then friends' reactions and check-ins reach you"
                : "Know when friends react, comment or check you in"}
            </p>
          </div>
          {pushPrompt === "need-install" ? (
            <a
              href="/install"
              className="shrink-0 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-9 px-3.5 active:scale-95 transition"
            >
              How
            </a>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const r = await enablePush(userId);
                if (r === "granted") {
                  setPushPrompt(null);
                  showToast?.("Notifications on 🔔");
                } else if (r === "denied") {
                  setPushPrompt(null);
                } else {
                  showToast?.("Couldn't turn those on");
                }
              }}
              className="shrink-0 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-9 px-3.5 active:scale-95 transition"
            >
              Turn on
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              setPushPrompt(null);
              try {
                localStorage.setItem("flanit_push_prompt_dismissed", "1");
              } catch {}
            }}
            className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[#1a3025]/60 hover:bg-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {profileIncomplete && (
        <button
          type="button"
          onClick={onFinishProfile}
          className="w-full text-left rounded-[18px] bg-[#90f972] p-3 flex items-center gap-3 mb-3 active:scale-[0.99] transition"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a3025] text-[#90f972]">
            <UserPlus size={16} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#1a3025]">Finish your profile</p>
            <p className="text-[11px] text-[#1a3025]">
              Add a username and photo so friends recognise you
            </p>
          </div>
          <span className="text-[#1a3025] text-lg leading-none shrink-0">›</span>
        </button>
      )}

      {items === null && (
        <p className="text-sm text-[#1a3025]/75 text-center py-8">Loading…</p>
      )}

      {items !== null && items.length === 0 && !profileIncomplete && (
        <div className="rounded-[18px] bg-white p-6 shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] text-center">
          <p className="text-sm text-[#1a3025]/75">Nothing here yet.</p>
          <p className="text-xs text-[#1a3025]/75 mt-1">
            Friend requests and people from your sessions show up here.
          </p>
        </div>
      )}

      {newItems.length > 0 && (
        <>
          <p className="fl-display text-base font-bold leading-none text-[#d64fd1] uppercase tracking-[0.1em] mb-2.5 px-1">
            New
          </p>
          <div className="space-y-2 mb-4">
            {newItems.map((item) => (
              <DismissableRow
                key={item.id}
                canDismiss={itemWeight(item) !== 0}
                onDismiss={() => dismiss([item.id])}
              >
              <ActivityItem
                item={item}
                isNew
                acting={
                  acting === item.friendshipId ||
                  acting === item.otherId ||
                  acting === item.tagId ||
                  acting === item.id
                }
                onAccept={() => setStatus(item.friendshipId, "accepted")}
                onDecline={() => setStatus(item.friendshipId, "declined")}
                onAddFriend={() => sendRequest(item.otherId)}
                onAddAnyFriend={(uid) => sendRequest(uid)}
                onAcceptAnyFriend={(uid) => acceptRequestFrom(uid)}
                onAcceptTag={() => acceptTag(item)}
                onRemoveTag={() => removeTag(item)}
                onMaybeTag={() => maybeTag(item)}
                onSessionNudgeYes={() => sessionNudgeYes(item)}
                onSessionNudgeNo={() => sessionNudgeNo(item)}
                onAcceptJoinReq={() => acceptJoinReq(item)}
                onDeclineJoinReq={() => declineJoinReq(item)}
                onOpenProfile={onOpenProfile}
                onOpenSession={onOpenSession}
                onOpenVenue={onOpenVenue}
                onOpenThread={setThread}
                onOpenSpot={onOpenSpot}
              />
              </DismissableRow>
            ))}
          </div>
        </>
      )}

      {earlierItems.length > 0 && (
        <>
          <p className="fl-display text-base font-bold leading-none text-[#d64fd1] uppercase tracking-[0.1em] mb-2.5 px-1">
            Earlier
          </p>
          <div className="space-y-2">
            {earlierItems.map((item) => (
              <DismissableRow
                key={item.id}
                canDismiss={itemWeight(item) !== 0}
                onDismiss={() => dismiss([item.id])}
              >
              <ActivityItem
                item={item}
                acting={
                  acting === item.friendshipId ||
                  acting === item.otherId ||
                  acting === item.tagId ||
                  acting === item.id
                }
                onAccept={() => setStatus(item.friendshipId, "accepted")}
                onDecline={() => setStatus(item.friendshipId, "declined")}
                onAddFriend={() => sendRequest(item.otherId)}
                onAddAnyFriend={(uid) => sendRequest(uid)}
                onAcceptAnyFriend={(uid) => acceptRequestFrom(uid)}
                onAcceptTag={() => acceptTag(item)}
                onRemoveTag={() => removeTag(item)}
                onMaybeTag={() => maybeTag(item)}
                onSessionNudgeYes={() => sessionNudgeYes(item)}
                onSessionNudgeNo={() => sessionNudgeNo(item)}
                onAcceptJoinReq={() => acceptJoinReq(item)}
                onDeclineJoinReq={() => declineJoinReq(item)}
                onOpenProfile={onOpenProfile}
                onOpenSession={onOpenSession}
                onOpenVenue={onOpenVenue}
                onOpenThread={setThread}
                onOpenSpot={onOpenSpot}
              />
              </DismissableRow>
            ))}
          </div>
        </>
      )}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setVisibleCount((c) => c + 20)}
          className="fl-display mt-3 w-full rounded-full bg-white pb-[10px] pt-[13px] text-sm font-bold leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-[0.99] transition"
        >
          Show {hiddenCount} more
        </button>
      )}

      {thread && (
        <CheckinThreadSheet
          thread={thread}
          userId={userId}
          showToast={showToast}
          onClose={() => {
            setThread(null);
            load(); // refresh comment counts / items after the conversation
          }}
          onOpenProfile={(uid) => {
            // Lookup renders ABOVE the card — keep the card open so Back
            // returns exactly here. Close only for self (Profile tab).
            if (uid === userId) setThread(null);
            onOpenProfile?.(uid);
          }}
          onOpenVenue={(v) => {
            // Thread stays open underneath; the venue card must stack
            // ABOVE it (Oct 12, Mark: it was opening at the base z and
            // hiding behind the night card). The hint rides to App.
            onOpenVenue?.(v, { aboveThread: true });
          }}
          onCheckIn={onCheckIn}
        />
      )}
    </>
  );

  if (asTab) {
    return (
      <div className="fl-body min-h-screen bg-[#fdfbf9] pb-28 text-[#1a3025]">
        <div className="px-5 pt-5 pb-4 max-w-md mx-auto">{body}</div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close notifications"
        onClick={onClose}
        className="fixed inset-0 z-[3490] bg-black/25"
      />
      <div className="fixed top-0 right-0 bottom-0 z-[3500] w-[78%] max-w-sm fl-body bg-[#fdfbf9] text-[#1a3025] overflow-y-auto shadow-xl">
        <div className="p-4">{body}</div>
      </div>
    </>
  );
}

// Single drawer item row. Visually distinguishes NEW with a soft green tinted
// background. Friend-request items get inline Accept/Decline; accepted-back
// items are informational.
function ActivityItem({ item, isNew, acting, onAccept, onDecline, onAddFriend, onAddAnyFriend, onAcceptAnyFriend, onAcceptTag, onRemoveTag, onMaybeTag, onSessionNudgeYes, onSessionNudgeNo, onAcceptJoinReq, onDeclineJoinReq, onOpenProfile, onOpenSession, onOpenVenue, onOpenThread, onOpenSpot }) {
  // In-card timestamp (July 25, Mark: 'it should go here') — appended to
  // each card's own meta line instead of floating in a corner.
  const when = whenLabel(item.timestamp);
  const whenSuffix = when ? ` \u00b7 ${when}` : "";
  const name = item.profile?.display_name || "Someone";
  const handle = item.profile?.username ? `@${item.profile.username}` : "";
  // RESTYLE (Dec 17): new rows are white with a lime dot (fl-act-new in
  // styles.css); earlier ones sit quieter on the paper.
  const bg = isNew ? "fl-act-new bg-white" : "bg-[#fdfbf9]";

  if (item.kind === "request_received") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <button
          type="button"
          onClick={() => onOpenProfile?.(item.otherId)}
          className="w-full flex items-center gap-3 text-left mb-3"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong> sent you a friend request
            </p>
            {handle && (
              <p className="text-[11px] text-[#1a3025]/75 truncate">{handle}{whenSuffix}</p>
            )}
          </div>
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={acting}
            onClick={onAccept}
            className="flex-1 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-11 disabled:opacity-50"
          >
            Accept
          </button>
          <button
            type="button"
            disabled={acting}
            onClick={onDecline}
            className="fl-gothic lowercase flex-1 h-11 rounded-[13px] bg-white text-xl leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] disabled:opacity-50"
          >
            Decline
          </button>
        </div>
      </div>
    );
  }

  if (item.kind === "request_accepted") {
    return (
      <button
        type="button"
        onClick={() => onOpenProfile?.(item.otherId)}
        className={`w-full rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 text-left active:scale-[0.99] transition`}
      >
        <FriendAvatar profile={item.profile} small />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{name}</strong> accepted your friend request
          </p>
          {handle && (
            <p className="text-[11px] text-[#1a3025]/75 truncate">{handle}{whenSuffix}</p>
          )}
        </div>
        <Check size={16} className="text-[#1a3025]" />
      </button>
    );
  }

  if (item.kind === "session_invite") {
    return (
      <button
        type="button"
        onClick={() => window.location.assign(`/s/${item.sessionId}`)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        {item.avatar ? (
          <img
            src={item.avatar}
            alt={item.inviterName}
            className="h-9 w-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a3025] text-[#90f972]">
            <UserPlus size={16} />
          </span>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{item.inviterName}</strong> invited you to a session
          </p>
          {/* No session name — it's GENERATED ("Right now"), never typed
              (July 31 rule; the drawer was the last surface leaking it). */}
          <p className="text-[11px] text-[#1a3025]/75 truncate">
            Tap to join{whenSuffix}
          </p>
        </div>
        <span className="text-[#1a3025]/60 text-lg leading-none shrink-0">›</span>
      </button>
    );
  }

  if (item.kind === "session_submitted") {
    return (
      <button
        type="button"
        onClick={() => onOpenSession?.(item.sessionId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025]">
          <Check size={16} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{item.guestName}</strong> sent their picks
          </p>
          <p className="text-[11px] text-[#1a3025]/75 truncate">
            See if there's a match{whenSuffix}
          </p>
        </div>
        <span className="text-[#1a3025]/60 text-lg leading-none shrink-0">›</span>
      </button>
    );
  }

  if (item.kind === "session_timeup") {
    return (
      <button
        type="button"
        onClick={() => onOpenSession?.(item.sessionId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fdfbf9] text-[#1a3025]">
          <Clock size={16} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            Time's up on <strong className="font-bold">your session</strong>
          </p>
          <p className="text-[11px] text-[#1a3025]/75 truncate">
            {item.submitted} of {item.expected} sent picks · see the results
            {whenSuffix}
          </p>
        </div>
        <span className="text-[#1a3025]/60 text-lg leading-none shrink-0">›</span>
      </button>
    );
  }

  if (item.kind === "session_decided") {
    return (
      <button
        type="button"
        // The board, not the business card (Aug 1, Mark) — tap lands on the
        // results list with the pick pinned + highlighted and the plan's
        // time/date banner above it. Where + when in one view.
        onClick={() => onOpenSession?.(item.sessionId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025]">
          <MapPin size={16} />
        </span>
        <div className="flex-1 min-w-0">
          {/* "[Host] has decided" (Mark, Aug 20) — the decision has an
              author; falls back cleanly when the profile can't resolve. */}
          <p className="text-sm text-[#1a3025]">
            {item.hostName ? (
              <>
                <strong className="font-bold">{item.hostName}</strong> has
                decided · you're going to{" "}
              </>
            ) : (
              <>You're going to </>
            )}
            <strong className="font-bold">{item.venueName}</strong>
          </p>
          {/* The plan's when leads the detail line (Aug 1 — a scheduled plan
              without its time told the recipient nothing actionable). Only
              shown when it's a real FUTURE slot; a right-now decide's
              timestamp adds nothing over the corner time. */}
          {/* No session name here either — generated, never typed. The
              plan's when shows whenever it's stored (Aug 20, Mark: the
              decide moment IS the when for a right-now plan). */}
          <p className="text-[11px] text-[#1a3025]/75 truncate">
            {item.decidedFor
              ? `${new Date(item.decidedFor).toLocaleDateString("en-AU", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })} · ${new Date(item.decidedFor).toLocaleTimeString("en-AU", {
                  hour: "numeric",
                  minute: "2-digit",
                })}`
              : "The plan is locked"}
            {whenSuffix}
          </p>
        </div>
        <span className="text-[#1a3025]/60 text-lg leading-none shrink-0">›</span>
      </button>
    );
  }

  if (item.kind === "plan_reminder") {
    // "You're going here tonight" (Aug 20, Mark) — the day-of reminder for
    // a locked plan. No whenSuffix: the slot IS the when, and a future
    // timestamp reads wrong through the ago-ladder.
    const t = new Date(item.decidedFor);
    const evening = t.getHours() >= 17;
    return (
      <button
        type="button"
        onClick={() => onOpenSession?.(item.sessionId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a3025] text-[#90f972]">
          <MapPin size={16} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            You're going to{" "}
            <strong className="font-bold">{item.venueName}</strong>{" "}
            {evening ? "tonight" : "today"}
          </p>
          <p className="text-[11px] text-[#1a3025]">
            {t.toLocaleTimeString("en-AU", {
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · tap to open
          </p>
        </div>
        <span className="text-[#1a3025]/60 text-lg leading-none shrink-0">›</span>
      </button>
    );
  }

  if (item.kind === "tag_nudge") {
    // Consent nudge, in the NIGHT'S TENSE (Oct 16, Mark: a decided plan's
    // tag "comes across like a tag and not something is decided"). A tag on
    // a FUTURE night is an invitation — "invited you", date and time, I'm
    // in / Can't make it. A past/now tag keeps the check-in wording.
    const tagWhen = new Date(item.checkinTimestamp || item.timestamp);
    const isPlan = tagWhen.getTime() > Date.now();
    const fresh = Date.now() - tagWhen.getTime() < 3 * 60 * 60 * 1000;
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        {/* A PLAN's invite opens the plan's card (Dec 22, Mark: "I can't
            click on the notification and look at the details"): the
            invite cover, who's going, and the same reply buttons. A
            past/now tag still opens the tagger's profile, as before. */}
        <button
          type="button"
          onClick={() =>
            isPlan
              ? onOpenThread?.({
                  activityId: item.activityId,
                  ownerId: item.otherId,
                  ownerName: name,
                  ownerProfile: item.profile || null,
                  venueName: item.venueName,
                  label: item.label || null,
                  venueObj: item.venueObj || null,
                  timestamp: item.checkinTimestamp,
                })
              : onOpenProfile?.(item.otherId)
          }
          className="w-full flex items-center gap-3 text-left mb-1.5"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong>{" "}
              {isPlan ? "invited you to" : "checked you in at"}{" "}
              <strong className="font-bold">{item.venueName}</strong>
              {item.label ? ` · ${item.label}` : ""}
            </p>
            {isPlan && (
              <p className="text-[11px] font-medium text-[#1a3025]">
                🗓{" "}
                {tagWhen.toLocaleDateString("en-AU", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}{" "}
                ·{" "}
                {tagWhen.toLocaleTimeString("en-AU", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
            )}
          </div>
          {isPlan && (
            <span className="shrink-0 text-lg leading-none text-[#1a3025]/60">›</span>
          )}
        </button>
        <p className="mb-2.5 px-0.5 text-[11px] text-[#1a3025]/75">
          {isPlan
            ? item.rsvp === "maybe"
              ? "You said maybe. It's in your Coming up as a maybe."
              : "Say you're in and the plan lands in your Coming up."
            : `Accept and it's on your Been list too. Add your photos and videos. Decline takes your name off ${name}'s check-in.`}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={acting}
            onClick={onAcceptTag}
            className="flex-1 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-11 disabled:opacity-50"
          >
            {isPlan ? "I'm in" : fresh ? "I'm here" : "Accept"}
          </button>
          {isPlan && item.askRsvps && item.rsvp !== "maybe" && onMaybeTag && (
            <button
              type="button"
              disabled={acting}
              onClick={onMaybeTag}
              className="fl-gothic lowercase flex-1 h-11 rounded-[13px] bg-white text-xl leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] disabled:opacity-50"
            >
              Maybe
            </button>
          )}
          <button
            type="button"
            disabled={acting}
            onClick={onRemoveTag}
            className="fl-gothic lowercase flex-1 h-11 rounded-[13px] bg-white text-xl leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] disabled:opacity-50"
          >
            {isPlan ? "Can't" : "Decline"}
          </button>
        </div>
      </div>
    );
  }

  if (item.kind === "meet_people") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <p className="mb-2 text-sm text-[#1a3025]">
          You were at{" "}
          <strong className="font-bold">{item.venueName}</strong> · add the
          people from it{whenSuffix}
        </p>
        <div className="space-y-2">
          {item.people.map((p) => (
            <div key={p.id} className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenProfile?.(p.id)}
                className="flex flex-1 min-w-0 items-center gap-2.5 text-left"
              >
                <FriendAvatar profile={p.profile} small />
                <span className="truncate text-sm text-[#1a3025]">
                  {p.profile?.display_name || "Someone"}
                </span>
              </button>
              {p.rel === "friend" ? (
                <span className="shrink-0 text-[11px] font-medium text-[#1a3025]/60">
                  Friends ✓
                </span>
              ) : (
                <button
                  type="button"
                  disabled={p.rel === "pending_out" || acting}
                  onClick={() =>
                    p.rel === "pending_in"
                      ? onAcceptAnyFriend?.(p.id)
                      : onAddAnyFriend?.(p.id)
                  }
                  className="shrink-0 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-9 px-3.5 disabled:opacity-50 active:scale-95 transition"
                >
                  {p.rel === "pending_in"
                    ? "Accept"
                    : p.rel === "pending_out"
                    ? "Requested"
                    : "Add"}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (item.kind === "guest_upload") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <button
          type="button"
          onClick={() =>
            onOpenThread?.({
              activityId: item.activityId,
              ownerId: item.ownerId,
              ownerName: "You",
              venueName: item.venueName,
              label: item.label || null,
              venueObj: item.venueObj || null,
              timestamp: item.timestamp,
              photoId: item.photoId, // lightbox deep-link
            })
          }
          className="flex w-full items-center gap-3 text-left"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong> added{" "}
              {item.count === 1 ? "a photo" : `${item.count} photos`} to your
              check-in at{" "}
              <strong className="font-bold">{item.venueName}</strong>
            </p>
            <p className="text-[11px] text-[#1a3025]">Tap to see{whenSuffix}</p>
          </div>
        </button>
      </div>
    );
  }

  if (item.kind === "venue_share") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <button
          type="button"
          onClick={() => item.venueObj && onOpenVenue?.(item.venueObj)}
          className="flex w-full items-center gap-3 text-left"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong> shared{" "}
              <strong className="font-bold">{item.venueName}</strong> with
              you
            </p>
            <p className="text-[11px] text-[#1a3025]">Tap to have a look{whenSuffix}</p>
          </div>
        </button>
      </div>
    );
  }

  if (item.kind === "friend_checkin") {
    // Present tense while plausibly still there (< 3h), past tense after.
    // Quiet check-ins (show_live off — Aug, Mark's toggle) are NEVER
    // present tense: presence is the toggle, not the timestamp.
    const fresh =
      item.showLive !== false &&
      Date.now() - new Date(item.timestamp).getTime() < 3 * 60 * 60 * 1000;
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3`}>
        <button
          type="button"
          onClick={() =>
            onOpenThread?.({
              activityId: item.activityId,
              ownerId: item.otherId,
              ownerName: name,
              ownerProfile: item.profile || null,
              venueName: item.venueName,
              label: item.label || null,
              venueObj: item.venueObj || null,
              timestamp: item.timestamp,
            })
          }
          className="flex items-center gap-3 flex-1 min-w-0 text-left"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong>{" "}
              {fresh ? "is at" : "checked in at"}{" "}
              <strong className="font-bold">{item.venueName}</strong>
              {item.label ? ` · ${item.label}` : ""}
              {item.withNames && item.withNames.length > 0
                ? ` · with ${item.withNames.join(", ")}`
                : ""}
            </p>
            {fresh ? (
              <p className="mt-1 inline-block rounded-full bg-[#90f972] px-2 py-[2px] text-[11px] font-bold text-[#1a3025]">Right now · tap to open</p>
            ) : (
              when && <p className="text-[11px] text-[#1a3025]/60">{when}</p>
            )}
          </div>
        </button>
        <button
          type="button"
          aria-label="Comments"
          onClick={() =>
            onOpenThread?.({
              activityId: item.activityId,
              ownerId: item.otherId,
              ownerName: name,
              ownerProfile: item.profile || null,
              venueName: item.venueName,
              label: item.label || null,
              venueObj: item.venueObj || null,
              timestamp: item.timestamp,
            })
          }
          className="shrink-0 flex items-center gap-1 rounded-full border border-[#1a3025]/20 px-2.5 py-1.5 text-xs font-medium text-[#1a3025]/75 hover:bg-[#fdfbf9] active:scale-95 transition"
        >
          <MessageCircle size={14} />
          {item.commentCount > 0 ? item.commentCount : ""}
        </button>
      </div>
    );
  }

  if (item.kind === "checkin_comment") {
    return (
      <button
        type="button"
        onClick={() =>
          onOpenThread?.({
            activityId: item.activityId,
            ownerId: item.ownerId,
            ownerName: "You",
            venueName: item.venueName,
            venueObj: item.venueObj || null,
            photoId: item.photoId || null, // photo comment → viewer opens
            openComments: !!item.photoId, // …with the comments sheet up
            label: item.label || null,
            timestamp: item.checkinTimestamp || item.timestamp,
          })
        }
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <FriendAvatar profile={item.profile} small />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{name}</strong> commented on your{" "}
            {item.photoId ? "photo" : "check-in"} at{" "}
            <strong className="font-bold">{item.venueName}</strong>
          </p>
          <p className="text-[11px] text-[#1a3025]/75 truncate">“{item.body}”{whenSuffix}</p>
        </div>
        <MessageCircle size={16} className="text-[#1a3025] shrink-0" />
      </button>
    );
  }

  if (item.kind === "inbox") {
    // A notification ROW — rendered from the table, tapped via the same
    // deep link the OS push would use (?night= / ?v= are handled at boot).
    const clickable = item.url && item.url !== "/";
    return (
      <button
        type="button"
        onClick={() => {
          if (clickable) window.location.href = item.url;
        }}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 ${
          clickable ? "hover:bg-[#fdfbf9] active:scale-[0.99]" : ""
        } transition`}
      >
        {item.profile ? (
          <FriendAvatar profile={item.profile} small />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
            <Bell size={15} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{item.title}</strong>
          </p>
          {item.body && (
            <p className="text-[12px] text-[#1a3025]/75 truncate">{item.body}</p>
          )}
          <p className="text-[11px] text-[#1a3025]/75">{whenSuffix ? whenSuffix.replace(/^ · /, "") : ""}</p>
        </div>
      </button>
    );
  }

  if (item.kind === "spot_added") {
    const cat = spotCategory(item.spot?.category);
    return (
      <button
        type="button"
        onClick={() => onOpenSpot?.(item.spot)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <FriendAvatar profile={item.profile} small />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{name}</strong> added a spot:{" "}
            <strong className="font-bold">
              {item.spot?.title || "a spot"}
            </strong>
          </p>
          <p className="text-[11px] text-[#1a3025]/75">
            {cat.emoji} Friends only · tap for directions{whenSuffix}
          </p>
        </div>
      </button>
    );
  }

  if (item.kind === "tag_accepted") {
    return (
      <button
        type="button"
        onClick={() =>
          onOpenThread?.({
            activityId: item.activityId,
            ownerId: item.ownerId,
            ownerName: "You",
            venueName: item.venueName,
            venueObj: item.venueObj || null,
            label: item.label || null,
            timestamp: item.checkinTimestamp || item.timestamp,
          })
        }
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <FriendAvatar profile={item.profile} small />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{name}</strong> is in. They
            accepted your check-in at{" "}
            <strong className="font-bold">{item.venueName}</strong>
          </p>
          <p className="text-[11px] text-[#1a3025]/75">
            They're on the night now.{whenSuffix}
          </p>
        </div>
      </button>
    );
  }

  if (item.kind === "event_reminder") {
    return (
      <button
        type="button"
        onClick={() =>
          onOpenThread?.({
            activityId: item.activityId,
            ownerId: item.ownerId,
            ownerName: item.ownerId ? "Host" : "You",
            venueName: item.venueName,
            venueObj: item.venueObj || null,
            label: item.label || null,
            timestamp: item.checkinTimestamp || item.timestamp,
          })
        }
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
          <CalendarDays size={16} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">
              {item.label || item.venueName}
            </strong>{" "}
            is today
          </p>
          <p className="text-[11px] text-[#1a3025]">
            {new Date(item.checkinTimestamp).toLocaleTimeString("en-AU", {
              hour: "numeric",
              minute: "2-digit",
            })}
            {item.label && item.venueName ? ` at ${item.venueName}` : ""} · tap
            to open
          </p>
        </div>
      </button>
    );
  }

  if (item.kind === "join_request") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <button
          type="button"
          onClick={() => onOpenProfile?.(item.otherId)}
          className="w-full flex items-center gap-3 text-left mb-2.5"
        >
          <FriendAvatar profile={item.profile} small />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{name}</strong> is here too at{" "}
              <strong className="font-bold">{item.venueName}</strong>
            </p>
            <p className="text-[11px] text-[#1a3025]/75">
              Add them to your check-in? Your friends will see you're together.{whenSuffix}
            </p>
          </div>
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={acting}
            onClick={onAcceptJoinReq}
            className="flex-1 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-11 disabled:opacity-50"
          >
            Add them
          </button>
          <button
            type="button"
            disabled={acting}
            onClick={onDeclineJoinReq}
            className="fl-gothic lowercase flex-1 h-11 rounded-[13px] bg-white text-xl leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] disabled:opacity-50"
          >
            Not this time
          </button>
        </div>
      </div>
    );
  }

  if (item.kind === "friend_new_friend") {
    const friendName =
      (item.friendProfile?.display_name || "A friend").split(" ")[0];
    const otherName =
      (item.otherProfile?.display_name || "someone").split(" ")[0];
    return (
      <button
        type="button"
        onClick={() => onOpenProfile?.(item.otherId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="flex shrink-0 -space-x-2">
          <FriendAvatar profile={item.friendProfile} small />
          <FriendAvatar profile={item.otherProfile} small />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{friendName}</strong> added{" "}
            <strong className="font-bold">{otherName}</strong> as a friend
          </p>
          <p className="text-[11px] text-[#1a3025]/75">
            Tap to see {otherName}'s profile
          </p>
        </div>
      </button>
    );
  }

  if (item.kind === "session_nudge") {
    // Monday-after ask for a decided session. Yes → backdated check-in +
    // photos; Not yet → dismissed for good on this session.
    const when = new Date(item.refTimestamp).toLocaleDateString(undefined, {
      weekday: "long",
    });
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3`}>
        <div className="flex items-center gap-3 mb-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
            <MapPin size={17} className="text-[#1a3025]" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              Did you go to{" "}
              <strong className="font-bold">{item.venueName}</strong>?
            </p>
            {/* No generated session name (July 31 rule) — when says enough. */}
            <p className="text-[11px] text-[#1a3025]/75">
              {`Your session pick from ${when}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={acting}
            onClick={onSessionNudgeYes}
            className="flex-1 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-11 disabled:opacity-50"
          >
            Yes
          </button>
          <button
            type="button"
            disabled={acting}
            onClick={onSessionNudgeNo}
            className="fl-gothic lowercase flex-1 h-11 rounded-[13px] bg-white text-xl leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] disabled:opacity-50"
          >
            {/* "Didn't go" (Aug 21, Mark) — the button dismisses for good,
                so the word matches the behaviour. Anyone going LATER gets
                caught by their own check-in suppressing the nudge. */}
            Didn't go
          </button>
        </div>
      </div>
    );
  }

  if (item.kind === "checkin_reaction") {
    return (
      <button
        type="button"
        onClick={() =>
          onOpenThread?.({
            activityId: item.activityId,
            ownerId: item.ownerId,
            ownerName: "You",
            venueName: item.venueName,
            venueObj: item.venueObj || null,
            photoId: item.photoId || null, // photo reaction → lightbox opens
            label: item.label || null,
            timestamp: item.checkinTimestamp || item.timestamp,
          })
        }
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <FriendAvatar profile={item.profile} small />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{name}</strong> reacted {item.emoji}{" "}
            to your {item.onPhoto ? "photo" : "check-in"} at{" "}
            <strong className="font-bold">{item.venueName}</strong>
            {whenSuffix}
          </p>
        </div>
        <span className="text-lg shrink-0">{item.emoji}</span>
      </button>
    );
  }

  if (item.kind === "photo_nudge") {
    // Morning-after collection prompt: your own photoless check-in from last
    // night. Opens your check-in card, where the camera tile is waiting.
    return (
      <button
        type="button"
        onClick={() =>
          onOpenThread?.({
            activityId: item.activityId,
            ownerId: item.ownerId,
            ownerName: "You",
            venueName: item.venueName,
            venueObj: item.venueObj,
            label: item.label,
            timestamp: item.checkinTimestamp,
          })
        }
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
          <Camera size={17} className="text-[#1a3025]" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            {item.isAlbum ? (
              <>
                Add photos from{" "}
                <strong className="font-bold">{item.venueName}</strong>?
              </>
            ) : (
              <>
                Collect photos from last night at{" "}
                <strong className="font-bold">{item.venueName}</strong>?
              </>
            )}
          </p>
          <p className="text-[11px] text-[#1a3025]/75">
            {item.isAlbum
              ? "Last night's album · while it's still fresh"
              : "Create the album while it's still fresh"}
            {whenSuffix}
          </p>
        </div>
      </button>
    );
  }

  if (item.kind === "connect_add") {
    return (
      <div className={`rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3`}>
        <button
          type="button"
          onClick={() => onOpenProfile?.(item.otherId)}
          className="flex items-center gap-3 flex-1 min-w-0 text-left"
        >
          {item.avatar ? (
            <img
              src={item.avatar}
              alt={item.name}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#1a3025] text-sm font-medium">
              {(item.name || "?").charAt(0).toUpperCase()}
            </span>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm text-[#1a3025]">
              <strong className="font-bold">{item.name}</strong> was in your session{whenSuffix}
            </p>
            <p className="text-[11px] text-[#1a3025]/75">Add them as a friend</p>
          </div>
        </button>
        <button
          type="button"
          onClick={onAddFriend}
          disabled={acting}
          className="shrink-0 fl-gothic lowercase rounded-[13px] bg-[#90f972] text-[#1a3025] text-xl leading-none h-9 px-3.5 disabled:opacity-50 active:scale-95 transition"
        >
          {acting ? "…" : "Add"}
        </button>
      </div>
    );
  }

  if (item.kind === "connect_invite") {
    return (
      <button
        type="button"
        onClick={() => onOpenProfile?.(item.otherId)}
        className={`w-full text-left rounded-[18px] ${bg} border-[1.5px] border-[#1a3025]/20 p-3 flex items-center gap-3 active:scale-[0.99] transition`}
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a3025]/[0.06] text-[#1a3025]/60 text-sm font-medium">
          {(item.name || "?").charAt(0).toUpperCase()}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-[#1a3025]">
            <strong className="font-bold">{item.name}</strong> joined as a guest
          </p>
          <p className="text-[11px] text-[#1a3025]/75">Invite them to join Flanit</p>
        </div>
        <span className="shrink-0 rounded-full bg-white border border-[#1a3025]/20 text-[#1a3025] text-xs font-medium px-3 py-1.5">
          Invite
        </span>
      </button>
    );
  }

  return null;
}