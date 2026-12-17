// TOP FRIENDS (Oct 11, 2026 — profile doctrine). The shelf: up to four
// friends, ordered, #1 wearing the gold ring. PUBLIC by ruling (Mark:
// "friendly joking competition") — stored on profiles.top_friends so the
// public face can render it later with the "you're #1" tease.
// ONE LIST (Dec 17, Mark: "clicking on top friends opens one list and
// clicking on the see all friends opens a second. Why are these not the
// same list"): the old editor sheet is gone. Every tap here (a face, the +,
// See all) opens the Friends screen, where top friends are set by starring
// and reordered at the top of the same list (FriendsScreen in App.js).
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "../supabaseClient";
import { FriendAvatar } from "./FriendAvatar";
import { TOP_CAP as CAP } from "../lib/topFriends";

export function TopFriends({
  userId,
  profile,
  onSeeAll,
  friendCount = null,
  requestCount = 0,
}) {
  const topIds = profile?.top_friends || [];
  // Profiles for the shelf. null = loading.
  const [friends, setFriends] = useState(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data: fr } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id")
        .eq("status", "accepted")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      const ids = Array.from(
        new Set(
          (fr || []).map((f) =>
            f.requester_id === userId ? f.addressee_id : f.requester_id
          )
        )
      );
      if (ids.length === 0) {
        if (!cancelled) setFriends([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", ids)
        .order("display_name", { ascending: true });
      if (!cancelled) setFriends(profs || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const byId = Object.fromEntries((friends || []).map((p) => [p.id, p]));
  // Drop ids that stopped being friends — render only resolvable ones.
  const top = topIds.map((id) => byId[id]).filter(Boolean);

  // No friends at all → no shelf (the Friends card below handles the
  // empty-state invitation).
  if (friends !== null && friends.length === 0) return null;

  return (
    <div className="mb-4">
        <div className="flex items-center justify-between mb-2 px-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">
            Top friends
          </p>
          <button
            type="button"
            onClick={onSeeAll}
            className="flex items-center gap-1.5 text-[11px] font-medium text-[#455d3b]"
          >
            See all{friendCount ? ` ${friendCount}` : ""} friends ›
            {requestCount > 0 && (
              <span className="inline-flex min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 py-0.5 text-[9px] font-semibold text-white">
                {requestCount}
              </span>
            )}
          </button>
        </div>
        <div className="flex items-center gap-2.5">
          {top.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={onSeeAll}
              className={`rounded-full active:scale-95 transition ${
                i === 0 ? "ring-2 ring-[#f4a820] ring-offset-2" : ""
              }`}
              aria-label={`Friends (${p.display_name || "friend"})`}
            >
              <FriendAvatar profile={p} />
            </button>
          ))}
          {topIds.length < CAP && (
            <button
              type="button"
              onClick={onSeeAll}
              aria-label="Add a top friend"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-neutral-300 text-neutral-400 active:scale-95 transition"
            >
              <Plus size={16} />
            </button>
          )}
        </div>
    </div>
  );
}
