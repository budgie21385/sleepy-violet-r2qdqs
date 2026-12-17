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

const lbl =
  "text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6b665e]";

// FRIENDS card (Mark, Dec 17: "regardless of whether someone has added top
// friends, their friend list should show"). Top friends on top when they've
// picked some; their friends row always shows below (you first, then
// mutuals, as the See all list sorts them), skipping anyone already in the
// top row. `friends` is the friends_of() list ProfileLookupScreen already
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

  return (
    <div className="mb-3 rounded-2xl border border-[#efe8dc] bg-white px-2.5 pb-2.5 pt-3">
      {topList.length > 0 && (
        <>
          <p className={`${lbl} mb-4 px-1`}>{ownerFirst}'s top friends</p>
          <div className="flex justify-around">
            {topList.map((p, i) => {
              const me = p.id === viewerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => !me && onOpenProfile?.(p.id)}
                  className="relative flex w-16 flex-col items-center gap-1 active:scale-95 transition"
                >
                  {me && (
                    <span className="dr-hand absolute -top-4 left-1/2 -translate-x-1/2 -rotate-6 whitespace-nowrap text-[15px] text-[#c8321f]">
                      you're #{i + 1}
                    </span>
                  )}
                  <span
                    className="rounded-full"
                    style={
                      i === 0
                        ? { boxShadow: "0 0 0 2px #fff, 0 0 0 4px #e0b23c" }
                        : undefined
                    }
                  >
                    <FriendAvatar profile={p} />
                  </span>
                  <span
                    className={`w-full truncate text-center text-[11px] ${
                      me ? "font-semibold text-neutral-900" : "text-neutral-700"
                    }`}
                  >
                    {first(p)}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      {total !== null && total > 0 && (
        <div className={topList.length > 0 ? "mt-3 border-t border-[#f3eee6] pt-3" : ""}>
          <div className="mb-2 flex items-center justify-between px-1">
            <p className={lbl}>
              {topList.length > 0 ? "Friends" : `${ownerFirst}'s friends`} · {total}
            </p>
            {onSeeAll && (
              <button
                type="button"
                onClick={onSeeAll}
                className="text-xs font-medium text-[#455d3b]"
              >
                See all ›
              </button>
            )}
          </div>
          {shown.length > 0 && (
            <div className="-mx-1 flex gap-1 overflow-x-auto overscroll-x-contain px-1 pb-0.5">
              {shown.map((p) => {
                const me = p.id === viewerId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => !me && onOpenProfile?.(p.id)}
                    className="flex w-14 shrink-0 flex-col items-center gap-1 active:scale-95 transition"
                  >
                    <FriendAvatar profile={p} small />
                    <span
                      className={`w-full truncate text-center text-[10px] ${
                        me ? "font-semibold text-neutral-900" : "text-neutral-600"
                      }`}
                    >
                      {first(p)}
                    </span>
                  </button>
                );
              })}
              {more > 0 && onSeeAll && (
                <button
                  type="button"
                  onClick={onSeeAll}
                  className="flex w-14 shrink-0 flex-col items-center gap-1 active:scale-95 transition"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3eee6] text-[11px] font-semibold text-[#455d3b]">
                    +{more}
                  </span>
                  <span className="text-[10px] text-neutral-500">more</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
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
    <div className="mb-4">
      <p className={`mb-2 px-1 ${lbl}`}>{ownerFirst}'s lists</p>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => open(c)}
            disabled={busy === c.key}
            className="w-[150px] shrink-0 rounded-[14px] border border-[#efe8dc] bg-white px-3 py-2.5 text-left active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="block text-lg leading-none">{c.emoji}</span>
            <span className="mt-1.5 block truncate text-[13px] font-semibold text-neutral-900">
              {c.name}
            </span>
            <span className="block truncate text-[11px] text-neutral-500">
              {c.count} {c.unit}
              {c.count === 1 ? "" : "s"} · on the map ›
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
