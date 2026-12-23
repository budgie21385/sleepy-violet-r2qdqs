// NIGHT LOOKS, the one switch (Dec 17, the "Adding a new look" standard in
// NOTES.md). Every place that dresses a night in its look reads its parts
// from here: the check-in card (CheckinThreadSheet.js) and the profile
// list (ProfileNights.js). Plain is NOT a look: no entry, today's card.
//
// To add another look: write its parts file, add one entry below, add its name
// to LOOKS + LOOK_INFO in lib/looks.js, and its SQL (the look check).
//
// Parts (all optional except Masthead, Gallery, Preview, Tile):
//   shell        classes for the card itself (paper + border)
//   header       classes for the header block (headerUnderCover: the same
//                block when it sits under a Cover)
//   Shell        decoration pinned to the card ({ cover })
//   Masthead     the header's words ({ tense, ts, kicker, stamp, title,
//                canEdit, onEdit, placeLine, places, onOpenPlace, line,
//                rating })
//   Cover        the first photo as the header (card view, when there are
//                photos). Same props as Masthead + { photo, credit, onOpen }.
//                When present, the gallery starts at the second photo.
//   addWrap / AddRow       "Add photos" on a card with none ({ tense, onAdd })
//   galleryWrap / Gallery  the photos ({ photos, moreCount, morePhoto,
//                pending, showAdd, addLabel, seed, quote, onOpen, onMore,
//                onAdd })
//   wantsQuote   true = the card works out a pull quote for the gallery
//   wantsPick    true = the card tells the gallery which photo friends
//                reacted to most (prop `pick`, an index; Contact sheet)
//   Preview      the picture on the picker tile ({ title })
//   Tile / ComingTile      the profile list ({ n, onOpen })
import { DarkroomCollage } from "./DarkroomCollage";
import {
  DarkroomShell,
  DarkroomMasthead,
  DarkroomAddRow,
  DarkroomPreview,
  DarkroomTile,
  DarkroomComingTile,
} from "./DarkroomParts";
import {
  MagazineShell,
  MagazineMasthead,
  MagazineCover,
  MagazineAddRow,
  MagazineSpread,
  MagazinePreview,
  MagazineTile,
  MagazineComingTile,
} from "./MagazineLook";

import {
  SheetShell,
  SheetMasthead,
  SheetAddRow,
  ContactSheet,
  SheetPreview,
  SheetTile,
  SheetComingTile,
} from "./ContactSheetLook";

export const LOOK_PARTS = {
  darkroom: {
    shell: "dr-paper border-[#e3dccf]",
    header: "relative pl-6 pr-5 pt-3 pb-2.5 border-b border-black/10",
    Shell: DarkroomShell,
    Masthead: DarkroomMasthead,
    Cover: null,
    // Room for the red strip down the left (16px). A look with a border or
    // banner of its own sets these two; every shared box and screen on the
    // card follows them (reply box, link banner, guest list, settings).
    boxMargin: "ml-6 mr-3",
    screenPad: "pl-7 pr-4",
    addWrap: "pl-6 pr-5 pt-3",
    AddRow: DarkroomAddRow,
    galleryWrap: "pl-6 pr-4 pt-5",
    Gallery: DarkroomCollage,
    wantsQuote: false,
    Preview: DarkroomPreview,
    Tile: DarkroomTile,
    ComingTile: DarkroomComingTile,
  },
  magazine: {
    shell: "mg-paper border-[#e4dece]",
    header: "relative px-5 pt-3.5 pb-2.5 border-b border-[#ddd7ca]",
    headerUnderCover: "relative px-5 pt-1.5 pb-2.5 border-b border-[#ddd7ca]",
    Shell: MagazineShell,
    Masthead: MagazineMasthead,
    Cover: MagazineCover,
    addWrap: "px-5 pt-3.5",
    AddRow: MagazineAddRow,
    galleryWrap: "px-4",
    Gallery: MagazineSpread,
    wantsQuote: true,
    Preview: MagazinePreview,
    Tile: MagazineTile,
    ComingTile: MagazineComingTile,
  },
  sheet: {
    shell: "cs-paper border-[#dcdcd6]",
    header: "relative px-[22px] pt-4 pb-2.5",
    Shell: SheetShell,
    Masthead: SheetMasthead,
    Cover: null,
    // Clear of the red pen line drawn round the card.
    boxMargin: "mx-5",
    addWrap: "px-[22px] pt-3.5",
    AddRow: SheetAddRow,
    galleryWrap: "px-3.5",
    Gallery: ContactSheet,
    wantsQuote: false,
    wantsPick: true,
    Preview: SheetPreview,
    Tile: SheetTile,
    ComingTile: SheetComingTile,
  },
};

export function lookParts(look) {
  return (look && LOOK_PARTS[look]) || null;
}
