import {
  planShare,
  guessShareTitle,
  liveKindFor,
  SHARE_MAP_MAX,
} from "./shareMap";

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

describe("share map rules (Dec 14)", () => {
  test("a custom list or Saved shares live; Been shares as a snapshot", () => {
    expect(liveKindFor(7)).toBe("list");
    expect(liveKindFor("saved")).toBe("saved");
    expect(liveKindFor("been")).toBe(null);

    const custom = planShare({
      from: "list",
      list: { key: 7, name: "Coffee", emoji: "☕", ids: [1, 2, 3] },
    });
    expect(custom).toHaveLength(1);
    expect(custom[0]).toMatchObject({ kind: "list", listId: 7, live: true, count: 3 });

    const been = planShare({
      from: "list",
      list: { key: "been", name: "Been", emoji: "✔️", ids: [4, 5] },
    });
    expect(been[0]).toMatchObject({ kind: "snapshot", live: false, venueIds: [4, 5] });
  });

  test("a whole live list is never capped; a snapshot over the cap is flagged", () => {
    const big = range(SHARE_MAP_MAX + 5);
    expect(planShare({ from: "list", list: { key: 3, name: "Big", ids: big } })[0].tooMany).toBe(false);
    expect(planShare({ from: "map", viewIds: big, lens: null, titleGuess: "x" })[0].tooMany).toBe(true);
  });

  test("a list on the map narrowed to fewer places offers both, these first", () => {
    const opts = planShare({
      from: "map",
      viewIds: [1, 2],
      lens: { key: 9, name: "Pubs", emoji: "🍺", ids: new Set([1, 2, 3, 4]) },
    });
    expect(opts.map((o) => o.id)).toEqual(["these", "whole"]);
    expect(opts[0]).toMatchObject({ kind: "snapshot", count: 2, title: "Pubs" });
    expect(opts[1]).toMatchObject({ kind: "list", listId: 9, count: 4, live: true });
  });

  test("a list on the map with nothing narrowed just shares the list", () => {
    const opts = planShare({
      from: "map",
      viewIds: [1, 2, 3],
      lens: { key: "saved", name: "Saved", emoji: "🔖", ids: new Set([1, 2, 3]) },
    });
    expect(opts).toHaveLength(1);
    expect(opts[0]).toMatchObject({ kind: "saved", live: true });
  });

  test("someone else's shared map re-shares as a snapshot", () => {
    const opts = planShare({
      from: "map",
      viewIds: [1, 2],
      lens: { key: "shared:abc", name: "Their map", ids: new Set([1, 2, 3]), sharedBy: "Tom" },
    });
    expect(opts).toHaveLength(1);
    expect(opts[0]).toMatchObject({ kind: "snapshot", title: "Their map", count: 2 });
  });

  test("an empty view is flagged, and pick needs a list first", () => {
    expect(planShare({ from: "map", viewIds: [], lens: null })[0].empty).toBe(true);
    expect(planShare({ from: "pick" })).toEqual([]);
  });

  test("map view names", () => {
    expect(guessShareTitle({ occasions: ["Coffee"], areas: [{ name: "Fitzroy" }] })).toBe("Coffee in Fitzroy");
    expect(guessShareTitle({ cuisines: ["Italian"] })).toBe("Italian");
    expect(guessShareTitle({ areas: [{ name: "Carlton" }] })).toBe("Places in Carlton");
    expect(guessShareTitle({})).toBe("Places on my map");
  });
});

test("Spots share live, like Saved", () => {
  expect(liveKindFor("spots")).toBe("spots");
  const [opt] = planShare({ from: "list", list: { key: "spots", name: "Spots", emoji: "📍", ids: [1, 2, 3] } });
  expect(opt.kind).toBe("spots");
  expect(opt.live).toBe(true);
  expect(opt.listId).toBe(null);
  expect(opt.count).toBe(3);
});
