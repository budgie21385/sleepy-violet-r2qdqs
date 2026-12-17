import {
  monthLabel,
  withMonthBreaks,
  collapseNights,
  nightCardKind,
  nightOfMap,
  visibleComingUp,
} from "./profileNights";

const at = (y, m, d) => new Date(y, m, d, 20, 0).toISOString();
const NOW = new Date(2026, 11, 17, 10, 0);

test("month label drops the year only for this year", () => {
  expect(monthLabel(at(2026, 11, 11), NOW)).toBe("December");
  expect(monthLabel(at(2025, 10, 2), NOW)).toBe("November 2025");
});

test("month markers go before each month's first night", () => {
  const nights = [
    { id: "a", created_at: at(2026, 11, 11) },
    { id: "b", created_at: at(2026, 11, 6) },
    { id: "c", created_at: at(2026, 10, 28) },
  ];
  const out = withMonthBreaks(nights, NOW);
  expect(out.map((x) => (x.type === "month" ? x.label : x.key))).toEqual([
    "December", "a", "b", "November", "c",
  ]);
});

test("a live night at the top gets no marker; the month starts after it", () => {
  const nights = [
    { id: "live", created_at: at(2026, 11, 16) },
    { id: "b", created_at: at(2026, 11, 6) },
  ];
  const out = withMonthBreaks(nights, NOW, (n) => n.id === "live");
  expect(out.map((x) => (x.type === "month" ? x.label : x.key))).toEqual(["live", "December", "b"]);
});

test("legs fold into the night, joins key by the host's root, no doubles", () => {
  const me = "me";
  const rows = [
    { id: 3, user_id: me, joined_from: 2 }, // my leg (kicked on)
    { id: 2, user_id: me, joined_from: null }, // my night
    { id: 9, user_id: me, joined_from: 50 }, // I joined Resha's night 50
    { id: 50, user_id: "resha", joined_from: null }, // tagged onto that same night
    { id: 7, user_id: me, joined_from: null },
  ];
  const out = collapseNights(rows, me, { 2: me, 50: "resha" });
  expect(out.map((r) => [r.id, r.rootId])).toEqual([[2, 2], [9, 50], [7, 7]]);
});

test("a night already shown on an earlier page isn't shown again", () => {
  const seen = new Set();
  collapseNights([{ id: 1, user_id: "me", joined_from: null }], "me", {}, seen);
  const page2 = collapseNights([{ id: 1, user_id: "me", joined_from: null }], "me", {}, seen);
  expect(page2).toHaveLength(0);
});

test("card kind: Darkroom wins, then photos or a title, else a quiet row", () => {
  expect(nightCardKind({ look: "darkroom", photoCount: 0, label: "" })).toBe("darkroom");
  expect(nightCardKind({ look: "magazine", photoCount: 3, label: "x" })).toBe("magazine");
  expect(nightCardKind({ look: "nonsense", photoCount: 0, label: "" })).toBe("quiet");
  expect(nightCardKind({ look: null, photoCount: 3, label: "" })).toBe("album");
  expect(nightCardKind({ look: null, photoCount: 0, label: "Ben's 30th" })).toBe("album");
  expect(nightCardKind({ look: null, photoCount: 0, label: "  " })).toBe("quiet");
});

test("a friend's Coming up: invited or on the map for friends only", () => {
  const nights = [
    { id: 1, show_map: false },
    { id: 2, show_map: true },
    { id: 3, show_map: false },
  ];
  expect(visibleComingUp(nights, [3]).map((n) => n.id)).toEqual([2, 3]);
});

test("a night's photos: friends' rows under the root count as the same night", () => {
  // Mark's field case (Dec 17): his night, the photos were Resha's.
  const rows = [
    { id: "mine", rootId: "mine" },
    { id: "joined", rootId: "theirRoot" }, // a night Mark joined
  ];
  const children = [
    { id: "resha", joined_from: "mine" },
    { id: "tom", joined_from: "theirRoot" },
    { id: "reshaLeg", joined_from: "resha" }, // second level
    { id: "stranger", joined_from: "elsewhere" }, // not one of these nights
    { id: "joined", joined_from: "theirRoot" }, // already known: unchanged
  ];
  const m = nightOfMap(rows, children);
  expect(m.mine).toBe("mine");
  expect(m.resha).toBe("mine");
  expect(m.reshaLeg).toBe("mine");
  expect(m.joined).toBe("theirRoot");
  expect(m.theirRoot).toBe("theirRoot");
  expect(m.tom).toBe("theirRoot");
  expect(m.stranger).toBeUndefined();
  expect(nightOfMap([], null)).toEqual({});
});
