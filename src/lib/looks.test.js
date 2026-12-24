import {
  normalizeLook,
  cleanLine,
  clockLabel,
  darkroomStamp,
  darkroomPlaceLine,
  printTilt,
  needsLooksSql,
  seededRandom,
  scrapbookLayout,
  printDecor,
  TAGLINE_MAX,
  CAPTION_MAX,
  LOOKS,
  LOOK_INFO,
  QUOTE_MAX,
  splitHeadline,
  magazineKicker,
  magazineDateline,
  pickPullQuote,
  magazineRows,
  sheetPick,
  sheetMarks,
  frameNo,
  sheetEdge,
  inviteWords,
  inviteTitleSize,
  inviteScale,
  INVITE_BASE_W,
  INVITE_BASE_H,
} from "./looks";

// Dates are built from LOCAL parts so the tests hold in any timezone.
const sun20Dec7pm = new Date(2026, 11, 20, 19, 0).toISOString();
const fri11Dec = new Date(2026, 11, 11, 20, 30).toISOString();
const tonight840 = new Date(2026, 11, 16, 20, 40).toISOString();

test("unknown or empty looks fall back to Plain (null)", () => {
  expect(normalizeLook("darkroom")).toBe("darkroom");
  expect(normalizeLook(null)).toBe(null);
  expect(normalizeLook("")).toBe(null);
  expect(normalizeLook("magazine")).toBe("magazine");
  expect(normalizeLook("zine")).toBe(null); // not a look
});

test("host lines are trimmed, capped, and empty means unset", () => {
  expect(cleanLine("  come for one,   stay for three ", TAGLINE_MAX)).toBe(
    "come for one, stay for three"
  );
  expect(cleanLine("   ", TAGLINE_MAX)).toBe(null);
  expect(cleanLine(null, CAPTION_MAX)).toBe(null);
  expect(cleanLine("x".repeat(200), CAPTION_MAX)).toHaveLength(CAPTION_MAX);
});

test("clock labels drop :00 and use AM/PM", () => {
  expect(clockLabel(new Date(2026, 11, 20, 19, 0))).toBe("7PM");
  expect(clockLabel(new Date(2026, 11, 20, 20, 40))).toBe("8:40PM");
  expect(clockLabel(new Date(2026, 11, 20, 0, 5))).toBe("12:05AM");
  expect(clockLabel(new Date(2026, 11, 20, 12, 0))).toBe("12PM");
});

test("stamp by tense: ON NOW, coming-up tape, past date tape", () => {
  expect(darkroomStamp("now", tonight840)).toEqual({ kind: "stamp", text: "ON NOW" });
  expect(darkroomStamp("coming_up", sun20Dec7pm)).toEqual({
    kind: "tape",
    text: "SUN 20 DEC · 7PM", // 20 Dec 2026 is a Sunday
  });
  expect(darkroomStamp("past", fri11Dec)).toEqual({ kind: "tape", text: "11.12.26" });
  expect(darkroomStamp("past", "not a date").kind).toBe("none");
});

test("place line joins the trail and adds SINCE only when live", () => {
  expect(darkroomPlaceLine(["Marion"], "now", tonight840)).toBe("MARION · SINCE 8:40PM");
  expect(darkroomPlaceLine(["The Napier", "Marion"], "past", fri11Dec)).toBe(
    "THE NAPIER → MARION"
  );
  expect(darkroomPlaceLine([], "coming_up", sun20Dec7pm)).toBe("");
});

test("print tilts are stable and small", () => {
  expect(printTilt(0)).toBe(printTilt(9));
  for (let i = 0; i < 20; i++) expect(Math.abs(printTilt(i))).toBeLessThanOrEqual(3);
});

// Field bug, Dec 16 (Mark: "when I select it the album doesn't apply"): a
// missing-SQL failure must read as "needs the database update", not a
// vague "couldn't".
test("missing looks SQL is recognised; other errors are not", () => {
  expect(needsLooksSql({ code: "PGRST204", message: "Could not find the 'look' column of 'activities' in the schema cache" })).toBe(true);
  expect(needsLooksSql({ code: "PGRST202", message: "Could not find the function public.set_photo_caption" })).toBe(true);
  expect(needsLooksSql({ code: "42703", message: 'column "tagline" does not exist' })).toBe(true);
  expect(needsLooksSql({ code: "42501", message: "permission denied for table activities" })).toBe(false);
  expect(needsLooksSql({ code: "P0001", message: "only the host can caption photos" })).toBe(false);
  expect(needsLooksSql(null)).toBe(false);
});


test("seeded random repeats for the same seed and differs between seeds", () => {
  const a = seededRandom("night-1");
  const b = seededRandom("night-1");
  const c = seededRandom("night-2");
  const sa = [a(), a(), a()];
  expect([b(), b(), b()]).toEqual(sa);
  expect([c(), c(), c()]).not.toEqual(sa);
  sa.forEach((v) => expect(v >= 0 && v < 1).toBe(true));
});

test("collage: same night, same layout; stays inside the card width", () => {
  const one = scrapbookLayout(9, 326, "root-abc");
  expect(scrapbookLayout(9, 326, "root-abc")).toEqual(one);
  expect(one.prints).toHaveLength(9);
  for (const p of one.prints) {
    expect(p.x).toBeGreaterThanOrEqual(-4);
    expect(p.x + p.w).toBeLessThanOrEqual(326 + 4);
    expect(p.w).toBeGreaterThan(80);
    expect(p.h).toBeGreaterThan(80);
  }
  expect(one.height).toBeGreaterThan(Math.max(...one.prints.map((p) => p.y + p.h)));
});

test("collage: every print's centre stays tappable (not under a later print)", () => {
  for (const n of [1, 2, 5, 9, 14, 30]) {
    for (const seed of ["a", "b", "c", "root-123"]) {
      const { prints } = scrapbookLayout(n, 330, seed);
      prints.forEach((p, i) => {
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        for (let j = i + 1; j < prints.length; j++) {
          const q = prints[j];
          // Shrink the later print a little (rotation slack) before testing.
          const inside =
            cx > q.x + 8 && cx < q.x + q.w - 8 && cy > q.y + 8 && cy < q.y + q.h - 8;
          expect(inside).toBe(false);
        }
      });
    }
  }
});

test("photo decor is stable per photo", () => {
  expect(printDecor("p1")).toEqual(printDecor("p1"));
  const d = printDecor("p1");
  expect(["top", "side", "across", "corner"]).toContain(d.caption.spot);
});

// ── Magazine (Dec 17)

test("every look has a name for the picker", () => {
  LOOKS.forEach((k) => {
    expect(LOOK_INFO[k].name).toBeTruthy();
    expect(LOOK_INFO[k].sub).toBeTruthy();
  });
});

test("a look the database doesn't allow yet reads as 'needs the SQL'", () => {
  expect(
    needsLooksSql({
      code: "23514",
      message: 'new row for relation "activities" violates check constraint "activities_look_check"',
    })
  ).toBe(true);
  // some other check failing is a real error, not a missing migration
  expect(
    needsLooksSql({ code: "23514", message: 'violates check constraint "activities_tagline_len"' })
  ).toBe(false);
});

test("headline: the last word goes italic, one word stays straight", () => {
  expect(splitHeadline("Ben's 30th")).toEqual({ head: "Ben's", tail: "30th" });
  expect(splitHeadline("  Noemi's   big farewell ")).toEqual({ head: "Noemi's big", tail: "farewell" });
  expect(splitHeadline("Marion")).toEqual({ head: "Marion", tail: "" });
  expect(splitHeadline("")).toEqual({ head: "", tail: "" });
  expect(splitHeadline(null)).toEqual({ head: "", tail: "" });
});

test("magazine kicker and dateline follow the tense", () => {
  expect(magazineKicker("coming_up", sun20Dec7pm)).toBe("Coming up");
  expect(magazineKicker("now", tonight840)).toBe("");
  expect(magazineKicker("past", fri11Dec)).toBe("The December issue");
  expect(magazineKicker("past", "nonsense")).toBe("");
  expect(magazineDateline("coming_up", sun20Dec7pm)).toBe("SUN 20 DEC · 7PM");
  expect(magazineDateline("now", tonight840)).toBe("SINCE 8:40PM");
  expect(magazineDateline("past", fri11Dec)).toBe("11.12.26");
  expect(magazineDateline("past", "nonsense")).toBe("");
});

test("pull quote: most reactions wins, ties go to the earlier, else the first", () => {
  const cs = [
    { id: "a", body: "Booked the big table." },
    { id: "b", body: "Best night of the year." },
    { id: "c", body: "Who has my jacket" },
  ];
  const rx = [
    { comment_id: "b", emoji: "🔥" },
    { comment_id: "b", emoji: "💀" },
    { comment_id: "c", emoji: "👀" },
    { comment_id: null, photo_id: "p1", emoji: "🔥" }, // a photo reaction: ignored
  ];
  expect(pickPullQuote(cs, rx, null).id).toBe("b");
  expect(pickPullQuote(cs, [{ comment_id: "a" }, { comment_id: "c" }], null).id).toBe("a");
  expect(pickPullQuote(cs, [], null).id).toBe("a");
  // the comment already used as the line under the headline is skipped
  expect(pickPullQuote(cs, [], "a").id).toBe("b");
  expect(pickPullQuote(cs.slice(0, 1), [], "a")).toBe(null);
  expect(pickPullQuote([], rx, null)).toBe(null);
  expect(pickPullQuote(null, null, null)).toBe(null);
});

test("pull quote: nothing too long to set big, nothing empty", () => {
  const long = "x".repeat(QUOTE_MAX + 1);
  expect(pickPullQuote([{ id: "a", body: long }], [{ comment_id: "a" }], null)).toBe(null);
  expect(pickPullQuote([{ id: "a", body: "  " }, { id: "b", body: "ok then" }], [], null).id).toBe("b");
});

test("magazine rows: every tile exactly once, in order, for 0 to 40 tiles", () => {
  expect(magazineRows(0)).toEqual([]);
  for (let n = 1; n <= 40; n++) {
    const rows = magazineRows(n);
    const flat = rows.flatMap((r) => r.idx);
    expect(flat).toEqual(Array.from({ length: n }, (_, i) => i));
    rows.forEach((r) => {
      const want = { split: 3, trio: 3, wide: 1, pair: 2 }[r.type];
      expect(r.idx.length).toBe(want);
    });
  }
});

test("magazine rows: the canvas examples", () => {
  const types = (n) => magazineRows(n).map((r) => r.type);
  expect(types(1)).toEqual(["wide"]); // 2 photos: cover + one wide
  expect(types(2)).toEqual(["pair"]); // 3 photos: cover + a pair
  expect(types(4)).toEqual(["split", "wide"]); // 5 photos
  expect(types(9)).toEqual(["split", "trio", "wide", "pair"]);
  // splits alternate sides so the page doesn't lean
  const splits = magazineRows(30).filter((r) => r.type === "split");
  expect(splits[0].mirror).toBe(false);
  expect(splits[1].mirror).toBe(true);
});

// Dec 17: with every photo showing, a part-filled last block let its crayon
// hatch land below the last print, on top of the first comment.
test("a crayon hatch never sits below the collage", () => {
  for (const seed of ["root-abc", "a1", "night-7", "x"]) {
    for (let n = 1; n <= 30; n++) {
      const { crayons, height } = scrapbookLayout(n, 330, seed);
      crayons.forEach((c) => {
        expect(c.y + c.h).toBeLessThanOrEqual(height);
        expect(c.y).toBeGreaterThanOrEqual(0);
      });
    }
  }
});

// ── Contact sheet (Dec 21)

test("the pick: most reactions, ties to the earlier, then a caption, then frame 5", () => {
  const ps = [{ id: "a" }, { id: "b" }, { id: "c", caption: "two martinis in" }, { id: "d" }, { id: "e" }, { id: "f" }];
  const rx = [
    { photo_id: "d" },
    { photo_id: "d" },
    { photo_id: "b" },
    { photo_id: "b" },
    { comment_id: "x", photo_id: null }, // a comment reaction: ignored
  ];
  expect(sheetPick(ps, rx)).toBe(1); // b and d tie on 2: the earlier
  expect(sheetPick(ps, [{ photo_id: "f" }])).toBe(5);
  expect(sheetPick(ps, [])).toBe(2); // nobody reacted: the captioned one
  const plain = ps.map((p) => ({ id: p.id }));
  expect(sheetPick(plain, [])).toBe(4); // frame 5
  expect(sheetPick(plain.slice(0, 2), null)).toBe(1); // fewer than five: the last
  expect(sheetPick([], rx)).toBe(-1);
  expect(sheetPick(null, null)).toBe(-1);
  // a reaction on a photo that isn't on the sheet changes nothing
  expect(sheetPick(plain, [{ photo_id: "gone" }])).toBe(4);
});

test("marker marks: steady for a night, known names, no gutter mark on the right column", () => {
  const ON = ["", "circle", "hatch", "under", "arrow", "rays"];
  const GAP = ["", "dash", "slash", "zig"];
  for (let i = 0; i < 60; i++) {
    const m = sheetMarks(i, "night-1");
    expect(ON).toContain(m.on);
    expect(GAP).toContain(m.gap);
    if (i % 3 === 2) expect(m.gap).toBe("");
    expect(sheetMarks(i, "night-1")).toEqual(m); // same night, same sheet
    expect(sheetMarks(i + 9, "night-1").on).toBe(m.on); // repeats every nine
  }
  // every block of nine carries the full set of marks
  const nine = Array.from({ length: 9 }, (_, i) => sheetMarks(i, "night-1").on).filter(Boolean).sort();
  expect(nine).toEqual(["arrow", "circle", "hatch", "rays", "under"]);
});

test("frame numbers and the sheet's edge line", () => {
  expect(frameNo(0)).toBe("01");
  expect(frameNo(85)).toBe("86");
  expect(frameNo(120)).toBe("121");
  expect(sheetEdge("coming_up", sun20Dec7pm)).toBe("SHEET · NOT SHOT YET");
  expect(sheetEdge("now", tonight840)).toBe("");
  expect(sheetEdge("past", fri11Dec)).toBe("SHEET · 11.12.26");
  expect(sheetEdge("past", "nonsense")).toBe("SHEET");
  expect(LOOKS).toContain("sheet");
});

// ── Invites (Dec 24)

test("invite words: name, date, place and the host's first name", () => {
  const w = inviteWords({ name: " Ben's  30th ", places: ["Bar Liberty"], ts: sun20Dec7pm, host: "Mark Budgie" });
  expect(w.title).toBe("Ben's 30th");
  expect(w.place).toBe("Bar Liberty");
  expect(w.host).toBe("Mark");
  expect(w.dateLine).toBe("SUN 20 DEC · 7PM");
  expect(w.dateSoft).toBe("Sun 20 Dec · 7pm");
  expect(w.day).toBe("20");
  expect(w.mon).toBe("DEC");
  expect(w.month).toBe("December");
  expect(w.weekday).toBe("Sunday");
  expect(w.time).toBe("7pm");
});

test("invite words: no name, the first place is the headline and isn't said twice", () => {
  const one = inviteWords({ name: "", places: ["Marion"], ts: sun20Dec7pm, host: "Resha" });
  expect(one.title).toBe("Marion");
  expect(one.place).toBe("");
  const stops = inviteWords({ name: null, places: ["Marion", "Bar Liberty", "Tori S"], ts: sun20Dec7pm });
  expect(stops.title).toBe("Marion");
  expect(stops.place).toBe("then Bar Liberty → Tori S");
  expect(stops.host).toBe("");
});

test("invite words: several stops under a name, and nothing at all", () => {
  const w = inviteWords({ name: "Crawl", places: ["Marion", null, "Bar Liberty"], ts: sun20Dec7pm });
  expect(w.place).toBe("Marion → Bar Liberty");
  const none = inviteWords({});
  expect(none.title).toBe("You're invited");
  expect(none.place).toBe("");
  expect(none.dateLine).toBe("");
  expect(none.day).toBe("");
  expect(inviteWords().title).toBe("You're invited");
});

test("invite headline steps down for long names", () => {
  const sizes = [78, 56, 42];
  expect(inviteTitleSize("Ben's 30th", sizes)).toBe(78);
  expect(inviteTitleSize("Noemi's big farewell", sizes)).toBe(56);
  expect(inviteTitleSize("Renasha and Dom's engagement drinks", sizes)).toBe(42);
  expect(inviteTitleSize("", sizes)).toBe(78);
  expect(inviteTitleSize(null, sizes)).toBe(78);
});

test("the invite's base shape is 5 x 7 and scales by width", () => {
  expect(Math.abs(INVITE_BASE_W / INVITE_BASE_H - 5 / 7)).toBeLessThan(0.001);
  expect(inviteScale(366)).toBe(1);
  expect(Math.abs(inviteScale(150) - 150 / 366)).toBeLessThan(1e-9);
  expect(inviteScale(0)).toBe(1);
  expect(inviteScale(undefined)).toBe(1);
});
