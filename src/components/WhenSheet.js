// THE WHEN-SHEET (Oct 9 doctrine; order RULED Oct 15) — one + per tab, one
// question: "When?". "Coming up" leads and wears the tint (lime since the Dec 17 restyle; was sage) (Mark's Oct 15
// ruling); an open list hands the tint to the with-friends option instead.
// GROUPED TILES (Mark, Dec 15 — the sheet had grown to 7 rows on the map):
//   A NIGHT OUT    Coming up · Now · Been   (one night, three tenses)
//   WITH FRIENDS   Shortlist (they vote) · Share map (they browse)
//   + the tab's extras: Map it out (map), People (profile).
// Still one tap to any action. When Pick together is switched back on, the
// shortlist tile becomes "Decide", which opens the two-starter sub-view.
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  MapPin,
  CalendarDays,
  Moon,
  Shuffle,
  Upload,
  UserPlus,
  HeartHandshake,
  ListChecks,
  Share2,
} from "lucide-react";
import { PICK_TOGETHER_ENABLED } from "../lib/constants";

// TILT_BY_TAB retired (Oct 15): Coming up is the default everywhere.

export function WhenSheet({
  tab,
  listContext = null, // open venue list — We-can't-decide wears it
  onClose,
  onNow,
  onComingUp,
  onPast,
  onRightNow,
  onShortlist,
  onAddSpot,
  onImportMap,
  onAddFriend,
  // SHARE MAP (Mark, Dec 14): next to the shortlist on every tab: same
  // places, friends browse instead of vote. getShareContext names what both
  // would use ("☕ Coffee", "8 on screen"), worked out at open time.
  onShareMap,
  getShareContext,
}) {
  // "We can't decide" swaps the core list for the two session starters.
  const [deciding, setDeciding] = useState(false);

  const pick = (fn) => () => {
    onClose();
    fn?.();
  };

  const row = (key, icon, label, sub, action, tinted) => (
    <button
      key={key}
      type="button"
      onClick={action}
      className={`flex w-full items-center gap-3 rounded-[13px] px-4 py-3 text-left active:scale-[0.99] transition ${
        tinted ? "bg-[#90f972]" : "bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]"
      }`}
    >
      <span
        className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#fdfbf9] text-[#1a3025] ${
          tinted ? "" : "shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="fl-display block text-[15px] font-bold leading-tight text-[#1a3025]">
          {label}
        </span>
        <span className="block text-xs leading-tight text-[#1a3025]/75">
          {sub}
        </span>
      </span>
    </button>
  );

  // GROUPED TILES (Dec 15): icon over a short label, optional tiny sub.
  const tile = (key, icon, label, sub, action, tinted) => (
    <button
      key={key}
      type="button"
      onClick={action}
      className={`flex min-w-0 flex-col items-center justify-center gap-[7px] rounded-[13px] px-2 pb-3 pt-3.5 text-center active:scale-[0.97] transition ${
        tinted ? "bg-[#90f972]" : "bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]"
      }`}
    >
      <span
        className={`flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#fdfbf9] text-[#1a3025] ${
          tinted ? "" : "shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]"
        }`}
      >
        {icon}
      </span>
      <span className="fl-display block text-[15px] font-bold leading-[1.1] text-[#1a3025]">
        {label}
      </span>
      {sub && (
        <span className="block text-xs leading-tight text-[#1a3025]/75">
          {sub}
        </span>
      )}
    </button>
  );
  const groupLabel = (text, aside) => (
    <div className="mt-5 mb-2.5 flex items-baseline justify-between gap-3">
      <p className="shrink-0 fl-display text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]">
        {text}
      </p>
      {aside && (
        <p className="min-w-0 truncate text-xs text-[#1a3025]/75">{aside}</p>
      )}
    </div>
  );
  const friendsContext = listContext
    ? `${listContext.emoji || "📍"} ${listContext.name}`
    : getShareContext?.() || null;

  return createPortal(
    <div className="fixed inset-0 z-[3300]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-[#1a3025]/45"
      />
      {/* RESTYLE (Dec 17): homepage look (kit: styles.css "FLANIT BRAND").
          Same tiles, same places. The default tile is lime (was sage);
          group names are pink capitals (Mark: "Add some of the pink"). */}
      <div className="fl-body absolute left-0 right-0 bottom-0 mx-auto max-w-md rounded-t-[18px] bg-[#fdfbf9] px-5 pt-3 text-[#1a3025] shadow-[0_-10px_40px_rgba(26,48,37,0.25)]"
        style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#1a3025]/20" />
        {/* NO TITLE on the main sheet (Mark, Oct 15) — the four options
            speak for themselves. The deciding sub-view keeps its label. */}
        <div className="mb-3 flex items-center justify-between">
          {deciding ? (
            <h2 className="fl-display text-[22px] font-bold leading-tight">Make an unplanned plan</h2>
          ) : (
            // The first group's label rides the close button's line (Dec 15).
            <p className="fl-display text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]">
              A night out
            </p>
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={deciding ? () => setDeciding(false) : onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)] active:scale-95 transition"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        {deciding ? (
          <div className="space-y-2">
            {row(
              "pick_together",
              <HeartHandshake size={18} />,
              "Pick together",
              listContext
                ? `Everyone swipes ${listContext.name}, first match wins`
                : "Everyone swipes, first match wins",
              pick(onRightNow),
              true
            )}
            {row(
              "shortlist",
              <ListChecks size={18} />,
              "Send a shortlist",
              listContext
                ? `Send ${listContext.name} out, they vote`
                : "You pick a few, they vote",
              pick(onShortlist),
              false
            )}
            <button
              type="button"
              onClick={() => setDeciding(false)}
              className="fl-display w-full pt-2 pb-1 text-center text-[13px] font-bold text-[#1a3025]"
            >
              ‹ Back
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {tile(
                "coming_up",
                <CalendarDays size={18} />,
                "Coming up",
                null,
                pick(onComingUp),
                // The default everywhere (Oct 15 ruling) — unless an open
                // list makes the with-friends option THE contextual one.
                !listContext
              )}
              {tile("now", <MapPin size={18} />, "Now", null, pick(onNow), false)}
              {tile("past", <Moon size={18} />, "Been", null, pick(onPast), false)}
            </div>

            {groupLabel("With friends", friendsContext)}
            <div className="grid grid-cols-2 gap-2">
              {/* Pick together hidden (Mark, Dec 10): flip
                  PICK_TOGETHER_ENABLED in lib/constants to restore "Decide"
                  and its two-starter sub-view. */}
              {PICK_TOGETHER_ENABLED
                ? tile(
                    "undecided",
                    <Shuffle size={18} />,
                    "Decide",
                    "the app helps",
                    () => setDeciding(true),
                    !!listContext
                  )
                : tile(
                    "shortlist",
                    <ListChecks size={18} />,
                    "Shortlist",
                    "they vote",
                    pick(onShortlist),
                    !!listContext
                  )}
              {onShareMap &&
                tile(
                  "share_map",
                  <Share2 size={18} />,
                  "Share map",
                  "they browse",
                  pick(onShareMap),
                  false
                )}
            </div>

            {tab === "map" && (onAddSpot || onImportMap) && (
              <>
                {groupLabel("Map it out")}
                <div className="grid grid-cols-2 gap-2">
                  {onAddSpot &&
                    tile(
                      "add_spot",
                      <MapPin size={18} />,
                      "Add a spot",
                      null,
                      pick(onAddSpot),
                      false
                    )}
                  {onImportMap &&
                    tile(
                      "import_map",
                      <Upload size={18} />,
                      "Import a map",
                      null,
                      pick(onImportMap),
                      false
                    )}
                </div>
              </>
            )}

            {tab === "profile" && onAddFriend && (
              <>
                {groupLabel("People")}
                <div className="grid grid-cols-2 gap-2">
                  {tile(
                    "add_friend",
                    <UserPlus size={18} />,
                    "Add a friend",
                    null,
                    pick(onAddFriend),
                    false
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
