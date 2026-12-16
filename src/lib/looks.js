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

// ── DARKROOM COLLAGE (Dec 17, Mark picked option 6 "scrapbook" + his
// reference: tightly packed prints, mixed sizes, B&W with light leaks,
// tape, crayon, captions scrawled across the photos). Everything is
// seeded, so the same night always lays out the same way.

// Small, fast seeded random (mulberry32 over a string hash).
export function seededRandom(seed) {
  let h = 1779033703 ^ String(seed).length;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Collage blocks, as fractions of the gallery width: [x, y, w, h] per print
// and the block's height. Mixed sizes that just overlap their neighbours.
const BLOCKS = [
  {
    h: 1.15,
    slots: [
      [0, 0, 0.6, 0.64],
      [0.585, 0.03, 0.415, 0.37],
      [0.52, 0.39, 0.48, 0.41],
      [0.015, 0.62, 0.45, 0.5],
      [0.45, 0.78, 0.55, 0.4],
    ],
  },
  {
    h: 0.93,
    slots: [
      [0, 0, 0.47, 0.5],
      [0.45, 0.025, 0.55, 0.43],
      [0.025, 0.47, 0.53, 0.45],
      [0.54, 0.43, 0.46, 0.52],
    ],
  },
  {
    h: 0.88,
    slots: [
      [0, 0, 0.36, 0.44],
      [0.34, 0.03, 0.33, 0.4],
      [0.65, 0, 0.35, 0.46],
      [0.04, 0.42, 0.5, 0.46],
      [0.52, 0.44, 0.48, 0.44],
    ],
  },
];

// Lay out n prints across `width` px. Returns { prints, crayons, height }.
// prints[i] = { x, y, w, h, rot, pad, padBottom } (outer box, px).
// Later prints sit on top (z = order). Every print keeps its centre clear
// so it can always be tapped (see the test).
export function scrapbookLayout(n, width, seed) {
  const W = Math.max(200, width || 326);
  const r = seededRandom(`layout:${seed}`);
  const prints = [];
  const crayons = [];
  let top = 0;
  let b = 0;
  let height = 0;
  while (prints.length < n) {
    const block = BLOCKS[b % BLOCKS.length];
    const mirror = b % 2 === 1;
    const take = Math.min(block.slots.length, n - prints.length);
    for (let s = 0; s < take; s++) {
      const [fx, fy, fw, fh] = block.slots[s];
      const w = Math.round(fw * W);
      const h = Math.round(fh * W);
      let x = (mirror ? 1 - fx - fw : fx) * W + (r() - 0.5) * 0.03 * W;
      const y = top + fy * W + (r() - 0.5) * 0.025 * W;
      x = Math.max(-4, Math.min(W - w + 4, x));
      const rot = r() < 0.15 ? 0 : (r() - 0.5) * 7;
      const pad = Math.max(4, Math.min(9, Math.round(w * 0.035)));
      prints.push({
        x: Math.round(x),
        y: Math.round(Math.max(0, y)),
        w,
        h,
        rot: Math.round(rot * 10) / 10,
        pad,
        padBottom: Math.round(pad * 1.9),
      });
      height = Math.max(height, Math.max(0, y) + h);
    }
    if (r() < 0.75) {
      // A crayon hatch that peeks out from behind the prints.
      const cw = Math.round((0.18 + r() * 0.16) * W);
      const ch = Math.round((0.08 + r() * 0.08) * W);
      crayons.push({
        x: Math.round(r() < 0.5 ? -6 + r() * 0.1 * W : W - cw + 6 - r() * 0.1 * W),
        y: Math.round(top + (0.2 + r() * 0.6) * block.h * W),
        w: cw,
        h: ch,
        rot: Math.round((r() - 0.5) * 30),
        color: ["#f08a3c", "#e4572e", "#f6c945"][Math.floor(r() * 3)],
      });
    }
    top += block.h * W;
    b++;
  }
  return { prints, crayons, height: Math.ceil(height + 14) };
}

// Per-photo finishing touches, seeded by the photo's own id so they stay
// with the photo: light leak, tape, and where its caption is scrawled.
export function printDecor(id) {
  const r = seededRandom(`decor:${id}`);
  // Leaks toned down Dec 17 (Mark: "lens flare is too strong").
  const leak =
    r() < 0.45
      ? {
          x: Math.round(10 + r() * 80),
          y: Math.round(10 + r() * 80),
          size: Math.round(60 + r() * 35),
          opacity: Math.round((0.28 + r() * 0.17) * 100) / 100,
          tone: r() < 0.6 ? "pink" : "violet",
        }
      : null;
  const tape =
    r() < 0.35
      ? {
          spot: ["tl", "tr", "top"][Math.floor(r() * 3)],
          color: ["#ff8fb1", "#ffe27a", "#9fd3ff"][Math.floor(r() * 3)],
          rot: Math.round((r() - 0.5) * 60),
        }
      : null;
  const roll = r();
  const spot = roll < 0.3 ? "top" : roll < 0.5 ? "side" : roll < 0.75 ? "across" : "corner";
  const pen = r() < 0.35 && spot !== "across";
  const rot =
    spot === "side"
      ? Math.round((r() - 0.5) * 6)
      : spot === "across"
      ? Math.round((r() < 0.5 ? -1 : 1) * (4 + r() * 10))
      : Math.round((r() - 0.5) * 14);
  const left = Math.round(6 + r() * 22); // % from the left, for top/across
  return { leak, tape, caption: { spot, pen, rot, left } };
}
