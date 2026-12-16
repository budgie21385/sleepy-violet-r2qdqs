import {
  normalizeLook,
  cleanLine,
  darkroomFace,
  clockLabel,
  darkroomStamp,
  darkroomPlaceLine,
  printTilt,
  needsLooksSql,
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
