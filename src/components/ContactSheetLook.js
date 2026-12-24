// CONTACT SHEET LOOK (Dec 21, Mark's inspo; design canvas row "Contact
// sheet · every state"). A printed contact sheet someone went over with a
// red marker: photos three across in black and white, a scribbled box
// around the pick, circles, hatching, zigzags, a loose hand-drawn line
// around the whole card. All of it is DISPLAY ONLY: the black and white is
// a CSS filter and the marks are drawn on top; tapping a photo opens the
// untouched original in the viewer.
//
// Plugged in through components/nightLooks.js. Styles: the cs- classes in
// styles.css. Pure rules (which photo is the pick, which mark goes where):
// lib/looks.js.
import { nightTense } from "../lib/checkins";
import { darkroomStamp, sheetEdge, sheetMarks, frameNo, inviteTitleSize } from "../lib/looks";
import { InvitePhoto } from "./InviteFrame";


// Every mark is one hand-drawn path in a box the size of a frame
// (112 x 140), stretched to whatever the frame really is.
const ON = {
  circle: ["M26 52 C26 22 92 18 94 54 C96 90 30 94 26 60 C24 30 88 26 90 56"],
  hatch: ["M6 134 L13 14 L21 134 L29 22 L37 132 L45 34 L52 128 L59 48"],
  under: ["M3 132 C36 126 72 137 108 129"],
  rays: ["M76 12 L108 3 M82 26 L110 20 M86 40 L110 38 M84 118 L110 122 M88 130 L108 136"],
  arrow: ["M84 58 L93 69 L100 56"],
};
const GAP = {
  dash: "M7 6 L8 134",
  slash: "M2 132 L9 10 M8 134 L13 20",
  zig: "M2 6 L12 13 L2 20 L12 27 L2 34 L12 41 L2 48 L12 55 L2 62 L12 69 L2 76 L12 83 L2 90 L12 97 L2 104 L12 111 L2 118 L12 125 L4 132",
};

function Underline({ className = "" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 230 16"
      preserveAspectRatio="none"
      className={`block h-4 w-[230px] max-w-full ${className}`}
    >
      <path className="cs-ink" d="M4 8 C50 2 120 12 200 5 M14 13 C70 8 150 14 224 9" />
    </svg>
  );
}

// A date (or anything short) circled in marker.
function Circled({ children, className = "" }) {
  return (
    <span className={`relative inline-block px-3 py-1 ${className}`}>
      <span className="cs-mono text-[12px] font-bold tracking-[0.06em] text-[#111]">
        {children}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 170 34"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -inset-x-1 -inset-y-[3px] h-[calc(100%+6px)] w-[calc(100%+8px)]"
      >
        <path
          className="cs-ink"
          style={{ strokeWidth: 2 }}
          d="M10 18 C8 4 150 0 162 14 C172 28 30 36 12 26 C0 16 60 3 158 8"
        />
      </svg>
    </span>
  );
}

function OnNow({ className = "" }) {
  return (
    <span
      className={`cs-scr shrink-0 rotate-[5deg] border-2 border-[#c2183f] px-2 text-[21px] leading-[1.15] text-[#c2183f] ${className}`}
    >
      ON NOW
    </span>
  );
}

// The card's shell: a loose marker line around the whole card, two passes.
export function SheetShell() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="cs-frame"
    >
      <path
        className="cs-ink"
        d="M8 1.2 C30 0.8 70 1.5 92 1 C97 1 98.2 2 98 4.5 C98.6 30 97.6 70 98.2 95.5 C98.2 98.2 96.5 99 92 98.9 C70 99.3 30 98.6 8 99 C3 99 1.8 98 2 95.5 C1.4 70 2.4 30 1.8 4.5 C1.8 1.6 3.5 1 9.5 1.4"
      />
      <path
        className="cs-ink"
        style={{ strokeWidth: 1.6 }}
        d="M11 1.8 C40 1.5 60 1 89 1.7 M97.5 7 C97.2 40 98.4 60 97.4 93 M89 98.4 C60 98.1 40 97.7 11 98.3 M2.5 93 C2.8 60 1.6 40 2.6 7"
      />
    </svg>
  );
}

// The header: a small typewriter line, the headline in red marker (the
// same title: the owner taps it to edit), the place in typewriter, the
// line under it in black handwriting (host's tagline, else the first
// comment), and the date circled while the night is still coming up.
export function SheetMasthead({
  tense,
  ts,
  kicker,
  stamp,
  title,
  canEdit,
  onEdit,
  placeLine,
  onOpenPlace,
  line,
  rating,
}) {
  const live = tense === "now";
  const edge = live ? kicker : sheetEdge(tense, ts);
  const len = String(title || "").length;
  const size = len > 26 ? 38 : len > 14 ? 48 : 60;
  return (
    <div className="relative">
      <div className="flex min-h-[22px] items-center gap-2">
        {edge && (
          <span className="cs-mono text-[9.5px] uppercase tracking-[0.1em] text-[#5c5c58]">
            {edge}
          </span>
        )}
        {live && <OnNow className="ml-auto mr-1" />}
      </div>
      <button
        type="button"
        disabled={!canEdit}
        onClick={onEdit}
        className="cs-scr mt-2 block w-full origin-left -rotate-[3deg] text-left leading-[0.95] text-[#c2183f] break-words"
        style={{ fontSize: size }}
      >
        {title}
      </button>
      <Underline className="-mt-1" />
      {placeLine &&
        (onOpenPlace ? (
          <button
            type="button"
            onClick={onOpenPlace}
            className="cs-mono mt-1.5 block text-left text-[10.5px] tracking-[0.08em] text-[#111] underline decoration-black/30 underline-offset-[3px]"
          >
            {placeLine}
          </button>
        ) : (
          <p className="cs-mono mt-1.5 text-[10.5px] tracking-[0.08em] text-[#111]">
            {placeLine}
          </p>
        ))}
      {line && (
        <p className="cs-scr -mr-8 mt-1 line-clamp-2 text-[21px] leading-[1.05] text-[#111]">
          {line}
        </p>
      )}
      {tense === "coming_up" && stamp?.text && (
        <Circled className="mt-2.5">{stamp.text}</Circled>
      )}
      {rating != null && (
        <span className="block text-sm font-semibold text-[#f4a820]">★ {rating}</span>
      )}
    </div>
  );
}

// "Add photos" on a card with none yet: three empty frames and the button.
export function SheetAddRow({ tense, onAdd }) {
  return (
    <div>
      <div className="relative grid grid-cols-3 gap-[5px]" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="relative block h-[78px] border-[1.5px] border-dashed border-[#9a9a94]"
          >
            <span className="cs-mono absolute bottom-[3px] left-[5px] text-[8px] font-bold text-[#5c5c58]">
              {frameNo(i)}
            </span>
            {i === 1 && (
              <svg viewBox="0 0 104 78" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                <path className="cs-ink" d="M14 10 L92 68 M90 8 L16 70" />
              </svg>
            )}
            {i === 2 && (
              <svg viewBox="0 0 104 78" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                <path
                  className="cs-ink"
                  style={{ strokeWidth: 1.9 }}
                  d="M12 60 L22 14 L32 62 L42 18 L52 64 L62 22 L72 62 L82 28 L92 58"
                />
              </svg>
            )}
          </span>
        ))}
      </div>
      <div className="mt-3.5 flex items-center gap-3">
        <button
          type="button"
          onClick={onAdd}
          className="cs-mono h-11 shrink-0 rounded-[10px] bg-[#111] px-4 text-[11px] font-bold tracking-wide text-white active:scale-95 transition"
        >
          + ADD PHOTOS
        </button>
        <span className="cs-scr -rotate-[3deg] text-[22px] leading-none text-[#c2183f]">
          {tense === "past" ? "nobody shot a thing" : "roll's empty"}
        </span>
      </div>
    </div>
  );
}

function Frame({ it, i, seed, isPick, onOpen }) {
  const marks = sheetMarks(i, seed);
  if (it.kind === "pending") {
    const p = it.pending;
    return (
      <div className="relative aspect-[4/5] border-[1.5px] border-dashed border-[#5c5c58]">
        {p.preview && (
          <img src={p.preview} alt="" className="cs-bw absolute inset-0 h-full w-full object-cover opacity-25" />
        )}
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
          <span className="cs-scr text-[30px] leading-none text-[#c2183f]">
            {p.progress != null ? `${p.progress}%` : "…"}
          </span>
          <span className="cs-mono text-[8.5px] font-bold tracking-[0.08em] text-[#5c5c58]">
            DEVELOPING
          </span>
        </span>
      </div>
    );
  }
  const p = it.photo;
  const on = isPick ? null : ON[marks.on];
  return (
    <div className="relative aspect-[4/5]" style={isPick ? { zIndex: 1 } : undefined}>
      <button
        type="button"
        onClick={() => onOpen?.(p)}
        aria-label={p.caption ? `Photo ${frameNo(i)}: ${p.caption}` : `Photo ${frameNo(i)}`}
        className="absolute inset-0 block overflow-hidden bg-[#d9d9d4] active:opacity-90 transition"
      >
        <img
          src={p.url}
          alt=""
          loading="lazy"
          decoding="async"
          className="cs-bw absolute inset-0 h-full w-full object-cover"
        />
        {p.kind === "video" && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-sm text-white">
              ▶
            </span>
          </span>
        )}
        {!p.caption && (
          <span
            className="cs-mono absolute bottom-[3px] left-1 text-[8px] font-bold text-white"
            style={{ textShadow: "0 0 3px rgba(0,0,0,0.9)" }}
          >
            {frameNo(i)}
          </span>
        )}
      </button>
      {(on || marks.on === "arrow") && !isPick && (
        <svg
          aria-hidden="true"
          viewBox="0 0 112 140"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {marks.on === "arrow" && (
            <path className="cs-ink" strokeDasharray="8 7" d="M22 74 C20 34 84 26 92 66" />
          )}
          {on && on.map((d) => <path key={d} className="cs-ink" style={{ strokeWidth: 1.9 }} d={d} />)}
        </svg>
      )}
      {isPick && (
        <svg
          aria-hidden="true"
          viewBox="0 0 118 146"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -inset-[3px] h-[calc(100%+6px)] w-[calc(100%+6px)] overflow-visible"
        >
          <path
            className="cs-ink"
            d="M2 3 L117 1 L115 145 L3 144 L1 1 M0 6 L118 4 L113 142 L5 147 L1 3"
          />
        </svg>
      )}
      {marks.gap && (
        <svg
          aria-hidden="true"
          viewBox="0 0 14 140"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -right-[7px] bottom-0 top-0 z-[1] h-full w-[14px] overflow-visible"
        >
          <path
            className="cs-ink"
            style={{ strokeWidth: 1.9 }}
            strokeDasharray={marks.gap === "dash" ? "9 8" : undefined}
            d={GAP[marks.gap]}
          />
        </svg>
      )}
      {p.caption && (
        <span className="pointer-events-none absolute bottom-1.5 left-1 right-1 z-[1]">
          <span className="cs-scr cs-paper inline-block max-w-full -rotate-[3deg] px-1.5 pt-0.5 text-[17px] leading-[1.05] text-[#c2183f] break-words">
            {p.caption}
          </span>
        </span>
      )}
    </div>
  );
}

// THE SHEET: every photo, three across, as you scroll. Plain CSS grid, so
// nothing is measured and nothing overlaps (marks only sit on top and
// never take taps). Takes the gallery props from the card; `pick` is the
// index of the photo that gets the red box.
export function ContactSheet({ photos, pending = [], seed = "", pick = -1, onOpen }) {
  const items = [
    ...photos.map((p) => ({ kind: "photo", key: p.id, photo: p })),
    ...pending.map((p) => ({ kind: "pending", key: p.key, pending: p })),
  ];
  return (
    <div className="pt-2.5">
      <div className="grid grid-cols-3 gap-px">
        {items.map((it, i) => (
          <Frame
            key={it.key}
            it={it}
            i={i}
            seed={seed}
            isPick={it.kind === "photo" && i === pick}
            onOpen={onOpen}
          />
        ))}
      </div>
      {photos.length > 0 && (
        <p className="cs-mono mt-3.5 px-2 text-[9.5px] tracking-[0.1em] text-[#5c5c58]">
          END OF SHEET · {photos.length} FRAME{photos.length === 1 ? "" : "S"}
        </p>
      )}
    </div>
  );
}

// CONTACT SHEET'S INVITE (Dec 24; canvas row "Invites"). With no photo: the
// roll isn't shot yet, three empty frames, the date circled. With the
// host's photo: it runs edge to edge in black and white (a display
// filter) and every word sits on its own paper tag, so it reads over any
// picture. A red pen line runs round the edge, except on a Contact sheet
// card, which already has one (`bare`; Mark, Dec 24). Laid out at
// 366 x 512 inside InviteFrame; bottom right stays free of words for the
// picker's pencil. No Flanit mark.
function PenLine() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
      <path
        className="cs-ink"
        d="M8 1.6 C30 1.1 70 2 92 1.4 C97 1.4 98.2 2.4 98 5 C98.6 30 97.6 70 98.2 95 C98.2 97.8 96.5 98.6 92 98.5 C70 99 30 98.2 8 98.6 C3 98.6 1.8 97.6 2 95 C1.4 70 2.4 30 1.8 5 C1.8 2 3.5 1.4 9.5 1.8"
      />
      <path
        className="cs-ink"
        style={{ strokeWidth: 1.6 }}
        d="M11 2.4 C40 2 60 1.4 89 2.2 M97.4 8 C97.1 40 98.3 60 97.3 92 M89 98 C60 97.6 40 97.2 11 97.9 M2.6 92 C2.9 60 1.7 40 2.7 8"
      />
    </svg>
  );
}

export function SheetInvite({ words, photo, bare = false }) {
  const size = inviteTitleSize(words.title, photo ? [68, 48, 36] : [82, 58, 44]);
  if (photo) {
    const tag = "cs-paper inline-block";
    return (
      <>
        <InvitePhoto src={photo} className="cs-bw" />
        <svg aria-hidden="true" viewBox="0 0 366 512" className="absolute inset-0 h-full w-full">
          <path className="cs-ink" d="M196 96 C196 52 300 46 304 98 C308 150 204 158 196 108 C192 62 292 56 298 100" />
          <path className="cs-ink" style={{ strokeWidth: 1.9 }} d="M318 276 L350 266 M324 290 L352 284 M328 304 L352 302" />
        </svg>
        <span className={`cs-mono ${tag} absolute text-[#111]`} style={{ left: 18, top: 18, padding: "3px 8px", fontSize: 9.5, letterSpacing: "0.1em" }}>
          SHEET 01 · YOU'RE INVITED
        </span>
        <div className="absolute flex flex-col items-start" style={{ left: 18, right: 18, bottom: 20 }}>
          <span
            className={`cs-scr ${tag} break-words text-[#c2183f]`}
            style={{ maxWidth: 320, padding: "4px 12px 0", fontSize: size, lineHeight: 0.98, transform: "rotate(-3deg)", transformOrigin: "left center" }}
          >
            {words.title}
          </span>
          {words.dateLine && (
            <span className={tag} style={{ marginTop: 20, padding: "3px 2px" }}>
              <Circled>{words.dateLine}</Circled>
            </span>
          )}
          {words.place && (
            <span className={`cs-mono ${tag} uppercase text-[#111]`} style={{ marginTop: 8, maxWidth: 250, padding: "3px 8px", fontSize: 10.5, letterSpacing: "0.08em" }}>
              {words.place}
            </span>
          )}
          {words.host && (
            <span className={`cs-scr ${tag} text-[#111]`} style={{ marginTop: 6, padding: "1px 8px 0", fontSize: 21, lineHeight: 1.1 }}>
              from {words.host}
            </span>
          )}
        </div>
        {!bare && <PenLine />}
      </>
    );
  }
  return (
    <>
      <span className="cs-paper absolute inset-0" />
      <div className="absolute flex flex-col items-start" style={{ left: 22, right: 22, top: 22 }}>
        <span className="cs-mono text-[#5c5c58]" style={{ fontSize: 9.5, letterSpacing: "0.1em" }}>
          SHEET 01 · NOT SHOT YET
        </span>
        <p
          className="cs-scr break-words text-[#c2183f]"
          style={{ margin: "14px 0 0", fontSize: size, lineHeight: 0.95, transform: "rotate(-3deg)", transformOrigin: "left center", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          {words.title}
        </p>
        <Underline className="-mt-1" />
      </div>
      <div className="absolute flex flex-col items-start" style={{ left: 22, right: 22, bottom: 30 }}>
        <div className="relative grid w-full grid-cols-3" style={{ gap: 5 }}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="relative block border-[1.5px] border-dashed border-[#9a9a94]" style={{ height: 112 }}>
              <span className="cs-mono absolute font-bold text-[#5c5c58]" style={{ left: 5, bottom: 3, fontSize: 8 }}>
                {frameNo(i)}
              </span>
              {i === 1 && (
                <svg viewBox="0 0 104 112" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path className="cs-ink" d="M14 12 L92 100 M90 10 L16 102" />
                </svg>
              )}
              {i === 2 && (
                <svg viewBox="0 0 104 112" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path className="cs-ink" style={{ strokeWidth: 1.9 }} d="M12 90 L22 18 L32 92 L42 22 L52 94 L62 28 L72 92 L82 36 L92 86" />
                </svg>
              )}
            </span>
          ))}
        </div>
        {words.dateLine && <Circled className="mt-5">{words.dateLine}</Circled>}
        {words.place && (
          <span className="cs-mono uppercase line-clamp-2 text-[#111]" style={{ marginTop: 14, marginLeft: 2, maxWidth: 250, fontSize: 10.5, letterSpacing: "0.08em" }}>
            {words.place}
          </span>
        )}
        <p className="cs-scr text-[#111]" style={{ margin: "8px 0 0 2px", maxWidth: 240, fontSize: 27, lineHeight: 1.05 }}>
          you're invited.
          {words.host && (
            <>
              <br />
              from {words.host}
            </>
          )}
        </p>
      </div>
      {!bare && <PenLine />}
    </>
  );
}

// The little picture on the Look picker's tile (cog → Look).
export function SheetPreview({ title }) {
  return (
    <span className="cs-paper relative block h-24 overflow-hidden rounded-lg border border-[#dcdcd6]">
      <span className="cs-scr absolute left-2 right-1 top-1 -rotate-[3deg] truncate text-[22px] leading-tight text-[#c2183f]">
        {title}
      </span>
      <span className="absolute bottom-2 left-2 right-2 grid grid-cols-3 gap-px">
        <span className="h-11 bg-[#8c8c88]" />
        <span className="h-11 bg-[#3b3b39]" />
        <span className="h-11 bg-[#b4b4af]" />
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 150 96"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path className="cs-ink" style={{ strokeWidth: 2 }} d="M52 42 L100 41 L99 91 L53 90 L51 41" />
        <path className="cs-ink" style={{ strokeWidth: 1.6 }} d="M108 84 L114 50 L120 84 L126 52 L132 82 L138 56" />
      </svg>
    </span>
  );
}

// ── profile tiles (ProfileNights) ───────────────────────────────────────

const TILE =
  "cs-paper relative block w-full overflow-hidden rounded-[18px] border border-[#dcdcd6] px-3.5 pb-3.5 pt-3 text-left active:scale-[0.99] transition";

function TileHead({ edge, title, live }) {
  return (
    <>
      <span className="flex min-h-[18px] items-center">
        <span className="cs-mono text-[9px] uppercase tracking-[0.1em] text-[#5c5c58]">{edge}</span>
        {live && <OnNow className="ml-auto text-[18px]" />}
      </span>
      <span className="cs-scr mt-2 block origin-left -rotate-2 text-[40px] leading-[0.92] text-[#c2183f] break-words">
        {title}
      </span>
      <Underline className="-mt-1 w-[170px]" />
    </>
  );
}

// A night that's on now or been, in the profile list.
export function SheetTile({ n, onOpen }) {
  const tense = nightTense(n.created_at);
  const live = tense === "now";
  const title = n.label || n.venue?.name || "Somewhere";
  const place = n.label && n.venue?.name ? n.venue.name : "";
  const whose =
    n.ownerName && n.ownerName !== "You" && n.isOthers ? `${n.ownerName}'s` : "";
  const pv = (n.previews || []).slice(0, 3);
  const extra = n.photoCount - pv.length;
  const stamp = darkroomStamp(tense, n.created_at).text;
  return (
    <button type="button" onClick={onOpen} className={TILE}>
      <TileHead edge={live ? "" : stamp} title={title} live={live} />
      {(place || whose) && (
        <span className="cs-mono mt-1.5 block text-[10px] uppercase tracking-[0.08em] text-[#111]">
          {[place, whose].filter(Boolean).join(" · ")}
        </span>
      )}
      {n.tagline && (
        <span className="cs-scr mt-0.5 block text-[20px] leading-[1.05] text-[#111] line-clamp-2">
          {n.tagline}
        </span>
      )}
      {pv.length > 0 && (
        <span className="relative mt-3 grid grid-cols-3 gap-px">
          {pv.map((p, i) => (
            <span key={p.id} className="relative block h-[120px]">
              <img
                src={p.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="cs-bw absolute inset-0 h-full w-full object-cover"
              />
              {extra > 0 && i === pv.length - 1 && (
                <span className="absolute inset-0 flex items-center justify-center bg-[#eeeeeb]/70">
                  <span className="cs-scr text-[36px] leading-none text-[#c2183f]">+{extra}</span>
                </span>
              )}
              {i === 0 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 118 146"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute -inset-[3px] h-[calc(100%+6px)] w-[calc(100%+6px)] overflow-visible"
                >
                  <path className="cs-ink" d="M2 3 L117 1 L115 145 L3 144 L1 1 M0 6 L118 4 L113 142 L5 147 L1 3" />
                </svg>
              )}
              {i === 1 && !(extra > 0 && pv.length === 2) && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 112 140"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <path className="cs-ink" style={{ strokeWidth: 1.9 }} d={ON.hatch[0]} />
                </svg>
              )}
            </span>
          ))}
        </span>
      )}
      {n.photoCount > 0 && (
        <span className="cs-mono mt-2.5 block text-[9.5px] tracking-[0.08em] text-[#5c5c58]">
          {n.photoCount} FRAME{n.photoCount === 1 ? "" : "S"}
        </span>
      )}
    </button>
  );
}

// Coming up, on a profile.
export function SheetComingTile({ n, onOpen }) {
  const title = n.label || n.venue?.name || "Somewhere";
  const stamp = darkroomStamp("coming_up", n.created_at).text;
  return (
    <button type="button" onClick={onOpen} className={TILE}>
      <TileHead edge={n.invited ? "You're invited" : "Sheet · not shot yet"} title={title} />
      {n.label && n.venue?.name && (
        <span className="cs-mono mt-1.5 block text-[10px] uppercase tracking-[0.08em] text-[#111]">
          {n.venue.name}
        </span>
      )}
      {stamp && <Circled className="mt-2">{stamp}</Circled>}
    </button>
  );
}

