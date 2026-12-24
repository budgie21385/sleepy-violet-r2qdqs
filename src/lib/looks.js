// NIGHT LOOKS (Dec 16, Mark). A look is how a night shows. The host picks
// it behind the cog, in any tense; nothing opens differently (same check-in
// card, same Activity row), only the inside of the card changes. Photos are
// never altered: the look is how they're framed.
//
// Stored on the night's ROOT check-in (activities.look / .tagline, see
// sql/2026-12-16_night-looks.sql). NULL = Plain, today's card.

export const LOOKS = ["darkroom", "magazine", "sheet"];
// What the picker and the toast call each look. A new look adds a line here,
// a parts file, and an entry in components/nightLooks.js.
export const LOOK_INFO = {
  darkroom: { name: "Darkroom", sub: "prints, marker, tape" },
  magazine: { name: "Magazine", sub: "serif, spread, pull quote" },
  sheet: { name: "Contact sheet", sub: "black and white, red marker" },
};
export const QUOTE_MAX = 90;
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
  // 23514 = a check constraint said no. For the look column that means the
  // list of allowed looks is older than the app (a new look's SQL hasn't
  // run yet, e.g. sql/2026-12-17_look-magazine.sql).
  if (error.code === "23514" && /activities_look_check/i.test(error.message || "")) return true;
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
  // A hatch must stay behind the prints. When the last block is only part
  // filled, its hatch could land below the last print and sit on top of
  // whatever follows the collage (Dec 17: it covered the first comment once
  // every photo showed). Pull any such hatch back up inside the collage.
  crayons.forEach((c) => {
    if (c.y + c.h > height) c.y = Math.max(0, Math.round(height - c.h));
  });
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

// ── MAGAZINE (Dec 17, Mark). Serif masthead, the first photo as the cover,
// a pull quote, photos in straight rows. Display only, like Darkroom.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// "Ben's 30th" → { head: "Ben's", tail: "30th" }: the last word is set in
// italic. One word stays straight (tail is empty).
export function splitHeadline(title) {
  const t = String(title ?? "").replace(/\s+/g, " ").trim();
  const i = t.lastIndexOf(" ");
  if (i < 0) return { head: t, tail: "" };
  return { head: t.slice(0, i), tail: t.slice(i + 1) };
}

// The small line above the headline for a night that isn't on right now:
//   coming_up → "Coming up"     past → "The December issue"
// (A live night shows who's there instead; the card passes that in.)
export function magazineKicker(tense, ts) {
  if (tense === "coming_up") return "Coming up";
  if (tense === "now") return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return `The ${MONTHS[d.getMonth()]} issue`;
}

// The right-hand end of the ruled line under the headline:
//   coming_up → "SUN 20 DEC · 7PM"   now → "SINCE 8:40PM"   past → "11.12.26"
export function magazineDateline(tense, ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  if (tense === "now") return `SINCE ${clockLabel(d)}`;
  return darkroomStamp(tense, ts).text;
}

// The pull quote picks itself (Mark, Dec 17): the comment friends reacted
// to most; a tie goes to the earlier one; with no reactions at all, the
// first comment. Never the comment already used as the line under the
// headline (skipId), never one too long to set big. Null = no quote.
// comments: [{ id, body, user_id }] oldest first. reactions: raw rows.
export function pickPullQuote(comments, reactions, skipId) {
  const ok = (comments || []).filter((c) => {
    const b = String(c?.body ?? "").replace(/\s+/g, " ").trim();
    return c && c.id !== skipId && b.length >= 3 && b.length <= QUOTE_MAX;
  });
  if (ok.length === 0) return null;
  const counts = {};
  (reactions || []).forEach((r) => {
    if (r && r.comment_id != null) counts[r.comment_id] = (counts[r.comment_id] || 0) + 1;
  });
  let best = ok[0];
  ok.forEach((c) => {
    if ((counts[c.id] || 0) > (counts[best.id] || 0)) best = c;
  });
  return best;
}

// The rows under the cover. n = how many tiles follow the cover photo
// (photos, the "+N more" tile, uploads in progress). Rows repeat
// split (1 tall + 2) → trio → wide → pair; a short tail becomes one wide
// tile or a pair. Returns [{ type, idx: [...], mirror }]: every tile once,
// in order, nothing overlapping.
const MAG_ROWS = [
  ["split", 3],
  ["trio", 3],
  ["wide", 1],
  ["pair", 2],
];
export function magazineRows(n) {
  const rows = [];
  let i = 0;
  let step = 0;
  let splits = 0;
  const total = Math.max(0, Math.floor(n || 0));
  while (i < total) {
    const left = total - i;
    let [type, size] = MAG_ROWS[step % MAG_ROWS.length];
    if (left < size) [type, size] = left === 1 ? ["wide", 1] : ["pair", 2];
    const row = { type, idx: [], mirror: false };
    for (let k = 0; k < size; k++) row.idx.push(i + k);
    if (type === "split") {
      row.mirror = splits % 2 === 1;
      splits++;
    }
    rows.push(row);
    i += size;
    step++;
  }
  return rows;
}

// ── CONTACT SHEET (Dec 21, Mark's inspo). A printed contact sheet someone
// went over with a red marker: photos three across in black and white
// (display only), red marks drawn on top by rule.

// Which photo gets the scribbled red box ("the pick"). The photo friends
// reacted to most; a tie goes to the earlier one. Nobody reacted: the
// first photo with a caption, else the fifth frame (the middle of the
// first block), else the last one there is. -1 = no photos.
// photos: [{ id, caption }] in sheet order. reactions: raw rows.
export function sheetPick(photos, reactions) {
  const list = photos || [];
  if (list.length === 0) return -1;
  const counts = {};
  (reactions || []).forEach((r) => {
    if (r && r.photo_id != null) counts[r.photo_id] = (counts[r.photo_id] || 0) + 1;
  });
  let best = -1;
  list.forEach((p, i) => {
    const n = counts[p.id] || 0;
    if (n > 0 && (best < 0 || n > (counts[list[best].id] || 0))) best = i;
  });
  if (best >= 0) return best;
  const cap = list.findIndex((p) => p && p.caption);
  if (cap >= 0) return cap;
  return Math.min(4, list.length - 1);
}

// The marker marks, by rule. Frames run in blocks of nine (three rows of
// three); each spot in a block has its mark, and the night's seed shifts
// where the block starts so two sheets don't match. Returns the marks for
// frame i: "on" is drawn over the photo, "gap" in the gutter to its right
// (never on the right-hand column, which has no gutter).
const SHEET_ON = ["", "", "circle", "hatch", "", "", "under", "arrow", "rays"];
const SHEET_GAP = ["dash", "slash", "", "", "", "", "", "zig", ""];
export function sheetMarks(i, seed) {
  const shift = Math.floor(seededRandom(`${seed}:sheet`)() * 3) * 3; // 0, 3 or 6: whole rows
  const k = (((i + shift) % 9) + 9) % 9;
  const col = ((i % 3) + 3) % 3;
  return { on: SHEET_ON[k], gap: col === 2 ? "" : SHEET_GAP[k] };
}

// "01", "02" ... the frame number printed on each photo.
export function frameNo(i) {
  return String(i + 1).padStart(2, "0");
}

// The small typewriter line above the headline (a live night shows who's
// there instead; the card passes that in):
//   coming_up → "SHEET · NOT SHOT YET"    past → "SHEET · 20.12.26"
export function sheetEdge(tense, ts) {
  if (tense === "now") return "";
  if (tense === "coming_up") return "SHEET · NOT SHOT YET";
  const t = darkroomStamp("past", ts).text;
  return t ? `SHEET · ${t}` : "SHEET";
}

// ── INVITES (Dec 24, brief docs/briefs/2026-12-22_every-look-gets-an-invite.md).
// Each look draws an invite from what the plan already knows; this turns
// the plan into the words every design uses, so no design does its own
// date maths. Nothing is stored.
//   name    the plan's name (may be empty: the first place is the headline)
//   places  place names in order (one, or several stops)
//   ts      the start time
//   host    the host's name (only the first name is used)
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function inviteWords({ name, places, ts, host } = {}) {
  const list = (places || []).map((p) => String(p ?? "").trim()).filter(Boolean);
  const named = String(name ?? "").replace(/\s+/g, " ").trim();
  const title = named || list[0] || "You're invited";
  // With no name the first place is already the headline, so the place
  // line only carries the stops after it.
  const rest = named ? list : list.slice(1);
  const place = rest.join(" → ");
  const d = new Date(ts);
  const ok = !Number.isNaN(d.getTime());
  const clock = ok ? clockLabel(d) : ""; // "7PM", "8:40PM"
  const mon = ok ? MONTHS[d.getMonth()] : "";
  return {
    title,
    place: named || !place ? place : `then ${place}`,
    host: String(host ?? "").trim().split(/\s+/)[0] || "",
    dateLine: ok ? darkroomStamp("coming_up", ts).text : "", // "SUN 20 DEC · 7PM"
    dateSoft: ok
      ? `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${mon.slice(0, 3)} · ${clock.toLowerCase()}`
      : "", // "Sun 20 Dec · 7pm"
    day: ok ? String(d.getDate()) : "",
    month: mon,
    mon: mon.slice(0, 3).toUpperCase(),
    weekday: ok ? DAYS_LONG[d.getDay()] : "",
    time: clock.toLowerCase(),
  };
}

// A headline's size for its length: sizes = [short, medium, long] in px at
// the invite's base width (366). Long names ("Renasha and Dom's engagement
// drinks") step down so they wrap inside the design instead of breaking it.
export function inviteTitleSize(title, sizes) {
  const n = String(title ?? "").length;
  if (n <= 12) return sizes[0];
  if (n <= 22) return sizes[1];
  return sizes[2];
}

// The invite is drawn at 366 x 512 and scaled to whatever width it's
// given (card cover, the invite page, a 150px picker tile, a 44px thumb).
export const INVITE_BASE_W = 366;
export const INVITE_BASE_H = 512.4; // 5 x 7
export function inviteScale(width) {
  const w = Number(width);
  return Number.isFinite(w) && w > 0 ? w / INVITE_BASE_W : 1;
}
