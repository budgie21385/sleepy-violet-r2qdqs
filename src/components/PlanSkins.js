// THE PLAN'S BOXES IN EACH LOOK (Dec 24; canvas row "Reply box, link banner
// and guest list"). A plan card carries three plain boxes: "Are you in?",
// the link banner and the guest list. On a card wearing a look they used
// to stay in the app's own lime and League Gothic, which read as a
// different app pasted on. Each look now skins them, the same way
// CardSocial skins the reactions and comments.
//
// Class names only: every word, button and rule about who sees what stays
// in CheckinThreadSheet / GuestList. PLAIN is the app's own classes moved
// here unchanged, so a card with no look renders exactly as it did. The
// spacing around a look's border is not this file's job (boxMargin and
// screenPad in nightLooks.js).
import { splitHeadline } from "../lib/looks";

const RING = "shadow-[inset_0_0_0_1.5px_#1a3025]";

const PLAIN = {
  paper: "bg-white",
  // "Are you in?"
  box: "rounded-[16px] bg-white p-3 text-[#1a3025] shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]",
  said: "fl-display text-[17px] font-bold leading-tight",
  ask: "fl-display mb-2 text-[17px] font-bold leading-tight",
  change: "shrink-0 text-[13px] text-[#1a3025]/75 underline",
  btn: "fl-gothic lowercase h-11 flex-1 rounded-[13px] text-xl leading-none text-[#1a3025] active:scale-[0.98] transition disabled:opacity-50",
  btnOn: "bg-[#90f972]",
  btnOff: "bg-white shadow-[inset_0_0_0_1.5px_#1a3025]",
  tally: "text-[13px] font-medium",
  link: "shrink-0 text-[13px] text-[#1a3025]/75 underline",
  hint: "mt-2 text-[13px] leading-snug text-[#1a3025]/75",
  cta: "fl-gothic lowercase mt-2.5 first:mt-0 h-10 w-full rounded-[13px] bg-[#90f972] text-xl leading-none text-[#1a3025] active:scale-[0.99] transition",
  // the link banner
  banner: "rounded-[16px] bg-[#90f972] p-3 pr-10 text-[#1a3025]",
  close: "absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/70 text-[#1a3025] active:scale-90 transition",
  qr: "h-[76px] w-[76px] shrink-0 rounded-[10px] bg-white p-1",
  bTitle: "fl-display text-[17px] font-bold leading-tight",
  bText: "mt-0.5 text-[12.5px] leading-snug text-[#1a3025]/80",
  bBtn: "fl-display rounded-full bg-[#1a3025] px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none text-white active:scale-95 transition",
  bBtn2: "fl-display rounded-full px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none text-[#1a3025] shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-95 transition",
  // the guest list
  gWrap: "fl-body text-[#1a3025]",
  gHead: "fl-gothic text-[36px] leading-none",
  gCount: "mt-1 text-[13px]",
  gLink: "mt-4 flex items-center gap-3 rounded-[16px] bg-[#90f972] p-3",
  gQr: "h-[84px] w-[84px] shrink-0 rounded-[10px] bg-white p-1",
  gLinkTitle: "fl-display text-[17px] font-bold leading-tight",
  gLinkText: "mt-0.5 text-[12.5px] leading-snug",
  gBtn: "fl-display rounded-full bg-[#1a3025] px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none text-white active:scale-95 transition",
  gBtn2: "fl-display rounded-full px-3.5 pb-[7px] pt-[9px] text-[13px] font-bold leading-none shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-95 transition",
  gMake: "fl-gothic lowercase mt-4 h-11 w-full rounded-[13px] bg-[#90f972] text-xl leading-none active:scale-[0.99] transition disabled:opacity-50",
  gLabel: "fl-display mb-2 mt-5 text-base font-bold uppercase leading-none tracking-[0.1em] text-[#d64fd1]",
  gBox: "overflow-hidden rounded-[18px] bg-white shadow-[inset_0_0_0_1.5px_rgba(26,48,37,0.2)]",
  gRow: "flex items-center gap-3 px-3.5 py-2.5",
  gRule: "border-t-[1.5px] border-[#1a3025]/[0.12]",
  gInitial: "fl-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white pt-[2px] text-base font-bold shadow-[inset_0_0_0_1.5px_#1a3025]",
  gName: "fl-display block truncate text-base font-bold leading-tight",
  gSub: "block text-[13px] leading-snug text-[#1a3025]/75",
  gQuiet: "text-[#1a3025]/75",
  gAdd: "fl-gothic lowercase mt-5 h-[52px] w-full rounded-[13px] bg-white text-2xl leading-none shadow-[inset_0_0_0_1.5px_#1a3025] active:scale-[0.99] transition",
  // reply chips: in · anything else
  chip: "fl-display inline-flex h-7 shrink-0 items-center rounded-full px-3 pt-[2px] text-[13px] font-bold leading-none text-[#1a3025]",
  chipIn: "bg-[#90f972]",
  chipMaybe: `bg-white ${RING}`,
  chipCant: `bg-white ${RING}`,
  chipNone: `bg-white ${RING}`,
  words: (t) => t,
};

// Shared by the two typewriter looks.
const MONO_BTN = "uppercase h-11 flex-1 text-[12px] font-bold tracking-[0.06em] leading-none active:scale-[0.98] transition disabled:opacity-50";
const MONO_PILL = "uppercase px-3 py-2 text-[11px] font-bold tracking-[0.06em] leading-none active:scale-95 transition";
const MONO_CHIP = "inline-flex h-7 shrink-0 items-center px-2 text-[11px] font-bold uppercase leading-none tracking-[0.06em]";

// DARKROOM: typed and taped. Marker headings, Space Mono buttons, the
// banner is a slip of the look's pink tape.
const DARKROOM = {
  paper: "dr-paper",
  box: "border-[1.5px] border-[#111] bg-[#fbfaf6] p-3 text-[#111]",
  said: "dr-marker text-[19px] uppercase leading-tight",
  ask: "dr-marker mb-2 text-[19px] uppercase leading-tight",
  change: "dr-mono shrink-0 text-[11px] uppercase tracking-[0.06em] text-[#111] underline underline-offset-2",
  btn: `dr-mono ${MONO_BTN}`,
  btnOn: "bg-[#111] text-white",
  btnOff: "border-[1.5px] border-[#111] bg-transparent text-[#111]",
  tally: "dr-hand text-[21px] leading-none text-[#3a3a3a]",
  link: "dr-mono shrink-0 text-[11px] font-bold uppercase tracking-[0.06em] text-[#111] underline underline-offset-2",
  hint: "dr-mono mt-2 text-[11px] leading-snug text-[#3a3a3a]",
  cta: "dr-mono uppercase mt-2.5 first:mt-0 h-10 w-full bg-[#111] text-[12px] font-bold tracking-[0.08em] leading-none text-white active:scale-[0.99] transition",
  banner: "dr-tape -rotate-[0.6deg] p-3 pr-10 shadow-[0_1px_3px_rgba(0,0,0,0.18)]",
  close: "absolute right-2 top-2 flex h-7 w-7 items-center justify-center border-[1.5px] border-[#2b0a12] text-[#2b0a12] active:scale-90 transition",
  qr: "h-[80px] w-[80px] shrink-0 -rotate-2 bg-white p-1.5 pb-3 shadow-[0_1px_3px_rgba(0,0,0,0.25)]",
  bTitle: "dr-marker text-[18px] uppercase leading-tight",
  bText: "dr-mono mt-1 text-[11px] leading-snug",
  bBtn: `dr-mono ${MONO_PILL} bg-[#2b0a12] text-white`,
  bBtn2: `dr-mono ${MONO_PILL} border-[1.5px] border-[#2b0a12] text-[#2b0a12]`,
  gWrap: "text-[#111]",
  gHead: "dr-marker text-[34px] uppercase leading-none",
  gCount: "dr-hand mt-1 text-[22px] leading-none text-[#3a3a3a]",
  gLink: "dr-tape mt-4 flex items-center gap-3 p-3 shadow-[0_1px_3px_rgba(0,0,0,0.18)]",
  gQr: "h-[84px] w-[84px] shrink-0 -rotate-2 bg-white p-1.5 pb-3 shadow-[0_1px_3px_rgba(0,0,0,0.25)]",
  gLinkTitle: "dr-marker text-[18px] uppercase leading-tight",
  gLinkText: "dr-mono mt-1 text-[11px] leading-snug",
  gBtn: `dr-mono ${MONO_PILL} bg-[#2b0a12] text-white`,
  gBtn2: `dr-mono ${MONO_PILL} border-[1.5px] border-[#2b0a12] text-[#2b0a12]`,
  gMake: "dr-mono uppercase mt-4 h-11 w-full bg-[#111] text-[12px] font-bold tracking-[0.08em] leading-none text-white active:scale-[0.99] transition disabled:opacity-50",
  gLabel: "dr-mono mb-2 mt-5 text-[11px] font-bold uppercase leading-none tracking-[0.12em] text-[#c8321f]",
  gBox: "overflow-hidden border-[1.5px] border-[#111] bg-[#fbfaf6]",
  gRow: "flex items-center gap-3 px-3 py-2.5",
  gRule: "border-t border-dashed border-[#111]/40",
  gInitial: "dr-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#111] bg-white text-sm font-bold",
  gName: "dr-hand block truncate text-[24px] leading-none",
  gSub: "dr-mono block text-[10px] uppercase leading-snug tracking-[0.06em] text-[#3a3a3a]",
  gQuiet: "dr-mono !text-[11px] uppercase text-[#3a3a3a]",
  gAdd: "dr-mono uppercase mt-5 h-[48px] w-full border-[1.5px] border-[#111] bg-transparent text-[12px] font-bold tracking-[0.08em] leading-none text-[#111] active:scale-[0.99] transition",
  chip: `dr-mono ${MONO_CHIP}`,
  chipIn: "dr-marker -rotate-[4deg] border-2 border-[#c8321f] !text-[14px] !font-normal text-[#c8321f]",
  chipMaybe: "border-[1.5px] border-[#111] text-[#111]",
  chipCant: "text-[#3a3a3a] line-through",
  chipNone: "border border-dashed border-[#111]/50 text-[#3a3a3a]",
  words: (t) => t,
};

// MAGAZINE: set in type. Serif headings with the last word italic, small
// caps labels, ruled boxes, the banner is the cover's red.
const MG_BTN = "mg-k h-11 flex-1 active:scale-[0.98] transition disabled:opacity-50";
const MG_PILL = "mg-k px-3.5 py-2 active:scale-95 transition";
const MAGAZINE = {
  paper: "mg-paper",
  box: "border-b border-t-2 border-[#141414] bg-[#fbf9f4] px-1 py-3 text-[#141414]",
  said: "mg-serif text-[26px] leading-none",
  ask: "mg-serif mb-2.5 text-[28px] leading-none",
  change: "mg-k shrink-0 text-[#141414] underline underline-offset-2",
  btn: MG_BTN,
  btnOn: "bg-[#141414] text-white",
  btnOff: "border border-[#141414] bg-transparent text-[#141414]",
  tally: "mg-serif text-[17px] italic leading-tight text-[#3d3932]",
  link: "mg-k shrink-0 text-[#141414] underline underline-offset-2",
  hint: "mg-serif mt-2 text-[15px] italic leading-snug text-[#3d3932]",
  cta: "mg-k mt-2.5 first:mt-0 h-10 w-full bg-[#141414] text-white active:scale-[0.99] transition",
  banner: "bg-[#c0391b] p-3 pr-10 text-white",
  close: "absolute right-2 top-2 flex h-7 w-7 items-center justify-center border border-white/80 text-white active:scale-90 transition",
  qr: "h-[76px] w-[76px] shrink-0 bg-white p-1",
  bTitle: "mg-serif text-[23px] leading-none",
  bText: "mt-1 text-[12.5px] leading-snug text-white/90",
  bBtn: `${MG_PILL} bg-white text-[#141414]`,
  bBtn2: `${MG_PILL} border border-white text-white`,
  gWrap: "text-[#141414]",
  gHead: "mg-serif text-[46px] leading-[0.95] first-letter:uppercase",
  gCount: "mg-k mt-2 text-[#3d3932]",
  gLink: "mt-4 flex items-center gap-3 bg-[#c0391b] p-3 text-white",
  gQr: "h-[84px] w-[84px] shrink-0 bg-white p-1",
  gLinkTitle: "mg-serif text-[23px] leading-none",
  gLinkText: "mt-1 text-[12.5px] leading-snug text-white/90",
  gBtn: `${MG_PILL} bg-white text-[#141414]`,
  gBtn2: `${MG_PILL} border border-white text-white`,
  gMake: "mg-k mt-4 h-11 w-full bg-[#141414] text-white active:scale-[0.99] transition disabled:opacity-50",
  gLabel: "mg-k mb-0 mt-6 border-b-2 border-[#141414] pb-1.5 text-[#c0391b]",
  gBox: "",
  gRow: "flex items-center gap-3 px-0.5 py-2.5",
  gRule: "border-t border-[#141414]/25",
  gInitial: "mg-serif flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#141414] bg-white text-xl",
  gName: "mg-serif block truncate text-[22px] leading-none",
  gSub: "mg-k mt-1 block text-[#3d3932]",
  gQuiet: "mg-k !text-[10px] text-[#3d3932]",
  gAdd: "mg-k mt-6 h-[48px] w-full border border-[#141414] bg-transparent text-[#141414] active:scale-[0.99] transition",
  chip: "inline-flex h-7 shrink-0 items-center leading-none",
  chipIn: "mg-k bg-[#141414] px-2.5 text-white",
  chipMaybe: "mg-k border border-[#141414] px-2.5 text-[#141414]",
  chipCant: "mg-serif text-[17px] italic text-[#8a857c]",
  chipNone: "mg-k border-b border-dotted border-[#8a857c] text-[#8a857c]",
  // "Are you in?" → Are you <i>in?</i>
  words: (t) => {
    const { head, tail } = splitHeadline(t);
    if (!tail) return t;
    return (
      <>
        {head} <i>{tail}</i>
      </>
    );
  },
};

// CONTACT SHEET: typed, then marked up in red pen. Scrawled headings,
// Space Mono buttons, the banner is the marker's red.
const SHEET = {
  paper: "cs-paper",
  box: "border-[1.5px] border-[#111] bg-[#f7f7f4] p-3 text-[#111]",
  said: "cs-scr text-[30px] lowercase leading-none text-[#c2183f]",
  ask: "cs-scr mb-2 text-[32px] lowercase leading-none text-[#c2183f]",
  change: "cs-mono shrink-0 text-[11px] uppercase tracking-[0.06em] text-[#111] underline underline-offset-2",
  btn: `cs-mono ${MONO_BTN}`,
  btnOn: "bg-[#c2183f] text-white",
  btnOff: "border-[1.5px] border-[#111] bg-transparent text-[#111]",
  tally: "cs-scr min-w-0 truncate text-[18px] leading-none text-[#111]",
  link: "cs-scr shrink-0 text-[19px] leading-none text-[#111] underline decoration-[#c2183f] decoration-2 underline-offset-2",
  hint: "cs-mono mt-2 text-[11px] leading-snug text-[#3a3a3a]",
  cta: "cs-mono uppercase mt-2.5 first:mt-0 h-10 w-full bg-[#111] text-[12px] font-bold tracking-[0.08em] leading-none text-white active:scale-[0.99] transition",
  banner: "bg-[#c2183f] p-3 pr-10 text-white",
  close: "absolute right-2 top-2 flex h-7 w-7 items-center justify-center border-[1.5px] border-white/80 text-white active:scale-90 transition",
  qr: "cs-paper h-[76px] w-[76px] shrink-0 p-1",
  bTitle: "cs-scr text-[27px] lowercase leading-none",
  bText: "cs-mono mt-1 text-[11px] leading-snug text-white/90",
  bBtn: `cs-mono ${MONO_PILL} bg-white text-[#111]`,
  bBtn2: `cs-mono ${MONO_PILL} border-[1.5px] border-white text-white`,
  gWrap: "text-[#111]",
  gHead: "cs-scr inline-block border-b-[3px] border-[#c2183f] pb-0.5 text-[48px] leading-[0.9] text-[#c2183f]",
  gCount: "cs-mono mt-2.5 text-[11px] uppercase tracking-[0.06em]",
  gLink: "mt-4 flex items-center gap-3 bg-[#c2183f] p-3 text-white",
  gQr: "cs-paper h-[84px] w-[84px] shrink-0 p-1",
  gLinkTitle: "cs-scr text-[27px] lowercase leading-none",
  gLinkText: "cs-mono mt-1 text-[11px] leading-snug text-white/90",
  gBtn: `cs-mono ${MONO_PILL} bg-white text-[#111]`,
  gBtn2: `cs-mono ${MONO_PILL} border-[1.5px] border-white text-white`,
  gMake: "cs-mono uppercase mt-4 h-11 w-full bg-[#111] text-[12px] font-bold tracking-[0.08em] leading-none text-white active:scale-[0.99] transition disabled:opacity-50",
  gLabel: "cs-mono mb-2 mt-5 text-[11px] font-bold uppercase leading-none tracking-[0.12em] text-[#111]",
  gBox: "overflow-hidden border-[1.5px] border-[#111] bg-[#f7f7f4]",
  gRow: "flex items-center gap-3 px-3 py-2.5",
  gRule: "border-t border-dashed border-[#111]/40",
  gInitial: "cs-mono flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#111] bg-white text-sm font-bold",
  gName: "cs-scr block truncate text-[25px] leading-none",
  gSub: "cs-mono block text-[10px] uppercase leading-snug tracking-[0.06em] text-[#3a3a3a]",
  gQuiet: "cs-mono !text-[11px] uppercase text-[#3a3a3a]",
  gAdd: "cs-mono uppercase mt-5 h-[48px] w-full border-[1.5px] border-[#111] bg-transparent text-[12px] font-bold tracking-[0.08em] leading-none text-[#111] active:scale-[0.99] transition",
  chip: `cs-mono ${MONO_CHIP}`,
  chipIn: "-rotate-[5deg] rounded-[50%] border-[2.5px] border-[#c2183f] px-3 text-[#111]",
  chipMaybe: "border-[1.5px] border-[#111] text-[#111]",
  chipCant: "text-[#111] line-through decoration-[#c2183f] decoration-[2.5px]",
  chipNone: "border border-dashed border-[#111]/50 text-[#3a3a3a]",
  words: (t) => t,
};

const SKINS = { darkroom: DARKROOM, magazine: MAGAZINE, sheet: SHEET };

// The plan boxes' classes for a card's look. No look (or one that hasn't
// drawn them yet) → the app's own.
export function planSkin(look) {
  return SKINS[look] || PLAIN;
}

// One reply, as a chip: in · maybe · can't · no reply.
export function ReplyChip({ reply, look = null }) {
  const s = planSkin(look);
  const words = { going: "in", maybe: "maybe", cant: "can't" };
  const tone =
    reply === "going"
      ? s.chipIn
      : reply === "maybe"
      ? s.chipMaybe
      : reply === "cant"
      ? s.chipCant
      : s.chipNone;
  return <span className={`${s.chip} ${tone}`}>{words[reply] || "no reply"}</span>;
}
