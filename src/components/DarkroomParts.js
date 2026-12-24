// DARKROOM PARTS (Dec 17). Everything Darkroom-shaped that used to sit
// inline in CheckinThreadSheet.js and ProfileNights.js, moved here unchanged
// so looks plug in through components/nightLooks.js. The gallery itself is
// DarkroomCollage.js. Styles: the dr- classes in styles.css.
import { nightTense } from "../lib/checkins";
import { darkroomStamp, printTilt, inviteTitleSize } from "../lib/looks";
import { InvitePhoto } from "./InviteFrame";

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

// DARKROOM'S INVITE (Dec 24; canvas row "Invites"). Cream paper, the red
// strip, a taped print with the headline in marker across its foot, the
// date on pink tape. The host's photo goes INSIDE the print, in black and
// white (a display filter), so the words never sit on the picture and stay
// readable over anything. With no photo the print is still undeveloped.
// Laid out at 366 x 512 inside InviteFrame; bottom right stays free of
// words for the picker's pencil. No Flanit mark.
const PRINT_SHADOW = "0 1px 1px rgba(0,0,0,0.12), 0 6px 16px rgba(0,0,0,0.25)";
const CREAM_EDGE =
  "2px 2px 0 #f4f1ea, -2px -2px 0 #f4f1ea, 2px -2px 0 #f4f1ea, -2px 2px 0 #f4f1ea";

export function DarkroomInvite({ words, photo }) {
  const size = inviteTitleSize(words.title, [56, 40, 30]);
  return (
    <>
      <span className="dr-paper absolute inset-0" />
      <span className="absolute inset-y-0 left-0 overflow-hidden bg-[#d4462c]" style={{ width: 16 }}>
        <span
          className="dr-mono absolute whitespace-nowrap font-bold text-[#f8f6f0]"
          style={{ left: 4, top: 0, writingMode: "vertical-rl", fontSize: 7, letterSpacing: "0.22em" }}
        >
          {"YOU'RE INVITED · ".repeat(8)}
        </span>
      </span>
      <span
        className="absolute bg-white"
        style={{ left: 150, top: 70, width: 156, height: 216, boxShadow: "0 2px 8px rgba(0,0,0,0.2)", transform: "rotate(-7deg)" }}
      />
      <span
        className="absolute box-border bg-white"
        style={{ left: 86, top: 44, width: 248, height: 312, padding: "9px 9px 34px", boxShadow: PRINT_SHADOW, transform: "rotate(3deg)" }}
      >
        <span className="relative block h-full w-full overflow-hidden bg-[#1b1a19]">
          {photo ? (
            <InvitePhoto src={photo} className="dr-photo" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="dr-hand text-center" style={{ fontSize: 26, lineHeight: 1, color: "#8d877c", transform: "rotate(-4deg)" }}>
                develops
                <br />
                on the night
              </span>
            </span>
          )}
        </span>
      </span>
      <span className="absolute" style={{ left: 178, top: 36, width: 74, height: 20, background: "rgba(255,111,145,0.85)", transform: "rotate(-4deg)" }} />
      <span className="dr-marker absolute text-[#c8321f]" style={{ left: 30, top: 16, fontSize: 15, lineHeight: 1, transform: "rotate(-3deg)" }}>
        YOU'RE INVITED
      </span>
      <div className="absolute flex flex-col items-start" style={{ left: 30, right: 22, bottom: 26 }}>
        <p
          className="dr-marker uppercase break-words text-[#111]"
          style={{ margin: 0, fontSize: size, lineHeight: 0.98, transform: "rotate(-3deg)", transformOrigin: "left center", textShadow: CREAM_EDGE, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          {words.title}
        </p>
        {words.dateLine && (
          <span className="dr-mono dr-tape font-bold" style={{ marginTop: 16, fontSize: 12, padding: "3px 9px", transform: "rotate(-2deg)" }}>
            {words.dateLine}
          </span>
        )}
        {words.place && (
          <p className="dr-mono uppercase line-clamp-2" style={{ margin: "14px 0 0", maxWidth: 250, fontSize: 11, letterSpacing: "0.08em", color: "#3a3a3a" }}>
            {words.place}
          </p>
        )}
        {words.host && (
          <p className="dr-hand" style={{ margin: "4px 0 0", maxWidth: 250, fontSize: 25, lineHeight: 1, color: "#3a3a3a" }}>
            from {words.host}. be there.
          </p>
        )}
      </div>
    </>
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
