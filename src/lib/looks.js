// NIGHT LOOKS (Dec 16, Mark). A look is how a night shows. The host picks
// it behind the cog, in any tense; nothing opens differently (same check-in
// card, same Activity row), only the inside of the card changes. Photos are
// never altered: the look is how they're framed.
//
// Stored on the night's ROOT check-in (activities.look / .tagline, see
// sql/2026-12-16_night-looks.sql). NULL = Plain, today's card.

export const LOOKS = ["darkroom"];
export const TAGLINE_MAX = 120;
export const CAPTION_MAX = 60;

export function normalizeLook(v) {
  return LOOKS.includes(v) ? v : null;
}

// Trim + cap a host-written line. Empty → null (the column's "unset").
export function cleanLine(s, max) {
  const t = String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return t || null;
}

// Darkroom has two faces: "paper" (cream sheet, photos as prints) and
// "envelope" (a PAST night with no photos yet: the photo-lab envelope,
// PRINTS 0, "develop the roll any time").
export function darkroomFace(tense, photoCount) {
  return tense === "past" && !photoCount ? "envelope" : "paper";
}

const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MO = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const pad = (n) => String(n).padStart(2, "0");

// "7PM", "8:40PM" — device-local, like the rest of the card.
export function clockLabel(d) {
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ""}${h < 12 ? "AM" : "PM"}`;
}

// What the stamp / tape on the card says, by tense:
//   now        → red "ON NOW" stamp, and "SINCE 8:40PM" on the place line
//   coming_up  → pink tape "SAT 20 DEC · 7PM"
//   past       → pink tape "11.12.26"
export function darkroomStamp(tense, ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return { kind: "none", text: "" };
  if (tense === "now") return { kind: "stamp", text: "ON NOW" };
  if (tense === "coming_up") {
    return {
      kind: "tape",
      text: `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]} · ${clockLabel(d)}`,
    };
  }
  return {
    kind: "tape",
    text: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${pad(d.getFullYear() % 100)}`,
  };
}

// The mono line under the headline: PLACE (→ PLACE) · SINCE 8:40PM on a live
// night. Upper-cased; the card's own date line carries the rest.
export function darkroomPlaceLine(placeNames, tense, ts) {
  const places = (placeNames || []).filter(Boolean).join(" → ").toUpperCase();
  if (tense !== "now") return places;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return places;
  const since = `SINCE ${clockLabel(d)}`;
  return places ? `${places} · ${since}` : since;
}

// Prints sit slightly crooked; deterministic so a re-render doesn't shuffle.
const TILTS = [-3, 2, -1.5, 3, -2.5, 1.5, -2, 2.5, -1];
export function printTilt(i) {
  return TILTS[((i % TILTS.length) + TILTS.length) % TILTS.length];
}

// True when Supabase says the looks columns / caption function don't exist
// yet, i.e. sql/2026-12-16_night-looks.sql hasn't been run. PostgREST:
// PGRST204 = unknown column, PGRST202 = unknown function; Postgres 42703 =
// undefined column, 42883 = undefined function.
export function needsLooksSql(error) {
  if (!error) return false;
  if (["PGRST204", "PGRST202", "42703", "42883"].includes(error.code)) return true;
  return /\b(look|tagline|caption|set_photo_caption)\b/i.test(error.message || "") &&
    /(could not find|does not exist|schema cache)/i.test(error.message || "");
}
