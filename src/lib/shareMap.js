// SHARE MAP rules (Mark, Dec 14, 2026). Pure logic, unit-tested in
// shareMap.test.js. Decides WHAT a "Share map" tap can share:
//   * a whole saved list (custom list or Saved) is shared LIVE: the link
//     follows the list as it changes;
//   * a narrowed view (a filtered map, what's on screen, a list with filters
//     on top) is a SNAPSHOT: exactly those places, frozen;
//   * when both apply (a list on the map, narrowed to fewer than the list),
//     the share panel offers both, "Just these N" first.
// Been / Haven't been are derived, not stored lists, so they share as
// snapshots. Someone else's shared map viewed on your map is just places to
// you: it re-shares as a snapshot under your name.

export const SHARE_MAP_MAX = 30;

// Live kind for a list key: custom lists are numbers, Saved is "saved",
// your Spots are "spots" (Dec 17, Mark: "Spots should also be a shareable
// list"): the link follows your spots as you add them.
export function liveKindFor(key) {
  if (typeof key === "number") return "list";
  if (key === "saved") return "saved";
  if (key === "spots") return "spots";
  return null;
}

// A name for a filtered map view: "Coffee in Fitzroy", "Italian", "Places
// in Carlton", falling back to "Places on my map".
export function guessShareTitle({ occasions = [], cuisines = [], areas = [] } = {}) {
  const what = occasions[0] || cuisines[0] || null;
  const area = areas[0]?.name || (typeof areas[0] === "string" ? areas[0] : null);
  let t;
  if (what && area) t = `${what} in ${area}`;
  else if (what) t = what;
  else if (area) t = `Places in ${area}`;
  else t = "Places on my map";
  return t.slice(0, 80);
}

function snapshotOption({ id = "these", ids, title, emoji }) {
  const venueIds = Array.from(new Set(ids));
  return {
    id,
    kind: "snapshot",
    listId: null,
    venueIds,
    count: venueIds.length,
    title,
    emoji: emoji || "📍",
    live: false,
    tooMany: venueIds.length > SHARE_MAP_MAX,
    empty: venueIds.length === 0,
  };
}

function wholeListOption(list) {
  const kind = liveKindFor(list.key);
  const ids = Array.from(list.ids || []);
  return {
    id: "whole",
    kind,
    listId: kind === "list" ? list.key : null,
    venueIds: ids,
    count: ids.length,
    title: list.name,
    emoji: list.emoji || "📍",
    live: true,
    tooMany: false, // a live list is the list: no cap
    empty: ids.length === 0,
  };
}

// source shapes (built in App.js at the moment the + is tapped):
//   { from: "list", list: { key, name, emoji, ids } }   inside a list
//   { from: "map", viewIds, lens, titleGuess }          on the map; lens =
//        the list on the map ({ key, name, emoji, ids:Set, sharedBy }) or null
//   { from: "pick" }                                   anywhere else
// Returns the options the panel offers, first = default. [] = nothing yet
// (the "pick" source needs a list chosen first: call again with from "list").
export function planShare(source) {
  if (!source || source.from === "pick") return [];
  if (source.from === "list") {
    const list = source.list;
    if (!list) return [];
    if (liveKindFor(list.key)) return [wholeListOption(list)];
    return [snapshotOption({ ids: list.ids || [], title: list.name, emoji: list.emoji })];
  }
  if (source.from === "map") {
    const lens = source.lens || null;
    const viewIds = source.viewIds || [];
    const these = snapshotOption({
      ids: viewIds,
      title: lens ? lens.name : source.titleGuess || "Places on my map",
      emoji: lens?.emoji,
    });
    const ownLiveLens = lens && !lens.sharedBy && liveKindFor(lens.key);
    if (!ownLiveLens) return [these];
    const whole = wholeListOption({
      key: lens.key,
      name: lens.name,
      emoji: lens.emoji,
      ids: lens.ids,
    });
    // Nothing narrowed: the view IS the list, so share the list itself.
    if (these.count >= whole.count) return [whole];
    return [these, whole];
  }
  return [];
}
