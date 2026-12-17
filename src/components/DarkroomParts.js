// DARKROOM PARTS (Dec 17). Everything Darkroom-shaped that used to sit
// inline in CheckinThreadSheet.js and ProfileNights.js, moved here unchanged
// so looks plug in through components/nightLooks.js. The gallery itself is
// DarkroomCollage.js. Styles: the dr- classes in styles.css.
import { nightTense } from "../lib/checkins";
import { darkroomStamp, printTilt } from "../lib/looks";

// The card's shell: the red binder strip.
export function DarkroomShell() {
  return (
    <span className="dr-strip" aria-hidden="true">
      <span className="dr-strip-text">
        {"OPEN IN DARK ROOM ONLY · ".repeat(24)}
      </span>
    </span>
  );
}

// DARKROOM HEADER (Dec 16, Mark): stamp or tape by tense, the headline in
// marker (the same title: the owner taps it to edit), the place line in
// mono, the line under it in hand (host's tagline, else the first comment).
export function DarkroomMasthead({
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
  return (
    <div className="relative">
      {(kicker || stamp.kind !== "none") && (
        <div className="flex items-center gap-2">
          {kicker && (
            <span className="dr-marker text-[14px] leading-tight text-[#c8321f]">
              {kicker}
            </span>
          )}
          {stamp.kind === "stamp" && (
            <span className="dr-marker dr-stamp ml-auto mr-1 rotate-6 px-1.5 text-[12px] leading-snug">
              {stamp.text}
            </span>
          )}
          {stamp.kind === "tape" && (
            <span className="dr-mono dr-tape -rotate-3 px-2 py-0.5 text-[10px] font-bold">
              {stamp.text}
            </span>
          )}
        </div>
      )}
      <button
        type="button"
        disabled={!canEdit}
        onClick={onEdit}
        className="dr-marker mt-1 block w-full origin-left -rotate-2 text-left text-[34px] leading-[1.02] text-[#111] break-words"
      >
        {title}
      </button>
      {placeLine &&
        (onOpenPlace ? (
          <button
            type="button"
            onClick={onOpenPlace}
            className="dr-mono mt-1.5 block text-left text-[10.5px] tracking-[0.08em] text-[#4a4a4a] underline decoration-black/20 underline-offset-2"
          >
            {placeLine}
          </button>
        ) : (
          <p className="dr-mono mt-1.5 text-[10.5px] tracking-[0.08em] text-[#4a4a4a]">
            {placeLine}
          </p>
        ))}
      {line && (
        <p className="dr-hand mt-0.5 line-clamp-2 text-[20px] leading-tight text-[#3a3a3a]">
          {line}
        </p>
      )}
      {rating != null && (
        <span className="text-sm font-semibold text-[#f4a820]">
          ★ {rating}
        </span>
      )}
    </div>
  );
}

// "Add photos" on a card with none yet: the darkroom button. With no
// photos the card is just a slim version of the album (Dec 17).
export function DarkroomAddRow({ tense, onAdd }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onAdd}
        className="dr-mono h-11 shrink-0 rounded-[10px] bg-[#111] px-4 text-[11px] font-bold tracking-wide text-white active:scale-95 transition"
      >
        + ADD PHOTOS
      </button>
      {tense === "now" && (
        <span className="dr-hand text-[19px] text-[#6b665e]">
          developing...
        </span>
      )}
    </div>
  );
}

// The little picture on the Look picker's tile (cog → Look).
export function DarkroomPreview({ title }) {
  return (
    <span className="dr-paper relative block h-24 overflow-hidden rounded-lg">
      <span className="absolute inset-y-0 left-0 w-1.5 bg-[#d4462c]" />
      <span className="dr-marker absolute left-3.5 right-2 top-2 -rotate-3 truncate text-[17px] leading-tight text-[#111]">
        {title}
      </span>
      <span className="absolute left-4 top-10 -rotate-6 bg-white p-[3px] pb-2 shadow">
        <span className="block h-8 w-8 bg-neutral-400" />
      </span>
      <span className="absolute left-12 top-9 rotate-6 bg-white p-[3px] pb-2 shadow">
        <span className="block h-8 w-8 bg-neutral-500" />
      </span>
    </span>
  );
}

// ── profile tiles (ProfileNights) ───────────────────────────────────────

function Strip() {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 left-0 w-3"
      style={{
        background:
          "radial-gradient(circle, #f4f1ea 0 2.5px, transparent 3px) 50% 30px / 12px 120px repeat-y, #d4462c",
      }}
    />
  );
}

const MINI_SPOTS = [
  [0, 6, 132, 118, 0],
  [124, 0, 104, 92, 1],
  [200, 10, 96, 104, 2],
  [110, 88, 110, 80, 3],
];

export function DarkroomTile({ n, onOpen }) {
  const tense = nightTense(n.created_at);
  const stamp = darkroomStamp(tense, n.created_at);
  const place = n.venue?.name ? n.venue.name.toUpperCase() : "";
  return (
    <button
      type="button"
      onClick={onOpen}
      className="dr-paper relative block w-full overflow-hidden rounded-[18px] border border-[#e3dccf] py-3 pl-6 pr-4 text-left active:scale-[0.99] transition"
    >
      <Strip />
      <div className="flex items-start justify-between gap-2">
        <p className="dr-marker min-w-0 origin-left -rotate-2 text-[26px] leading-none text-[#111] break-words">
          {n.label || n.venue?.name || "Somewhere"}
        </p>
        {stamp.kind === "stamp" ? (
          <span className="dr-marker dr-stamp shrink-0 rotate-6 px-1.5 text-[11px] leading-snug">
            ON NOW
          </span>
        ) : stamp.kind === "tape" ? (
          <span className="dr-mono dr-tape shrink-0 rotate-3 px-1.5 py-0.5 text-[10px] font-bold">
            {stamp.text}
          </span>
        ) : null}
      </div>
      {place && n.label && (
        <p className="dr-mono mt-1.5 text-[10px] tracking-[0.08em] text-[#4a4a4a]">
          {place}
          {n.ownerName && n.ownerName !== "You" && n.isOthers ? ` · ${n.ownerName.toUpperCase()}'S` : ""}
        </p>
      )}
      {n.tagline && (
        <p className="dr-hand text-[19px] leading-tight text-[#3a3a3a] line-clamp-2">
          {n.tagline}
        </p>
      )}
      {n.previews.length > 0 && (
        <span className="relative mx-auto mt-3 block" style={{ width: 300, height: 190 }}>
          {n.previews.map((p, i) => {
            const [x, y, w, h, t] = MINI_SPOTS[i];
            return (
              <span
                key={p.id}
                className="dr-print absolute"
                style={{
                  left: x,
                  top: y,
                  padding: "4px 4px 9px",
                  transform: `rotate(${printTilt(t)}deg)`,
                  zIndex: i + 1,
                }}
              >
                <img
                  src={p.url}
                  alt=""
                  className="dr-photo block object-cover"
                  style={{ width: w, height: h }}
                />
              </span>
            );
          })}
          {n.photoCount > n.previews.length && (
            <span className="dr-marker absolute bottom-0 right-1 z-10 -rotate-3 text-lg text-[#111]">
              +{n.photoCount - n.previews.length}
            </span>
          )}
        </span>
      )}
      {n.photoCount > 0 && (
        <p className="mt-2 text-xs text-[#6b665e]">
          {n.photoCount} photo{n.photoCount === 1 ? "" : "s"}
        </p>
      )}
    </button>
  );
}

// Coming up, on a profile.
export function DarkroomComingTile({ n, onOpen }) {
  const stamp = darkroomStamp("coming_up", n.created_at);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="dr-paper relative block w-full overflow-hidden rounded-[18px] border border-[#e3dccf] py-3 pl-6 pr-4 text-left active:scale-[0.99] transition"
    >
      <Strip />
      <span className="dr-mono dr-tape inline-block -rotate-3 px-2 py-0.5 text-[10px] font-bold">
        {stamp.text}
      </span>
      <p className="dr-marker mt-1.5 origin-left -rotate-2 text-[26px] leading-none text-[#111] break-words">
        {n.label || n.venue?.name || "Somewhere"}
      </p>
      {n.venue?.name && (
        <p className="dr-mono mt-1.5 text-[10px] tracking-[0.08em] text-[#4a4a4a]">
          {n.venue.name.toUpperCase()}
        </p>
      )}
      {n.invited && (
        <p className="dr-hand text-[18px] text-[#c8321f]">you're invited!</p>
      )}
    </button>
  );
}
