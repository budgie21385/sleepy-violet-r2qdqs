// PROFILE NIGHTS (Dec 17, 2026, Mark's design-canvas "Profile" row). Replaces
// the Now / Next / Been toggle (NightsTimeline) with ONE scrolling list:
//   Coming up  - on top (own: your plans + still-deciding sessions;
//                a friend's: only nights you're invited to or that they've
//                put on the map for friends)
//   then everything they've done, newest first, loading more as you scroll,
//   month names as the only markers. A night that's on right now is simply
//   first. No "Been" label, no "See all".
// Each night shows in its own look: Darkroom, Magazine (see
// components/nightLooks.js) or Plain (photos / title) or a quiet row. Tapping opens the same check-in
// card as everywhere else.
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../supabaseClient";
import { nightTense } from "../lib/checkins";
import { normalizeLook } from "../lib/looks";
import { lookParts } from "./nightLooks";
import {
  withMonthBreaks,
  collapseNights,
  nightOfMap,
  nightCardKind,
  visibleComingUp,
} from "../lib/profileNights";

const PAGE = 20;
const BUCKET = "checkin-photos";
const PREVIEW = 4; // photos signed per night for the card

function dayLabel(ts, withTime) {
  const d = new Date(ts);
  const day = d.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  if (!withTime) return day;
  const t = d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
  return `${day} · ${t}`;
}

// Venue, owner name, look and preview photos for a batch of night rows.
async function decorate(rows, subjectId, subjectName) {
  if (rows.length === 0) return [];
  const vids = Array.from(new Set(rows.map((r) => r.venue_id).filter(Boolean)));
  const ownerIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter((id) => id && id !== subjectId))
  );
  const rootIds = Array.from(new Set(rows.map((r) => r.rootId || r.id)));
  // EVERYONE'S PHOTOS (Dec 17, Mark: a Magazine night showed no photo on
  // his profile because the photos were a friend's). A night's photos sit
  // on whoever added them: the friends who joined have their own rows
  // under the root. Collect the same two levels below the root that the
  // check-in card does, so the tile and the card agree.
  const { data: l1 } = await supabase
    .from("activities")
    .select("id, joined_from")
    .in("joined_from", rootIds);
  const { data: l2 } =
    l1 && l1.length > 0
      ? await supabase
          .from("activities")
          .select("id, joined_from")
          .in("joined_from", l1.map((r) => r.id))
      : { data: [] };
  const nightOf = nightOfMap(rows, [...(l1 || []), ...(l2 || [])]);
  const actIds = Object.keys(nightOf);
  const [vRes, pRes, lookRes, phRes] = await Promise.all([
    vids.length
      ? supabase.from("venues").select("*").in("id", vids)
      : Promise.resolve({ data: [] }),
    ownerIds.length
      ? supabase.from("profiles").select("id, display_name").in("id", ownerIds)
      : Promise.resolve({ data: [] }),
    // Separate + error-tolerant (the look columns may not exist yet).
    supabase.from("activities").select("id, look, tagline").in("id", rootIds),
    supabase
      .from("activity_photos")
      .select("id, activity_id, web_path, kind, caption, created_at")
      .in("activity_id", actIds)
      .order("created_at", { ascending: true }),
  ]);
  const vById = Object.fromEntries((vRes.data || []).map((v) => [v.id, v]));
  const pById = Object.fromEntries((pRes.data || []).map((p) => [p.id, p]));
  const lookById = lookRes.error
    ? {}
    : Object.fromEntries((lookRes.data || []).map((a) => [a.id, a]));
  // Group photos by night (nightOf: any row of the night → its root).
  const photosByNight = {};
  (phRes.data || []).forEach((p) => {
    const k = nightOf[p.activity_id];
    if (k == null) return;
    (photosByNight[k] = photosByNight[k] || []).push(p);
  });
  // Sign only the preview photos.
  const toSign = [];
  Object.values(photosByNight).forEach((list) =>
    list.slice(0, PREVIEW).forEach((p) => toSign.push(p.web_path))
  );
  let urlByPath = new Map();
  if (toSign.length) {
    const { data: signed } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(toSign, 60 * 60);
    urlByPath = new Map(
      (signed || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])
    );
  }
  return rows.map((r) => {
    const k = r.rootId || r.id;
    const all = photosByNight[k] || [];
    const lk = lookById[k] || {};
    return {
      ...r,
      venue: r.venue_id ? vById[r.venue_id] || null : null,
      ownerName:
        r.user_id === subjectId
          ? subjectName
          : pById[r.user_id]?.display_name || "A friend",
      look: normalizeLook(lk.look),
      tagline: lk.tagline || null,
      photoCount: all.length,
      previews: all
        .slice(0, PREVIEW)
        .map((p) => ({ ...p, url: urlByPath.get(p.web_path) || null }))
        .filter((p) => p.url),
    };
  });
}

// ── cards ───────────────────────────────────────────────────────────────

// Looks (Darkroom, Magazine, ...) bring their own tiles: components/nightLooks.js.

// RESTYLE (Dec 17): Plain cards wear the homepage look (kit: styles.css
// "FLANIT BRAND"). Darkroom tiles above are a per-night skin: untouched.
const FL_PANEL = "rounded-[18px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]";
const FL_LABEL =
  "fl-display text-xs font-bold uppercase leading-none tracking-[0.1em] text-[#1a3025]";

function Chevron() {
  return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-[#1a3025]/60">
        <path d="m9 18 6-6-6-6" />
      </svg>
  );
}

function AlbumTile({ n, onOpen, live }) {
  const thumbs = n.previews.slice(0, 3);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`block w-full p-3.5 text-left active:scale-[0.99] transition ${FL_PANEL}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="fl-gothic min-w-0 break-words text-[30px] leading-none text-[#1a3025]">
          {n.label || n.venue?.name || "Somewhere"}
          {n.isOthers && (
            <span className="text-[#1a3025]/60"> · {n.ownerName}'s</span>
          )}
        </p>
        {live && (
          <span className="shrink-0">
            <span className="fl-display mt-1 inline-flex h-6 items-center gap-1.5 rounded-full bg-[#90f972] px-2.5 pt-[2px] text-xs font-bold leading-none text-[#1a3025]">
              <span className="-mt-[2px] h-[7px] w-[7px] rounded-full bg-[#1a3025]" />
              on now
            </span>
          </span>
        )}
      </div>
      <p className="mt-1 truncate text-[13px] leading-snug text-[#1a3025]/75">
        {dayLabel(n.created_at)}
        {n.label && n.venue?.name ? ` · ${n.venue.name}` : ""}
      </p>
      {thumbs.length > 0 && (
        <span className="mt-3 grid grid-cols-3 gap-1">
          {thumbs.map((p) => (
            <img
              key={p.id}
              src={p.url}
              alt=""
              className="h-[100px] w-full object-cover"
            />
          ))}
        </span>
      )}
      {n.photoCount > 0 && (
        <p className="mt-2.5 text-[13px] text-[#1a3025]/75">
          {n.photoCount} photo{n.photoCount === 1 ? "" : "s"}
        </p>
      )}
    </button>
  );
}

function QuietRow({ n, onOpen, live }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-center gap-3 px-3.5 py-3 text-left active:scale-[0.99] transition ${FL_PANEL}`}
    >
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#fdfbf9] text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="fl-display block truncate text-base font-bold leading-tight text-[#1a3025]">
          {n.venue?.name || n.label || "Somewhere"}
          {n.isOthers && (
            <span className="font-normal text-[#1a3025]/60"> · {n.ownerName}'s</span>
          )}
        </span>
        <span className="block truncate text-[13px] leading-snug text-[#1a3025]/75">
          {live ? (
            <span className="fl-display mt-1 inline-flex h-6 items-center gap-1.5 rounded-full bg-[#90f972] px-2.5 pt-[2px] text-xs font-bold leading-none text-[#1a3025]">
              <span className="-mt-[2px] h-[7px] w-[7px] rounded-full bg-[#1a3025]" />
              on now
            </span>
          ) : (
            dayLabel(n.created_at)
          )}
        </span>
      </span>
      <Chevron />
    </button>
  );
}

function NightCard({ n, onOpen }) {
  const live = nightTense(n.created_at) === "now";
  const kind = nightCardKind(n);
  const parts = lookParts(kind);
  if (parts?.Tile) {
    const LookTile = parts.Tile;
    return <LookTile n={n} onOpen={onOpen} />;
  }
  if (kind === "album") return <AlbumTile n={n} onOpen={onOpen} live={live} />;
  return <QuietRow n={n} onOpen={onOpen} live={live} />;
}

function ComingCard({ n, onOpen }) {
  const d = new Date(n.created_at);
  const parts = lookParts(n.look);
  if (parts?.ComingTile) {
    const LookComing = parts.ComingTile;
    return <LookComing n={n} onOpen={onOpen} />;
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-center gap-3 p-3 text-left active:scale-[0.99] transition ${FL_PANEL}`}
    >
      <span className="flex h-[52px] w-[46px] shrink-0 flex-col items-center justify-center gap-px rounded-[13px] bg-[#1a3025] text-[#fdfbf9]">
        <span className="fl-display text-[10px] font-bold uppercase leading-none tracking-[0.1em]">
          {d.toLocaleDateString("en-AU", { weekday: "short" })}
        </span>
        <span className="fl-gothic text-[26px] leading-none">{d.getDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="fl-gothic block break-words text-[26px] leading-none text-[#1a3025]">
          {n.label || n.venue?.name || "Somewhere"}
          {n.isOthers && (
            <span className="text-[#1a3025]/60"> · {n.ownerName}'s</span>
          )}
        </span>
        <span className="mt-1 block truncate text-[13px] leading-snug text-[#1a3025]/75">
          {dayLabel(n.created_at, true)}
          {n.label && n.venue?.name ? ` · ${n.venue.name}` : ""}
        </span>
        {n.invited && (
          <span className="fl-display mt-1.5 inline-flex h-6 items-center rounded-full bg-[#90f972] px-2.5 pt-[2px] text-xs font-bold leading-none text-[#1a3025]">
            You're invited
          </span>
        )}
        {n.maybe && (
          <span className="fl-display mt-1.5 inline-flex h-6 items-center rounded-full px-2.5 pt-[2px] text-xs font-bold leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025]">
            Maybe
          </span>
        )}
      </span>
      <Chevron />
    </button>
  );
}

// ── the list ────────────────────────────────────────────────────────────

export function ProfileNights({
  subjectId, // whose profile
  viewerId, // who's looking
  subjectName = "A friend",
  onOpenThread,
  onOpenSession, // own profile only: still-deciding / decided sessions
  refreshSignal = 0,
  showToast,
}) {
  const isMe = !!subjectId && subjectId === viewerId;
  const meName = isMe ? "You" : subjectName;
  const [coming, setComing] = useState(null);
  const [sessions, setSessions] = useState([]);
  // END ALL (Dec 17, Mark: "we need a way that we can end all sessions that
  // are still deciding"): idle | confirm | busy.
  const [endAll, setEndAll] = useState("idle");
  const [decidedPlans, setDecidedPlans] = useState([]);
  const [past, setPast] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [firstLoad, setFirstLoad] = useState(true);
  const cursorRef = useRef(null); // created_at of the oldest own row loaded
  const seenRef = useRef(new Set());
  const taggedRef = useRef(null); // ids of nights they were tagged onto
  const genRef = useRef(0); // bumps on refresh so stale pages are dropped
  const sentinelRef = useRef(null);

  const open = useCallback(
    (n) =>
      onOpenThread?.({
        activityId: n.id,
        ownerId: n.user_id,
        ownerName: n.user_id === viewerId ? "You" : n.ownerName,
        venueName: n.venue?.name || n.label || "Somewhere",
        label: n.label || null,
        venueObj: n.venue,
        timestamp: n.created_at,
      }),
    [onOpenThread, viewerId]
  );

  // COMING UP (+ own sessions) ------------------------------------------
  useEffect(() => {
    if (!subjectId || !viewerId) return undefined;
    let cancelled = false;
    (async () => {
      const nowIso = new Date().toISOString();
      const { data: mine } = await supabase
        .from("activities")
        .select("id, user_id, venue_id, label, created_at, joined_from, show_map")
        .eq("user_id", subjectId)
        .eq("kind", "checkin")
        .gt("created_at", nowIso)
        .order("created_at", { ascending: true })
        .limit(30);
      let rows = (mine || []).filter((a) => !a.joined_from);
      let invitedIds = [];
      let maybeIds = [];
      if (isMe) {
        // Nights I've accepted a tag onto that haven't happened yet.
        const { data: tags } = await supabase
          .from("activity_tags")
          .select("activity_id")
          .eq("tagged_user_id", subjectId)
          .eq("status", "accepted")
          .limit(200);
        const tagIds = (tags || []).map((t) => t.activity_id);
        if (tagIds.length) {
          const { data: acts } = await supabase
            .from("activities")
            .select("id, user_id, venue_id, label, created_at, joined_from, show_map")
            .in("id", tagIds)
            .gt("created_at", nowIso);
          const have = new Set(rows.map((r) => r.id));
          rows = [...rows, ...(acts || []).filter((a) => !have.has(a.id))];
        }
        // MAYBES (Dec 22, RSVPs): a plan I answered "maybe" to sits in my
        // Coming up too, marked as a maybe. Forgiving: before
        // sql/2026-12-22_rsvps.sql runs this read errors and adds nothing.
        const { data: maybes, error: maybeErr } = await supabase
          .from("activity_tags")
          .select("activity_id")
          .eq("tagged_user_id", subjectId)
          .eq("status", "pending")
          .eq("rsvp", "maybe")
          .limit(100);
        const maybeActIds = maybeErr ? [] : (maybes || []).map((t) => t.activity_id);
        if (maybeActIds.length) {
          const { data: acts } = await supabase
            .from("activities")
            .select("id, user_id, venue_id, label, created_at, joined_from, show_map")
            .in("id", maybeActIds)
            .gt("created_at", nowIso);
          const have = new Set(rows.map((r) => r.id));
          const add = (acts || []).filter((a) => !have.has(a.id));
          maybeIds = add.map((a) => a.id);
          rows = [...rows, ...add];
        }
      } else if (rows.length) {
        // A friend's plans: only ones I'm invited to, or on the map for friends.
        const { data: myTags } = await supabase
          .from("activity_tags")
          .select("activity_id, status")
          .in("activity_id", rows.map((r) => r.id))
          .eq("tagged_user_id", viewerId);
        invitedIds = (myTags || [])
          .filter((t) => t.status !== "declined")
          .map((t) => t.activity_id);
        rows = visibleComingUp(rows, invitedIds);
      }
      rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const decorated = await decorate(rows, subjectId, meName);
      const inv = new Set(invitedIds);
      const withFlags = decorated.map((n) => ({
        ...n,
        invited: inv.has(n.id),
        maybe: maybeIds.includes(n.id),
        isOthers: n.user_id !== subjectId,
      }));

      let live = [];
      let decided = [];
      if (isMe) {
        const sinceIso = new Date(Date.now() - 14 * 864e5).toISOString();
        const [{ data: hosted }, { data: partRows }, { data: hostedDecided }] =
          await Promise.all([
            supabase
              .from("match_sessions")
              .select("id, mode, created_at, decided_venue_id, expires_at, host_user_id")
              .eq("host_user_id", subjectId)
              .is("decided_venue_id", null)
              .neq("status", "closed")
              .gte("created_at", sinceIso)
              .order("created_at", { ascending: false })
              .limit(10),
            supabase
              .from("session_participants")
              .select("session_id")
              .eq("user_id", subjectId)
              .limit(50),
            supabase
              .from("match_sessions")
              .select("id, decided_venue_id, decided_for")
              .eq("host_user_id", subjectId)
              .not("decided_venue_id", "is", null)
              .gte("decided_for", nowIso)
              .order("decided_for", { ascending: true })
              .limit(10),
          ]);
        let joined = [];
        let joinedDecided = [];
        const joinIds = (partRows || []).map((r) => r.session_id);
        if (joinIds.length) {
          const [{ data: js }, { data: jd }] = await Promise.all([
            supabase
              .from("match_sessions")
              .select("id, mode, created_at, decided_venue_id, expires_at, host_user_id")
              .in("id", joinIds)
              .is("decided_venue_id", null)
              .neq("status", "closed")
              .gte("created_at", sinceIso)
              .limit(10),
            supabase
              .from("match_sessions")
              .select("id, decided_venue_id, decided_for")
              .in("id", joinIds)
              .not("decided_venue_id", "is", null)
              .gte("decided_for", nowIso)
              .limit(10),
          ]);
          // A guest's part ends when the clock does: only the HOST still has
          // something to decide after time's up (Dec 17).
          joined = (js || []).filter(
            (s) =>
              s.host_user_id === subjectId ||
              !s.expires_at ||
              new Date(s.expires_at).getTime() > Date.now()
          );
          joinedDecided = jd || [];
        }
        const sS = new Set();
        live = [...(hosted || []), ...joined].filter((s) =>
          sS.has(s.id) ? false : sS.add(s.id)
        );
        const sD = new Set();
        decided = [...(hostedDecided || []), ...joinedDecided]
          .filter((s) => (sD.has(s.id) ? false : sD.add(s.id)))
          .sort((a, b) => new Date(a.decided_for) - new Date(b.decided_for));
        const dv = Array.from(new Set(decided.map((s) => s.decided_venue_id).filter(Boolean)));
        if (dv.length) {
          const { data: vens } = await supabase.from("venues").select("id, name").in("id", dv);
          const byId = Object.fromEntries((vens || []).map((v) => [v.id, v]));
          decided = decided.map((s) => ({
            ...s,
            venueName: byId[s.decided_venue_id]?.name || "Somewhere",
          }));
        }
      }
      if (cancelled) return;
      setComing(withFlags);
      setSessions(live);
      setDecidedPlans(decided);
    })();
    return () => {
      cancelled = true;
    };
  }, [subjectId, viewerId, isMe, meName, refreshSignal]);

  // EVERYTHING THEY'VE DONE (paged) -------------------------------------
  const loadPage = useCallback(async () => {
    if (!subjectId || !viewerId) return;
    const gen = genRef.current;
    setLoadingMore(true);
    const nowIso = new Date().toISOString();
    const cursor = cursorRef.current;
    let q = supabase
      .from("activities")
      .select("id, user_id, venue_id, label, created_at, joined_from")
      .eq("user_id", subjectId)
      .eq("kind", "checkin")
      .order("created_at", { ascending: false })
      .limit(PAGE);
    q = cursor ? q.lt("created_at", cursor) : q.lte("created_at", nowIso);
    const { data: own } = await q;
    const ownRows = own || [];
    const full = ownRows.length === PAGE;
    const windowStart = full ? ownRows[ownRows.length - 1].created_at : null;

    // Nights they were tagged onto (someone else's), in the same time window.
    if (taggedRef.current === null) {
      const { data: tags } = await supabase
        .from("activity_tags")
        .select("activity_id")
        .eq("tagged_user_id", subjectId)
        .eq("status", "accepted")
        .limit(300);
      taggedRef.current = (tags || []).map((t) => t.activity_id);
    }
    let tagged = [];
    if (taggedRef.current.length) {
      let tq = supabase
        .from("activities")
        .select("id, user_id, venue_id, label, created_at, joined_from")
        .in("id", taggedRef.current)
        .neq("user_id", subjectId);
      tq = cursor ? tq.lt("created_at", cursor) : tq.lte("created_at", nowIso);
      if (windowStart) tq = tq.gte("created_at", windowStart);
      const { data: t } = await tq;
      tagged = t || [];
    }
    const merged = [...ownRows, ...tagged].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
    const parents = Array.from(
      new Set(merged.map((r) => r.joined_from).filter(Boolean))
    );
    let parentOwner = {};
    if (parents.length) {
      const { data: ps } = await supabase
        .from("activities")
        .select("id, user_id")
        .in("id", parents);
      parentOwner = Object.fromEntries((ps || []).map((p) => [p.id, p.user_id]));
    }
    const nights = collapseNights(merged, subjectId, parentOwner, seenRef.current);
    const decorated = await decorate(nights, subjectId, meName);
    if (gen !== genRef.current) return; // a refresh started meanwhile
    setPast((prev) => [
      ...prev,
      ...decorated.map((n) => ({ ...n, isOthers: n.user_id !== subjectId })),
    ]);
    cursorRef.current = full ? windowStart : cursor;
    setHasMore(full);
    setLoadingMore(false);
    setFirstLoad(false);
  }, [subjectId, viewerId, meName]);

  // (Re)start from the top when the person or the refresh signal changes.
  useEffect(() => {
    genRef.current += 1;
    cursorRef.current = null;
    seenRef.current = new Set();
    taggedRef.current = null;
    setPast([]);
    setHasMore(true);
    setFirstLoad(true);
    loadPage();
  }, [loadPage, refreshSignal]);

  // Endless scroll: load the next page as the bottom comes into view.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !loadingMore) loadPage();
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadingMore, loadPage, past.length]);

  const items = withMonthBreaks(past, new Date(), (n) => nightTense(n.created_at) === "now");
  // Sessions YOU host can be ended; ones you only joined end with their host.
  const hostedDeciding = isMe ? sessions.filter((s) => s.host_user_id === subjectId) : [];

  // status 'closed' = over without a pick (allowed by the table's check;
  // the dead-link guard already treats it as over, so nobody can join or
  // swipe). Running clocks also stop now, so every device shows it ended.
  async function endAllDeciding() {
    const ids = hostedDeciding.map((s) => s.id);
    if (!ids.length) return;
    setEndAll("busy");
    const nowIso = new Date().toISOString();
    const running = hostedDeciding
      .filter((s) => s.expires_at && new Date(s.expires_at).getTime() > Date.now())
      .map((s) => s.id);
    const { error } = await supabase
      .from("match_sessions")
      .update({ status: "closed" })
      .in("id", ids)
      .eq("host_user_id", subjectId)
      .is("decided_venue_id", null);
    if (!error && running.length) {
      await supabase
        .from("match_sessions")
        .update({ expires_at: nowIso })
        .in("id", running)
        .eq("host_user_id", subjectId);
    }
    setEndAll("idle");
    if (error) {
      console.error("End all sessions failed:", error);
      showToast?.("Couldn't end them. Try again.");
      return;
    }
    const gone = new Set(ids);
    setSessions((prev) => prev.filter((s) => !gone.has(s.id)));
    showToast?.(ids.length === 1 ? "Ended" : `Ended ${ids.length}`);
  }
  const hasComing =
    (coming && coming.length > 0) || sessions.length > 0 || decidedPlans.length > 0;

  return (
    <div className="fl-body mb-3 text-[#1a3025]">
      {hasComing && (
        <section className="mb-5">
          <p className={`mb-2.5 ${FL_LABEL}`}>Coming up</p>
          <div className="flex flex-col gap-2.5">
            {(coming || []).map((n) => (
              <ComingCard key={n.id} n={n} onOpen={() => open(n)} />
            ))}
            {decidedPlans.map((s) => (
              <button
                key={`d_${s.id}`}
                type="button"
                onClick={() => onOpenSession?.(s.id)}
                className={`flex w-full items-center gap-3 px-3.5 py-3 text-left active:scale-[0.99] transition ${FL_PANEL}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="fl-display block truncate text-base font-bold leading-tight text-[#1a3025]">
                    {s.venueName}
                  </span>
                  <span className="block truncate text-[13px] leading-snug text-[#1a3025]/75">
                    {dayLabel(s.decided_for, true)} · decided together
                  </span>
                </span>
                <Chevron />
              </button>
            ))}
            {hostedDeciding.length > 0 &&
              (endAll === "idle" ? (
                <div className="-mb-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEndAll("confirm")}
                    className="fl-display px-1 py-1 text-[13px] font-bold text-[#1a3025]/70 underline underline-offset-2"
                  >
                    {hostedDeciding.length === 1
                      ? sessions.length > 1 ? "End yours" : "End it"
                      : `End all ${hostedDeciding.length}${sessions.length > hostedDeciding.length ? " of yours" : ""}`}
                  </button>
                </div>
              ) : (
                <div className={`px-3.5 py-3 ${FL_PANEL}`}>
                  <p className="text-[13px] leading-snug text-[#1a3025]">
                    {hostedDeciding.length === 1
                      ? "End the one you started?"
                      : `End the ${hostedDeciding.length} you started?`}{" "}
                    Nobody can add picks, and {hostedDeciding.length === 1 ? "it comes" : "they come"} off here.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      disabled={endAll === "busy"}
                      onClick={endAllDeciding}
                      className="fl-display flex-1 rounded-full bg-[#1a3025] py-2 text-[13px] font-bold text-white active:scale-95 transition disabled:opacity-60"
                    >
                      {endAll === "busy" ? "Ending…" : hostedDeciding.length === 1 ? "End it" : "End them"}
                    </button>
                    <button
                      type="button"
                      disabled={endAll === "busy"}
                      onClick={() => setEndAll("idle")}
                      className="fl-display flex-1 rounded-full py-2 text-[13px] font-bold text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.3)] active:scale-95 transition"
                    >
                      Keep them
                    </button>
                  </div>
                </div>
              ))}
            {sessions.map((s) => (
              <button
                key={`s_${s.id}`}
                type="button"
                onClick={() => onOpenSession?.(s.id)}
                className="flex w-full items-center gap-3 rounded-[18px] border-[1.5px] border-dashed border-[#1a3025]/60 px-3.5 py-3 text-left active:scale-[0.99] transition"
              >
                <span className="min-w-0 flex-1">
                  <span className="fl-display block truncate text-base font-bold leading-tight text-[#1a3025]">
                    Still deciding
                  </span>
                  <span className="block truncate text-[13px] leading-snug text-[#1a3025]/75">
                    {s.mode === "curated" ? "Shortlist" : "Pick together"} · opens the board
                  </span>
                </span>
                <Chevron />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-2.5">
        {items.map((it) =>
          it.type === "month" ? (
            <p
              key={it.key}
              className="fl-display mt-2.5 text-base font-bold uppercase leading-tight tracking-[0.1em] text-[#d64fd1]"
            >
              {it.label}
            </p>
          ) : (
            <NightCard key={it.key} n={it.night} onOpen={() => open(it.night)} />
          )
        )}
      </div>

      {!firstLoad && past.length === 0 && !hasComing && (
        <p className="py-6 text-center text-sm text-[#1a3025]/75">
          {isMe
            ? "Your nights land here. The + knows what to do."
            : `Nothing from ${subjectName} yet.`}
        </p>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="py-4 text-center">
          {loadingMore || firstLoad ? (
            <p className="text-xs text-[#1a3025]/60">Loading…</p>
          ) : (
            <button
              type="button"
              onClick={() => loadPage()}
              className="fl-display text-[13px] font-bold text-[#1a3025]"
            >
              Load more
            </button>
          )}
        </div>
      )}
    </div>
  );
}
