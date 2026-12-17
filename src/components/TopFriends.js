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
    <div className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="fl-display text-xs font-bold uppercase leading-none tracking-[0.1em] text-[#1a3025]">
            Top friends
          </p>
          <button
            type="button"
            onClick={onSeeAll}
            className="flex items-center gap-1.5 text-[13px] font-bold text-[#1a3025]"
          >
            See all{friendCount ? ` ${friendCount}` : ""} friends ›
            {requestCount > 0 && (
              <span className="fl-display inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#1a3025] px-1 pt-[2px] text-[11px] font-bold leading-none text-[#90f972]">
                {requestCount}
              </span>
            )}
          </button>
        </div>
        <div className="flex items-center gap-3">
          {top.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={onSeeAll}
              className={`relative rounded-full active:scale-95 transition ${
                i === 0 ? "ring-2 ring-[#1a3025] ring-offset-2 ring-offset-[#fdfbf9]" : ""
              }`}
              aria-label={`Friends (${p.display_name || "friend"})`}
            >
              <FriendAvatar profile={p} />
              {i === 0 && (
                <span
                  aria-hidden="true"
                  className="fl-display absolute -bottom-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#90f972] px-1 pt-[2px] text-[11px] font-bold leading-none text-[#1a3025] ring-2 ring-[#fdfbf9]"
                >
                  1
                </span>
              )}
            </button>
          ))}
          {topIds.length < CAP && (
            <button
              type="button"
              onClick={onSeeAll}
              aria-label="Add a top friend"
              className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-dashed border-[#1a3025]/60 text-[#1a3025] active:scale-95 transition"
            >
              <Plus size={18} />
            </button>
          )}
        </div>
    </div>
  );
}
