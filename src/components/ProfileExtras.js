// A FRIEND'S PROFILE extras (Dec 17, Mark's design-canvas "Profile" row):
//  - their FRIENDS: Top friends shelf when set (public by ruling, Oct 11:
//    "friendly joking competition", "you're #N"), and always their friends
//    row with See all;
//  - their LISTS: Spots, Saved and every list they let friends see (on by
//    default, Mark Dec 17). Tap a list → it opens on your map as a lens with
//    Save; tap Spots → their spots on your map.
// Lists come through get_profile_lists / get_profile_list_venues
// (sql/2026-12-17_profile-lists-and-spots.sql), which check you're friends.
// Before that SQL runs the RPCs don't exist and the row simply stays hidden.
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { FriendAvatar } from "./FriendAvatar";

// RESTYLE (Dec 17): homepage look (kit: styles.css "FLANIT BRAND").
const lbl =
  "fl-display text-xs font-bold uppercase leading-none tracking-[0.1em] text-[#1a3025]";

// FRIENDS card (Mark, Dec 17: "regardless of whether someone has added top
// friends, their friend list should show", then "should be combined"): ONE
// header ("Resha's top friends · See all 15 friends ›", like your own
// profile's shelf) and ONE sideways row: top friends first (#1 gold ring,
// "you're #N"), then the rest of their friends (you first, then mutuals, as
// the See all list sorts them). `friends` is the friends_of() list ProfileLookupScreen already
// loads (null while loading).
const ROW_MAX = 10;
export function TheirFriends({ topIds, friends, viewerId, ownerFirst, onOpenProfile, onSeeAll }) {
  const [top, setTop] = useState(null);
  const key = (topIds || []).join(",");
  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setTop([]);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids);
      if (cancelled) return;
      const byId = Object.fromEntries((data || []).map((p) => [p.id, p]));
      setTop(ids.map((id) => byId[id]).filter(Boolean).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  const topList = top || [];
  const topSet = new Set(topList.map((p) => p.id));
  const rest = (friends || []).filter((f) => !topSet.has(f.id));
  const shown = rest.slice(0, ROW_MAX);
  const more = rest.length - shown.length;
  const total = friends ? friends.length : null;
  if (topList.length === 0 && (!friends || friends.length === 0)) return null;
  const first = (p) =>
    p.id === viewerId ? "You" : (p.display_name || p.username || "Someone").split(" ")[0];

  const person = (p, rank) => {
    const me = p.id === viewerId;
    return (
      <button
        key={p.id}
        type="button"
        onClick={() => !me && onOpenProfile?.(p.id)}
        className="relative flex w-14 shrink-0 flex-col items-center gap-1.5 active:scale-95 transition"
      >
        {me && rank != null && (
          <span className="fl-hand absolute -top-5 left-1/2 -translate-x-1/2 -rotate-6 whitespace-nowrap text-[13px] leading-none text-[#1a3025]">
            you're #{rank + 1}
          </span>
        )}
        <span
          className="relative rounded-full"
          style={
            rank === 0
              ? { boxShadow: "0 0 0 2px #fff, 0 0 0 4px #1a3025" }
              : undefined
          }
        >
          <FriendAvatar profile={p} />
          {rank === 0 && (
            <span
              aria-hidden="true"
              className="fl-display absolute -bottom-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#90f972] px-1 pt-[2px] text-[11px] font-bold leading-none text-[#1a3025] ring-2 ring-white"
            >
              1
            </span>
          )}
        </span>
        <span
          className={`w-full truncate text-center text-xs leading-tight text-[#1a3025] ${
            me ? "font-bold" : ""
          }`}
        >
          {first(p)}
        </span>
      </button>
    );
  };

  return (
    <div className="fl-body mb-5 rounded-[18px] bg-white px-3 pb-3 pt-3.5 text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]">
      <div className="mb-1 flex items-center justify-between px-0.5">
        <p className={lbl}>
          {ownerFirst}'s {topList.length > 0 ? "top friends" : "friends"}
        </p>
        {onSeeAll && total > 0 && (
          <button
            type="button"
            onClick={onSeeAll}
            className="text-[13px] font-bold text-[#1a3025]"
          >
            See all {total} friend{total === 1 ? "" : "s"} ›
          </button>
        )}
      </div>
      {/* ONE row (Mark: "should be combined"): top friends lead, then the
          rest of their friends carry on sideways. pt-7 when you're in the
          top keeps "you're #N" inside the scroll box; pt-3 fits the ring. */}
      <div
        className={`-mx-1 flex items-start gap-1.5 overflow-x-auto overscroll-x-contain px-2 pb-2 ${
          topList.some((p) => p.id === viewerId) ? "pt-7" : "pt-3"
        }`}
      >
        {topList.map((p, i) => person(p, i))}
        {topList.length > 0 && shown.length > 0 && (
          <span aria-hidden className="mx-1 mt-2 h-6 w-[1.5px] shrink-0 bg-[#1a3025]/20" />
        )}
        {shown.map((p) => person(p, null))}
        {more > 0 && onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="flex w-14 shrink-0 flex-col items-center gap-1.5 active:scale-95 transition"
          >
            <span className="fl-display flex h-10 w-10 items-center justify-center rounded-full bg-[#1a3025] pt-[2px] text-[13px] font-bold leading-none text-[#fdfbf9]">
              +{more}
            </span>
            <span className="text-xs leading-tight text-[#1a3025]/75">more</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function TheirLists({ userId, ownerFirst, onOpenList, onOpenSpots, showToast }) {
  const [data, setData] = useState(null); // null = loading or hidden
  const [busy, setBusy] = useState(null);
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    (async () => {
      const { data: d, error } = await supabase.rpc("get_profile_lists", {
        p_user: userId,
      });
      if (cancelled) return;
      setData(error || !d ? null : d);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!data) return null;
  const cards = [];
  if (data.spots > 0) {
    cards.push({ key: "spots", emoji: "📍", name: "Spots", count: data.spots, unit: "spot" });
  }
  if (data.saved != null && data.saved > 0) {
    cards.push({ key: "saved", emoji: "❤️", name: "Saved", count: data.saved, unit: "place" });
  }
  (data.lists || []).forEach((l) => {
    if (l.count > 0) {
      cards.push({
        key: `list:${l.id}`,
        listId: l.id,
        emoji: l.emoji || "📍",
        name: l.name,
        count: l.count,
        unit: "place",
      });
    }
  });
  if (cards.length === 0) return null;

  async function open(c) {
    if (busy) return;
    if (c.key === "spots") {
      onOpenSpots?.();
      return;
    }
    setBusy(c.key);
    const { data: ids, error } = await supabase.rpc("get_profile_list_venues", {
      p_user: userId,
      p_kind: c.listId ? "list" : "saved",
      p_list_id: c.listId || null,
    });
    setBusy(null);
    if (error || !Array.isArray(ids)) {
      showToast?.("Couldn't open that list");
      return;
    }
    if (ids.length === 0) {
      showToast?.("Nothing on that list yet");
      return;
    }
    onOpenList?.({
      key: c.key,
      name: c.name === "Saved" ? `${ownerFirst}'s saved` : c.name,
      emoji: c.emoji,
      ids,
    });
  }

  return (
    <div className="fl-body mb-5 text-[#1a3025]">
      <p className={`mb-2.5 ${lbl}`}>{ownerFirst}'s lists</p>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => open(c)}
            disabled={busy === c.key}
            className="w-[150px] shrink-0 rounded-[13px] bg-white p-3 text-left shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="block text-lg leading-none">{c.emoji}</span>
            <span className="fl-display mt-2 block truncate text-base font-bold leading-tight text-[#1a3025]">
              {c.name}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[#1a3025]/75">
              {c.count} {c.unit}
              {c.count === 1 ? "" : "s"} · on the map ›
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
