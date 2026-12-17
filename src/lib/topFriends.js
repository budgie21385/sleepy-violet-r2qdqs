// TOP FRIENDS list maths (Dec 17). Pure, so the Friends screen and the
// profile shelf agree. Up to TOP_CAP ids, in order; index 0 wears the ring.
export const TOP_CAP = 4;

// Star / unstar someone. Returns the new list, or null when the top is
// full and they're not in it (caller says "Remove one to swap").
export function toggleTop(topIds, id, cap = TOP_CAP) {
  const ids = topIds || [];
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  if (ids.length >= cap) return null;
  return [...ids, id];
}

export function moveTopUp(topIds, id) {
  const ids = [...(topIds || [])];
  const i = ids.indexOf(id);
  if (i <= 0) return ids;
  [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
  return ids;
}
