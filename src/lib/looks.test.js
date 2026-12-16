import {
  normalizeLook,
  cleanLine,
  darkroomFace,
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
} from "./looks";

// Dates are built from LOCAL parts so the tests hold in any timezone.
const sun20Dec7pm = new Date(2026, 11, 20, 19, 0).toISOString();
const fri11Dec = new Date(2026, 11, 11, 20, 30).toISOString();
const tonight840 = new Date(2026, 11, 16, 20, 40).toISOString();

test("unknown or empty looks fall back to Plain (null)", () => {
  expect(normalizeLook("darkroom")).toBe("darkroom");
  expect(normalizeLook(null)).toBe(null);
  expect(normalizeLook("")).toBe(null);
  expect(normalizeLook("magazine")).toBe(null); // not built yet
});

test("host lines are trimmed, capped, and empty means unset", () => {
  expect(cleanLine("  come for one,   stay for three ", TAGLINE_MAX)).toBe(
    "come for one, stay for three"
  );
  expect(cleanLine("   ", TAGLINE_MAX)).toBe(null);
  expect(cleanLine(null, CAPTION_MAX)).toBe(null);
  expect(cleanLine("x".repeat(200), CAPTION_MAX)).toHaveLength(CAPTION_MAX);
});

test("only a past night with no photos is the envelope", () => {
  expect(darkroomFace("past", 0)).toBe("envelope");
  expect(darkroomFace("past", 3)).toBe("paper");
  expect(darkroomFace("now", 0)).toBe("paper");
  expect(darkroomFace("coming_up", 0)).toBe("paper");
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
