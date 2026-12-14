// THE WHEN-SHEET (Oct 9 doctrine; order RULED Oct 15) — one + per tab, one
// question: "When?". "Coming up" leads and wears the sage tint (Mark's Oct 15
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
      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left active:scale-[0.99] transition ${
        tinted
          ? "border-[#c5d4c2] bg-[#edf2eb]"
          : "border-neutral-100 bg-white"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          tinted ? "bg-white text-[#455d3b]" : "bg-[#f5f1ea] text-neutral-500"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block text-sm font-medium ${
            tinted ? "text-[#2f4429]" : "text-neutral-900"
          }`}
        >
          {label}
        </span>
        <span
          className={`block text-[11px] ${
            tinted ? "text-[#55614d]" : "text-neutral-500"
          }`}
        >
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
      className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-center active:scale-[0.97] transition ${
        tinted
          ? "border-[#c5d4c2] bg-[#edf2eb]"
          : "border-neutral-100 bg-white"
      }`}
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full ${
          tinted ? "bg-white text-[#455d3b]" : "bg-[#f5f1ea] text-neutral-500"
        }`}
      >
        {icon}
      </span>
      <span
        className={`block text-[13px] font-medium leading-tight ${
          tinted ? "text-[#2f4429]" : "text-neutral-900"
        }`}
      >
        {label}
      </span>
      {sub && (
        <span
          className={`block text-[11px] leading-tight ${
            tinted ? "text-[#55614d]" : "text-neutral-500"
          }`}
        >
          {sub}
        </span>
      )}
    </button>
  );
  const groupLabel = (text, aside) => (
    <div className="mt-4 mb-1.5 flex items-baseline justify-between gap-3">
      <p className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-neutral-400">
        {text}
      </p>
      {aside && (
        <p className="min-w-0 truncate text-[11px] text-neutral-500">{aside}</p>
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
        className="absolute inset-0 bg-black/30"
      />
      <div className="absolute left-0 right-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-white px-5 pt-3 shadow-2xl"
        style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-200" />
        {/* NO TITLE on the main sheet (Mark, Oct 15) — the four options
            speak for themselves. The deciding sub-view keeps its label. */}
        <div className="mb-3 flex items-center justify-between">
          {deciding ? (
            <h2 className="text-base font-semibold">Make an unplanned plan</h2>
          ) : (
            // The first group's label rides the close button's line (Dec 15).
            <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">
              A night out
            </p>
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={deciding ? () => setDeciding(false) : onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 active:bg-neutral-200"
          >
            <X size={13} strokeWidth={2} />
          </button>
        </div>

        {deciding ? (
          <div className="space-y-2">
            {row(
              "pick_together",
              <HeartHandshake size={16} />,
              "Pick together",
              listContext
                ? `Everyone swipes ${listContext.name}, first match wins`
                : "Everyone swipes, first match wins",
              pick(onRightNow),
              true
            )}
            {row(
              "shortlist",
              <ListChecks size={16} />,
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
              className="w-full pt-1 pb-0.5 text-center text-xs font-medium text-neutral-400"
            >
              ‹ Back
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {tile(
                "coming_up",
                <CalendarDays size={16} />,
                "Coming up",
                null,
                pick(onComingUp),
                // The default everywhere (Oct 15 ruling) — unless an open
                // list makes the with-friends option THE contextual one.
                !listContext
              )}
              {tile("now", <MapPin size={16} />, "Now", null, pick(onNow), false)}
              {tile("past", <Moon size={16} />, "Been", null, pick(onPast), false)}
            </div>

            {groupLabel("With friends", friendsContext)}
            <div className="grid grid-cols-2 gap-2">
              {/* Pick together hidden (Mark, Dec 10): flip
                  PICK_TOGETHER_ENABLED in lib/constants to restore "Decide"
                  and its two-starter sub-view. */}
              {PICK_TOGETHER_ENABLED
                ? tile(
                    "undecided",
                    <Shuffle size={16} />,
                    "Decide",
                    "the app helps",
                    () => setDeciding(true),
                    !!listContext
                  )
                : tile(
                    "shortlist",
                    <ListChecks size={16} />,
                    "Shortlist",
                    "they vote",
                    pick(onShortlist),
                    !!listContext
                  )}
              {onShareMap &&
                tile(
                  "share_map",
                  <Share2 size={16} />,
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
                      <MapPin size={16} />,
                      "Add a spot",
                      null,
                      pick(onAddSpot),
                      false
                    )}
                  {onImportMap &&
                    tile(
                      "import_map",
                      <Upload size={16} />,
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
                    <UserPlus size={16} />,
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
