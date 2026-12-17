import { normalizeLook } from "./looks";

// PROFILE NIGHTS (Dec 17, Mark): the profile is one scrolling page. Coming up
// on top; then everything the person has done, newest first, loading more as
// you scroll, with month names as the only markers (no "Been" label). A night
// that's on right now is simply the first one in that list. Pure helpers here
// so the merge / de-dupe / labelling rules are tested.

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// "December", or "December 2025" when it isn't this year.
export function monthLabel(ts, now = new Date()) {
  const d = new Date(ts);
  const m = MONTHS[d.getMonth()];
  return d.getFullYear() === now.getFullYear() ? m : `${m} ${d.getFullYear()}`;
}

// Insert a month marker before the first night of each month. Nights must
// already be newest-first. A night that's ON NOW at the very top gets no
// marker (it reads as "right now"), and the month starts after it.
export function withMonthBreaks(nights, now = new Date(), isLive = () => false) {
  const out = [];
  let last = null;
  nights.forEach((n, i) => {
    const d = new Date(n.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (i === 0 && isLive(n)) {
      out.push({ type: "night", key: n.id, night: n });
      return;
    }
    if (key !== last) {
      out.push({ type: "month", key: `m-${key}`, label: monthLabel(n.created_at, now) });
      last = key;
    }
    out.push({ type: "night", key: n.id, night: n });
  });
  return out;
}

// Turn raw check-in rows into ONE row per night for this person.
//  - A LEG (kicked on to a second place) points joined_from at the person's
//    own earlier check-in: the earlier one already stands for the night, so
//    the leg is dropped (if that root isn't loaded yet it'll arrive on a later
//    page; we still drop the leg, a night is never shown twice).
//  - A JOIN (you joined someone else's night) points joined_from at THEIR
//    root: kept, and keyed by that root so a tag onto the same night doesn't
//    show it twice.
// parentOwner: { [activityId]: userId } for every joined_from in rows.
// seen: a Set of night keys already shown on earlier pages (mutated).
export function collapseNights(rows, subjectId, parentOwner = {}, seen = new Set()) {
  const out = [];
  for (const r of rows) {
    let rootId = r.id;
    if (r.joined_from) {
      const owner = parentOwner[r.joined_from];
      if (owner === subjectId || owner === undefined) {
        // own leg (or unknown parent): the root stands for the night
        if (owner === subjectId) continue;
      } else {
        rootId = r.joined_from;
      }
    }
    if (seen.has(rootId)) continue;
    seen.add(rootId);
    out.push({ ...r, rootId });
  }
  return out;
}

// Which night does a row belong to? Maps every row of a night to its root:
// the listed rows themselves, their roots, and the rows friends made by
// joining (children: [{ id, joined_from }], parents before their own
// children). Photos sit on whoever added them, so the profile list needs
// all of these to find a night's photos. Keys are strings (ids from an
// object's keys); a child of something unknown is ignored.
export function nightOfMap(rows, children) {
  const map = {};
  (rows || []).forEach((r) => {
    const root = r.rootId || r.id;
    map[r.id] = root;
    map[root] = root;
  });
  (children || []).forEach((c) => {
    if (!c || c.id == null || map[c.id] != null) return;
    const root = map[c.joined_from];
    if (root != null) map[c.id] = root;
  });
  return map;
}

// Which card a night gets in the list.
//   a look's name ("darkroom", "magazine") - the host picked that look
//                (any tense, photos or not); its tile comes from
//                components/nightLooks.js
//   "album"    - Plain, with photos or a title
//   "quiet"    - Plain, no photos, no title: a small row
export function nightCardKind({ look, photoCount, label }) {
  if (normalizeLook(look)) return look;
  if (photoCount > 0 || (label && String(label).trim())) return "album";
  return "quiet";
}

// Coming up on a FRIEND's profile (Mark, Dec 17): only nights you're invited
// to, or that they've put on the map for friends.
export function visibleComingUp(nights, invitedIds) {
  const inv = new Set(invitedIds || []);
  return nights.filter((n) => inv.has(n.id) || n.show_map === true);
}
