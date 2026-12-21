// THE CARD'S SOCIAL PARTS, dressed per look (Dec 17, Mark picked "option 1"
// on the design canvas): the reaction strip under the title, the comment
// rows, and the pinned bottom bar (camera + comment box + send).
//
// Why a strip: with every photo showing, the old reaction row and the
// comments ended up buried under the album. The strip sits right under the
// header (and scrolls away with it); "N comments ›" jumps to the comments
// view the card already had. Nothing opens a new pop-up.
//
// Each look has one entry in SOCIAL (classes) plus a Chip. Plain is the
// app's homepage look (see styles.css "FLANIT BRAND"). To add look #3: add
// an entry here with the same keys. A look with no entry wears Plain.
import { useState } from "react";
import { Plus, X, MessageCircle } from "lucide-react";
import { REACTION_SET } from "../lib/reactions";

const RING = "shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]";
const PRINT = "shadow-[0_1px_1px_rgba(0,0,0,0.12),0_3px_8px_rgba(0,0,0,0.2)]";
const PRINT_MINE =
  "shadow-[0_1px_1px_rgba(0,0,0,0.12),0_3px_8px_rgba(0,0,0,0.2),inset_0_0_0_2px_#d4462c]";
const DR_TILT = [
  "-rotate-[4deg]",
  "rotate-[3deg]",
  "-rotate-2",
  "rotate-[4deg]",
  "-rotate-[3deg]",
  "rotate-2",
];

// ── reaction chips (one emoji + its count) ─────────────────────────────

function PlainChip({ e, n, mine, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      className={`relative flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[17px] leading-none active:scale-90 transition disabled:opacity-50 ${
        mine ? "bg-[#1a3025]" : `bg-white ${RING}`
      }`}
    >
      {e}
      {n > 0 && (
        <span
          className={`fl-display absolute -right-[7px] -top-[6px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 pt-[2px] text-[11px] font-bold leading-none ring-2 ring-white ${
            mine ? "bg-[#90f972] text-[#1a3025]" : "bg-[#1a3025] text-[#fdfbf9]"
          }`}
        >
          {n}
        </span>
      )}
    </button>
  );
}

// Darkroom: a small tilted print; the count in marker; yours gets the red
// stamp border.
function DarkroomChip({ e, n, mine, i = 0, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      className={`relative flex h-[34px] w-[34px] shrink-0 items-center justify-center bg-[#f8f6f0] text-[17px] leading-none active:scale-90 transition disabled:opacity-50 ${
        DR_TILT[i % DR_TILT.length]
      } ${mine ? PRINT_MINE : PRINT}`}
    >
      {e}
      {n > 0 && (
        <span
          className={`dr-marker absolute -right-[7px] -top-[10px] rotate-[8deg] text-sm leading-none ${
            mine ? "text-[#d4462c]" : "text-[#111]"
          }`}
        >
          {n}
        </span>
      )}
    </button>
  );
}

// Magazine: the emoji with its count in italic serif; yours underlined red.
function MagazineChip({ e, n, mine, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      className={`flex min-h-[34px] min-w-[28px] shrink-0 items-baseline justify-center gap-1 border-b-2 pb-[3px] pt-1.5 text-lg leading-none active:scale-95 transition disabled:opacity-50 ${
        mine ? "border-[#c0391b]" : "border-transparent"
      }`}
    >
      {e}
      {n > 0 && (
        <span
          className={`mg-serif text-[22px] italic leading-none ${
            mine ? "text-[#c0391b]" : "text-[#141414]"
          }`}
        >
          {n}
        </span>
      )}
    </button>
  );
}

// Contact sheet: a small square frame, the count scrawled in red; yours
// gets circled in marker.
function SheetChip({ e, n, mine, i = 0, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      className={`relative flex h-[34px] w-[34px] shrink-0 items-center justify-center border-[1.5px] border-[#111] bg-[#f7f7f4] text-[17px] leading-none active:scale-90 transition disabled:opacity-50 ${
        i % 2 ? "rotate-2" : "-rotate-[3deg]"
      }`}
    >
      {e}
      {n > 0 && (
        <span className="cs-scr absolute -right-[9px] -top-[12px] text-[19px] leading-none text-[#c2183f]">
          {n}
        </span>
      )}
      {mine && (
        <svg
          aria-hidden="true"
          viewBox="0 0 44 44"
          className="pointer-events-none absolute -left-[6px] -top-[6px] h-[44px] w-[44px]"
        >
          <path
            className="cs-ink"
            style={{ strokeWidth: 1.8 }}
            d="M6 22 C4 6 38 2 40 20 C42 38 10 42 6 26 C4 12 34 6 38 22"
          />
        </svg>
      )}
    </button>
  );
}

// ── the classes, per look ──────────────────────────────────────────────

export const SOCIAL = {
  plain: {
    Chip: PlainChip,
    strip:
      "fl-body flex items-center gap-2.5 border-b-[1.5px] border-[#1a3025]/[0.12] px-4 pb-2 pt-3",
    chips: "flex min-w-0 flex-1 items-center gap-2.5",
    add: "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-[#1a3025]/60 text-[#1a3025] active:scale-90 transition",
    hint: "fl-display pt-[2px] text-[13px] font-bold leading-none text-[#1a3025]/75",
    jump: "fl-display inline-flex shrink-0 items-center gap-1 py-2 text-sm font-bold leading-none text-[#1a3025]",
    jumpIcon: true,
    // comments
    list: "fl-body",
    row: "flex items-start gap-2.5",
    meta: "text-xs text-[#1a3025]/75",
    name: "fl-display text-sm font-bold text-[#1a3025]",
    body: "text-[15px] leading-snug text-[#1a3025] break-words",
    rChip:
      "fl-display flex h-[26px] items-center gap-1 rounded-full px-2 pt-[2px] text-xs font-bold leading-none active:scale-90 transition disabled:opacity-50",
    rChipMine: "bg-[#1a3025] text-[#fdfbf9]",
    rChipOther: `bg-white text-[#1a3025] ${RING}`,
    rCount: "",
    rAdd: "flex h-[26px] w-[26px] items-center justify-center rounded-full border-[1.5px] border-dashed border-[#1a3025]/60 text-[#1a3025] active:scale-90 transition",
    rWho: "px-0.5 text-xs font-bold text-[#1a3025]",
    more: "fl-display mt-3 w-full py-1 text-center text-[13px] font-bold text-[#1a3025]",
    empty: "text-sm text-[#1a3025]/75",
    loading: "text-xs text-[#1a3025]/60 text-center py-4",
    back: "fl-display mb-2 text-sm font-bold text-[#1a3025]",
    thumb: "h-[52px] w-[52px] object-cover",
    // bottom bar
    bar: "fl-body px-3.5 py-3 border-t-[1.5px] border-[#1a3025]/[0.12] flex items-center gap-2",
    input:
      "flex-1 min-w-0 h-[46px] rounded-[13px] border-[1.5px] border-[#1a3025]/20 bg-white px-4 text-base text-[#1a3025] placeholder:text-[#1a3025]/60 focus:outline-none focus:border-[#1a3025]",
    send: "w-11 h-11 shrink-0 rounded-full bg-[#90f972] text-[#1a3025] flex items-center justify-center disabled:opacity-40 active:scale-95 transition",
    camera: `w-11 h-11 shrink-0 rounded-full bg-white text-[#1a3025] ${RING} flex items-center justify-center active:scale-95 transition`,
  },
  darkroom: {
    Chip: DarkroomChip,
    strip:
      "flex items-center gap-2.5 border-b border-dashed border-[#b9b1a1] pl-7 pr-4 pb-2 pt-3.5",
    chips: "flex min-w-0 flex-1 items-center gap-2.5",
    add: "dr-mono flex h-[34px] w-[34px] shrink-0 items-center justify-center border-[1.5px] border-dashed border-[#6b665e] text-[#111] active:scale-90 transition",
    hint: "dr-hand text-xl leading-none text-[#3a3a3a]",
    jump: "dr-hand shrink-0 border-b-2 border-[#d4462c] pb-px text-[21px] leading-none text-[#111]",
    jumpIcon: false,
    list: "",
    row: "flex items-start gap-2.5",
    meta: "dr-mono text-[10px] uppercase tracking-[0.08em] text-[#4a4a4a]",
    name: "font-bold uppercase text-[#111]",
    body: "dr-hand text-[23px] leading-[1.1] text-[#1c1c1c] break-words",
    rChip:
      "dr-mono -rotate-2 px-[7px] py-0.5 text-[11px] font-bold leading-snug text-[#2b0a12] active:scale-90 transition disabled:opacity-50",
    rChipMine: "bg-[#ff6f91]",
    rChipOther: "bg-[#e9e3d6]",
    rCount: "",
    rAdd: "flex h-[22px] w-[22px] items-center justify-center border-[1.5px] border-dashed border-[#6b665e] text-[#111] active:scale-90 transition",
    rWho: "dr-hand border-b-2 border-[#d4462c] text-base leading-none text-[#111]",
    more: "dr-hand mt-3 w-full py-1 text-center text-xl leading-none text-[#111]",
    empty: "dr-hand text-xl text-[#3a3a3a]",
    loading: "dr-mono text-[10px] uppercase tracking-[0.08em] text-[#4a4a4a] text-center py-4",
    back: "dr-mono mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#111]",
    thumb:
      "dr-photo h-[52px] w-[52px] border-[3px] border-[#f8f6f0] object-cover shadow-[0_2px_6px_rgba(0,0,0,0.22)]",
    bar: "pl-7 pr-3.5 py-3 border-t border-dashed border-[#b9b1a1] flex items-center gap-2",
    input:
      "dr-hand flex-1 min-w-0 h-[46px] rounded-none border-[1.5px] border-[#111] bg-[#fbfaf6] px-3.5 text-[21px] leading-none text-[#111] placeholder:text-[#6b665e] focus:outline-none",
    send: "w-11 h-11 shrink-0 rounded-full bg-[#d4462c] text-[#f8f6f0] flex items-center justify-center disabled:opacity-40 active:scale-95 transition",
    camera:
      "w-11 h-11 shrink-0 -rotate-2 border-[1.5px] border-dashed border-[#111] text-[#111] flex items-center justify-center active:scale-95 transition",
  },
  magazine: {
    Chip: MagazineChip,
    strip:
      "flex items-center gap-4 border-t-2 border-b border-[#141414] px-5 py-1.5",
    chips: "flex min-w-0 flex-1 items-center gap-4",
    add: "flex h-[30px] w-[30px] shrink-0 items-center justify-center border border-[#141414] text-[#141414] active:scale-90 transition",
    hint: "mg-k text-[#6b665c]",
    jump: "mg-k shrink-0 py-2 text-[#c0391b]",
    jumpIcon: false,
    list: "",
    row: "flex items-start gap-3 border-b border-[#e4dece] pb-3.5",
    meta: "mg-k text-[#6b665c]",
    name: "uppercase text-[#141414]",
    body: "mg-serif mt-0.5 text-[23px] leading-[1.1] text-[#141414] break-words",
    rChip:
      "flex items-baseline gap-1 border-b-2 pb-0.5 text-sm leading-none active:scale-95 transition disabled:opacity-50",
    rChipMine: "border-[#c0391b] text-[#c0391b]",
    rChipOther: "border-[#141414] text-[#141414]",
    rCount: "mg-serif text-lg italic leading-none",
    rAdd: "flex h-[22px] w-[22px] items-center justify-center border border-[#141414] text-[#141414] active:scale-90 transition",
    rWho: "mg-k text-[#c0391b]",
    more: "mg-k mt-3 w-full py-1 text-center text-[#c0391b]",
    empty: "mg-serif text-xl italic text-[#6b665c]",
    loading: "mg-k text-[#6b665c] text-center py-4",
    back: "mg-k mb-2 text-[#141414]",
    thumb: "h-[52px] w-[52px] object-cover",
    bar: "px-4 py-3 border-t-2 border-[#141414] flex items-center gap-2.5",
    input:
      "mg-serif flex-1 min-w-0 h-11 rounded-none border-0 border-b border-[#141414] bg-transparent px-0.5 text-[22px] leading-none text-[#141414] placeholder:italic placeholder:text-[#6b665c] focus:outline-none",
    send: "w-11 h-11 shrink-0 bg-[#141414] text-[#fbf9f4] flex items-center justify-center disabled:opacity-40 active:scale-95 transition",
    camera:
      "w-11 h-11 shrink-0 border border-[#141414] text-[#141414] flex items-center justify-center active:scale-95 transition",
  },
  sheet: {
    Chip: SheetChip,
    strip:
      "flex items-center gap-3.5 border-b border-dashed border-[#9a9a94] px-[22px] pb-3 pt-2",
    chips: "flex min-w-0 flex-1 items-center gap-3.5",
    add: "flex h-[34px] w-[34px] shrink-0 items-center justify-center border-[1.5px] border-dashed border-[#5c5c58] text-[#111] active:scale-90 transition",
    hint: "cs-scr text-[21px] leading-none text-[#111]",
    jump: "cs-scr shrink-0 border-b-2 border-[#c2183f] pb-px text-[21px] leading-none text-[#111]",
    jumpIcon: false,
    list: "",
    row: "flex items-start gap-2.5",
    meta: "cs-mono text-[9.5px] uppercase tracking-[0.08em] text-[#5c5c58]",
    name: "font-bold text-[#111]",
    body: "cs-scr text-[23px] leading-[1.08] text-[#111] break-words",
    rChip:
      "cs-mono -rotate-2 border-[1.5px] border-[#c2183f] px-1.5 py-px text-[10px] font-bold leading-snug active:scale-90 transition disabled:opacity-50",
    rChipMine: "bg-[#c2183f] text-white",
    rChipOther: "text-[#c2183f]",
    rCount: "",
    rAdd: "flex h-[22px] w-[22px] items-center justify-center border-[1.5px] border-dashed border-[#5c5c58] text-[#111] active:scale-90 transition",
    rWho: "cs-scr border-b-2 border-[#c2183f] text-base leading-none text-[#111]",
    more: "cs-scr mt-3 w-full py-1 text-center text-[22px] leading-none text-[#111]",
    empty: "cs-scr text-[21px] text-[#5c5c58]",
    loading: "cs-mono text-[10px] uppercase tracking-[0.08em] text-[#5c5c58] text-center py-4",
    back: "cs-mono mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#111]",
    thumb: "cs-bw h-[52px] w-[52px] object-cover",
    bar: "px-4 pt-3 pb-3.5 border-t border-dashed border-[#9a9a94] flex items-center gap-2",
    input:
      "cs-scr flex-1 min-w-0 h-11 rounded-none border-[1.5px] border-[#111] bg-[#f7f7f4] px-3 text-[21px] leading-none text-[#111] placeholder:text-[#5c5c58] focus:outline-none",
    send: "w-11 h-11 shrink-0 rounded-full bg-[#c2183f] text-white flex items-center justify-center disabled:opacity-40 active:scale-95 transition",
    camera:
      "w-11 h-11 shrink-0 -rotate-2 border-[1.5px] border-[#111] text-[#111] flex items-center justify-center active:scale-95 transition",
  },
};

export function socialSkin(look) {
  return (look && SOCIAL[look]) || SOCIAL.plain;
}

// THE STRIP. Left: one chip per emoji someone has used, with its count
// (tap = the who-reacted list the card already had), then a + that opens
// the six emojis in place (tap one = react / swap; tap yours = remove).
// Right: "N comments ›" → the card's comments view.
export function ReactionStrip({
  look,
  counts,
  mine,
  disabled,
  onPick,
  onSeeWho,
  commentCount = 0,
  onComments,
}) {
  const k = socialSkin(look);
  const [open, setOpen] = useState(false);
  const used = REACTION_SET.filter((e) => (counts[e] || 0) > 0);
  return (
    <div className={k.strip}>
      <div className={k.chips}>
        {open
          ? REACTION_SET.map((e, i) => (
              <k.Chip
                key={`pick_${e}`}
                e={e}
                n={counts[e] || 0}
                mine={mine === e}
                i={i}
                disabled={disabled}
                aria-label={mine === e ? `Remove ${e}` : `React ${e}`}
                onClick={() => {
                  onPick(e);
                  setOpen(false);
                }}
              />
            ))
          : used.map((e, i) => (
              <k.Chip
                key={e}
                e={e}
                n={counts[e]}
                mine={mine === e}
                i={i}
                aria-label={`${counts[e]} reacted ${e}. See who`}
                onClick={onSeeWho}
              />
            ))}
        <button
          type="button"
          aria-label={open ? "Close" : "Add reaction"}
          onClick={() => setOpen((v) => !v)}
          className={k.add}
        >
          {open ? <X size={15} /> : <Plus size={16} />}
        </button>
        {!open && used.length === 0 && <span className={k.hint}>React</span>}
      </div>
      {!open && commentCount > 0 && (
        <button type="button" onClick={onComments} className={k.jump}>
          {k.jumpIcon && <MessageCircle size={17} className="-mt-[3px]" />}
          {commentCount} comment{commentCount === 1 ? "" : "s"} ›
        </button>
      )}
    </div>
  );
}
