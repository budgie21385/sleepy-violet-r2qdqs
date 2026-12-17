// A FRIEND'S PROFILE extras (Dec 17, Mark's design-canvas "Profile" row):
//  - their TOP FRIENDS shelf, read-only (public by ruling, Oct 11:
//    "friendly joking competition"), with "you're #N" when you're in it;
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

export function TheirTopFriends({ topIds, viewerId, ownerFirst, onOpenProfile, onSeeAll }) {
  const [people, setPeople] = useState(null);
  const key = (topIds || []).join(",");
  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setPeople([]);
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
      setPeople(ids.map((id) => byId[id]).filter(Boolean).slice(0, 4));
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!people || people.length === 0) return null;
  return (
    <div className="mb-3 rounded-2xl border border-[#efe8dc] bg-white px-2.5 pb-2.5 pt-3">
      <div className="mb-4 flex items-center justify-between px-1">
        <p className={lbl}>{ownerFirst}'s top friends</p>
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
      <div className="flex justify-around">
        {people.map((p, i) => {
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
                {me ? "You" : (p.display_name || p.username || "Someone").split(" ")[0]}
              </span>
            </button>
          );
        })}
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
