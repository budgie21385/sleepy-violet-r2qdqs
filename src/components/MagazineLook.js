// MAGAZINE LOOK (Dec 17, Mark; design canvas row "Magazine v1"). Serif
// masthead, the first photo as the cover (Mark picked option B), a pull
// quote straight under it, then the photos in straight rows. Full colour,
// no borders, nothing tilted. All of it is DISPLAY ONLY: tapping a photo
// opens the untouched original in the viewer.
//
// Plugged in through components/nightLooks.js. Styles: the mg- classes in
// styles.css. Pure logic (headline split, rows, pull quote): lib/looks.js.
import { nightTense } from "../lib/checkins";
import {
  splitHeadline,
  magazineKicker,
  magazineDateline,
  magazineRows,
  inviteTitleSize,
} from "../lib/looks";
import { InvitePhoto } from "./InviteFrame";

const INK = "#141414";
const RED = "#c0391b";

function Headline({ title }) {
  const { head, tail } = splitHeadline(title);
  return (
    <>
      {head}
      {tail && (
        <>
          {head ? " " : ""}
          <span className="italic">{tail}</span>
        </>
      )}
    </>
  );
}

function OnNowTag({ className = "" }) {
  return (
    <span className={`mg-k shrink-0 bg-[#c0391b] px-2 py-[3px] text-white ${className}`}>
      On now
    </span>
  );
}

// The card's shell: a thin ink bar along the top edge. The cover replaces
// it when a photo leads the card.
export function MagazineShell({ cover }) {
  if (cover) return null;
  return <span className="mg-spine" aria-hidden="true" />;
}

// The header on paper: every view without a cover (no photos yet, and the
// settings / people / place views).
export function MagazineMasthead({
  tense,
  ts,
  kicker,
  title,
  canEdit,
  onEdit,
  places,
  onOpenPlace,
  line,
  rating,
}) {
  const live = tense === "now";
  const kick = live ? kicker : magazineKicker(tense, ts);
  return (
    <div className="relative">
      <div className="flex min-h-[20px] items-center gap-2">
        {kick && (
          <span className={`mg-k ${live ? "text-[#c0391b]" : "text-[#6b665c]"}`}>
            {kick}
          </span>
        )}
        {live && <OnNowTag className="ml-auto mr-1" />}
      </div>
      <button
        type="button"
        disabled={!canEdit}
        onClick={onEdit}
        className="mg-serif mt-1 block w-full text-left text-[44px] leading-[0.96] tracking-[-0.015em] text-[#141414] break-words"
      >
        <Headline title={title} />
      </button>
      {/* -mr-8: the ruled line runs under the floating Close, full width. */}
      <div className="mg-k mg-rule -mr-8 mt-2.5 flex justify-between gap-3 py-1.5 text-[#141414]">
        {onOpenPlace ? (
          <button
            type="button"
            onClick={onOpenPlace}
            className="min-w-0 text-left underline decoration-black/30 underline-offset-[3px]"
          >
            {places}
          </button>
        ) : (
          <span className="min-w-0">{places}</span>
        )}
        <span className="shrink-0 whitespace-nowrap">{magazineDateline(tense, ts)}</span>
      </div>
      {line && (
        <p className="mg-serif -mr-8 mt-2.5 line-clamp-2 text-[20px] italic leading-[1.15] text-[#3d3932]">
          {line}
        </p>
      )}
      {rating != null && (
        <span className="text-sm font-semibold text-[#f4a820]">★ {rating}</span>
      )}
    </div>
  );
}

// THE COVER (option B): the night's first photo, full width, with the
// headline on top of it. The two dark fades only sit over the display
// copy so white words stay readable on any photo.
export function MagazineCover({
  photo,
  credit,
  tense,
  ts,
  kicker,
  title,
  canEdit,
  onEdit,
  places,
  onOpenPlace,
  line,
  rating,
  onOpen,
}) {
  const live = tense === "now";
  const kick = live ? kicker : magazineKicker(tense, ts);
  const len = String(title || "").length;
  const size = len > 26 ? 36 : len > 14 ? 44 : 56;
  return (
    <div className="relative h-[400px] w-full overflow-hidden bg-[#2a2622]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={photo.caption ? `Cover photo: ${photo.caption}` : "Cover photo"}
        className="absolute inset-0 block h-full w-full"
      >
        <img src={photo.url} alt="" className="h-full w-full object-cover" />
        {photo.kind === "video" && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-base text-white">
              ▶
            </span>
          </span>
        )}
      </button>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[190px]"
        style={{ background: "linear-gradient(rgba(12,10,8,0.72), rgba(12,10,8,0))" }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px]"
        style={{ background: "linear-gradient(rgba(12,10,8,0), rgba(12,10,8,0.82))" }}
      />
      <div className="pointer-events-none absolute left-5 right-[62px] top-4 text-white">
        <div className="flex min-h-[20px] items-center gap-2">
          {kick && <span className="mg-k text-white/90">{kick}</span>}
          {live && <OnNowTag />}
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={onEdit}
          className="mg-serif pointer-events-auto mt-1.5 block text-left leading-[0.92] tracking-[-0.02em] text-white break-words"
          style={{ fontSize: size }}
        >
          <Headline title={title} />
        </button>
        {rating != null && (
          <span className="mt-1 block text-sm font-semibold text-[#f4a820]">★ {rating}</span>
        )}
      </div>
      {credit && (
        <span
          className="mg-k pointer-events-none absolute right-[9px] top-[150px] max-h-[150px] overflow-hidden whitespace-nowrap text-[9px] text-white"
          style={{
            writingMode: "vertical-rl",
            textShadow: "0 0 4px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)",
          }}
        >
          Photo · {credit}
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-5 bottom-3.5 text-white">
        {line && (
          <p className="mg-serif mb-2.5 line-clamp-2 text-[22px] italic leading-[1.12]">
            {line}
          </p>
        )}
        <div className="mg-k flex justify-between gap-3 border-b border-t-2 border-white py-1.5">
          {onOpenPlace ? (
            <button
              type="button"
              onClick={onOpenPlace}
              className="pointer-events-auto min-w-0 text-left underline decoration-white/50 underline-offset-[3px]"
            >
              {places}
            </button>
          ) : (
            <span className="min-w-0">{places}</span>
          )}
          <span className="shrink-0 whitespace-nowrap">{magazineDateline(tense, ts)}</span>
        </div>
      </div>
    </div>
  );
}

// "Add photos" on a card with none yet.
export function MagazineAddRow({ tense, onAdd }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onAdd}
        className="mg-k h-11 shrink-0 rounded-[2px] bg-[#141414] px-[18px] text-[11px] text-white active:scale-95 transition"
      >
        + Add photos
      </button>
      {tense === "now" && (
        <span className="mg-serif text-[17px] italic leading-tight text-[#6b665c]">
          the first photo makes the cover
        </span>
      )}
    </div>
  );
}

function Caption({ text, small }) {
  return (
    <p
      className={`mg-serif mt-1.5 italic leading-[1.2] text-[#3d3932] break-words ${
        small ? "text-[14px]" : "text-[16px]"
      }`}
    >
      {text}
    </p>
  );
}

function Tile({ it, className, moreCount, morePhoto, onOpen, onMore }) {
  if (it.kind === "photo") {
    const p = it.photo;
    return (
      <button
        type="button"
        onClick={() => onOpen?.(p)}
        aria-label={p.caption ? `Photo: ${p.caption}` : "Photo"}
        className={`relative block overflow-hidden bg-[#e9e4d8] active:opacity-90 transition ${className}`}
      >
        <img src={p.url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        {p.kind === "video" && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-sm text-white">
              ▶
            </span>
          </span>
        )}
      </button>
    );
  }
  if (it.kind === "more") {
    return (
      <button
        type="button"
        onClick={onMore}
        aria-label={`Show ${moreCount} more photos`}
        className={`relative block overflow-hidden bg-[#141414] active:opacity-90 transition ${className}`}
      >
        {morePhoto && (
          <img src={morePhoto.url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        )}
        <span className="absolute inset-0 flex flex-col items-center justify-center text-white">
          <span className="mg-serif text-[30px] italic leading-none">+{moreCount}</span>
          <span className="mg-k mt-1.5 text-[9px]">more</span>
        </span>
      </button>
    );
  }
  // an upload in progress
  const p = it.pending;
  return (
    <div className={`relative overflow-hidden border border-[#141414] ${className}`}>
      {p.preview && (
        <img src={p.preview} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
      )}
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-1 text-center text-[#141414]">
        <span className="mg-serif text-[28px] italic leading-none">
          {p.progress != null ? `${p.progress}%` : "…"}
        </span>
        <span className="mg-k text-[9px]">Going to press</span>
      </span>
    </div>
  );
}

// THE SPREAD: everything under the cover. Rows come from magazineRows();
// the layout is plain CSS (grid + aspect ratios), so nothing is measured
// and nothing can overlap. Takes the same props as DarkroomCollage, plus
// the pull quote.
export function MagazineSpread({
  photos,
  moreCount = 0,
  morePhoto = null,
  pending = [],
  showAdd = false,
  addLabel = "+ ADD PHOTOS",
  quote = null,
  onOpen,
  onMore,
  onAdd,
}) {
  const items = [
    ...photos.map((p) => ({ kind: "photo", key: p.id, photo: p })),
    ...(moreCount > 0 ? [{ kind: "more", key: "more" }] : []),
    ...pending.map((p) => ({ kind: "pending", key: p.key, pending: p })),
  ];
  const rows = magazineRows(items.length);
  const tileProps = { moreCount, morePhoto, onOpen, onMore };
  const capOf = (it) => (it.kind === "photo" ? it.photo.caption : null);

  return (
    <div>
      {quote && (
        <div className="px-1 pb-4 pt-3.5">
          <p className="mg-serif text-[30px] italic leading-[1.05] tracking-[-0.01em] text-[#141414] break-words">
            “{quote.text}”
          </p>
          <p className="mg-k mt-2 text-[#c0391b]">{quote.who}, in the comments</p>
        </div>
      )}
      {!quote && items.length > 0 && <div className="h-3.5" />}
      <div className="flex flex-col gap-1">
        {rows.map((row) => {
          const its = row.idx.map((i) => items[i]);
          const key = its.map((it) => it.key).join("|");
          if (row.type === "split") {
            const [tall, a, b] = its;
            const caps = its.map(capOf).filter(Boolean);
            return (
              <div key={key}>
                <div className="grid aspect-[334/252] grid-cols-5 grid-rows-2 gap-1">
                  <Tile
                    it={tall}
                    className={`col-span-3 row-span-2 h-full w-full ${
                      row.mirror ? "col-start-3 row-start-1" : "col-start-1 row-start-1"
                    }`}
                    {...tileProps}
                  />
                  <Tile
                    it={a}
                    className={`col-span-2 h-full w-full row-start-1 ${
                      row.mirror ? "col-start-1" : "col-start-4"
                    }`}
                    {...tileProps}
                  />
                  <Tile
                    it={b}
                    className={`col-span-2 h-full w-full row-start-2 ${
                      row.mirror ? "col-start-1" : "col-start-4"
                    }`}
                    {...tileProps}
                  />
                </div>
                {caps.map((c, i) => (
                  <Caption key={i} text={c} small />
                ))}
                {caps.length > 0 && <div className="h-2" />}
              </div>
            );
          }
          if (row.type === "wide") {
            const cap = capOf(its[0]);
            return (
              <div key={key}>
                <Tile it={its[0]} className="aspect-[3/2] w-full" {...tileProps} />
                {cap && <Caption text={cap} />}
                {cap && <div className="h-2" />}
              </div>
            );
          }
          const trio = row.type === "trio";
          const anyCap = its.some(capOf);
          return (
            <div
              key={key}
              className={`grid items-start gap-1 ${trio ? "grid-cols-3" : "grid-cols-2"}`}
            >
              {its.map((it) => (
                <div key={it.key} className="min-w-0">
                  <Tile it={it} className="aspect-[4/5] w-full" {...tileProps} />
                  {capOf(it) && <Caption text={capOf(it)} small={trio} />}
                  {anyCap && <div className="h-2" />}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {showAdd && (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#141414] pt-3.5">
          <span className="mg-serif text-[22px] italic leading-[1.1] text-[#141414]">
            Yours go here.
          </span>
          <button
            type="button"
            onClick={onAdd}
            className="mg-k h-11 shrink-0 rounded-[2px] bg-[#141414] px-[18px] text-[11px] text-white active:scale-95 transition"
          >
            {addLabel}
          </button>
        </div>
      )}
    </div>
  );
}

// MAGAZINE'S INVITE (Dec 24; canvas row "Invites"). A cover: the kicker,
// the headline in serif with its last word italic, the ruled place / date
// line, "Hosted by" at the foot. With no photo the day of the month is the
// picture, big and red. With the host's photo it runs edge to edge in full
// colour under two dark fades, words in white. Laid out at 366 x 512
// inside InviteFrame; bottom right stays free of words for the picker's
// pencil. No Flanit mark.
export function MagazineInvite({ words, photo }) {
  const size = inviteTitleSize(words.title, [78, 56, 42]);
  const ink = photo ? "#ffffff" : INK;
  return (
    <>
      {photo ? (
        <>
          <InvitePhoto src={photo} />
          <span className="absolute inset-x-0 top-0" style={{ height: 250, background: "linear-gradient(rgba(12,10,8,0.8), rgba(12,10,8,0))" }} />
          <span className="absolute inset-x-0 bottom-0" style={{ height: 190, background: "linear-gradient(rgba(12,10,8,0), rgba(12,10,8,0.8))" }} />
        </>
      ) : (
        <>
          <span className="mg-paper absolute inset-0" />
          <span className="absolute inset-x-0 top-0 bg-[#141414]" style={{ height: 6 }} />
          {words.day && (
            <>
              <p
                className="mg-serif absolute italic"
                style={{ left: 10, bottom: 64, margin: 0, fontSize: 264, lineHeight: 0.8, letterSpacing: "-0.04em", color: RED }}
              >
                {words.day}
              </p>
              <span className="mg-k absolute" style={{ left: words.day.length > 1 ? 268 : 150, bottom: 150, color: INK, lineHeight: 1.7 }}>
                {words.weekday}
                <br />
                {words.month}
                <br />
                {words.time}
              </span>
            </>
          )}
        </>
      )}
      <div className="absolute flex flex-col" style={{ left: 22, right: 22, top: 22, color: ink }}>
        <span className="mg-k" style={{ color: photo ? "#ffffff" : RED }}>You're invited</span>
        <p
          className="mg-serif break-words"
          style={{ margin: "4px 0 0 -2px", fontSize: size, lineHeight: 0.94, letterSpacing: "-0.02em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          <Headline title={words.title} />
        </p>
        <div
          className="mg-k flex justify-between gap-2.5"
          style={{ marginTop: 12, padding: "6px 0 5px", borderTop: `2px solid ${ink}`, borderBottom: `1px solid ${ink}` }}
        >
          <span className="min-w-0 line-clamp-2">{words.place}</span>
          <span className="shrink-0 whitespace-nowrap">{words.dateLine}</span>
        </div>
      </div>
      {words.host && (
        <p
          className="mg-serif absolute italic"
          style={{ left: 22, bottom: 20, margin: 0, maxWidth: 230, fontSize: 24, lineHeight: 1.1, color: photo ? "#ffffff" : "#3d3932" }}
        >
          Hosted by {words.host}
        </p>
      )}
    </>
  );
}

// The little picture on the Look picker's tile (cog → Look).
export function MagazinePreview({ title }) {
  return (
    <span className="mg-paper relative block h-24 overflow-hidden rounded-lg border border-[#e4dece]">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-[#141414]" />
      <span className="mg-serif absolute left-2 right-1 top-2 truncate text-[19px] leading-none text-[#141414]">
        <Headline title={title} />
      </span>
      <span className="absolute left-2 right-2 top-[33px] h-[4px] border-b border-t-2 border-[#141414]" />
      <span className="absolute bottom-2 left-2 top-[43px] w-[52%] bg-[#b9ab98]" />
      <span className="absolute right-2 top-[43px] h-[20px] w-[calc(48%-22px)] bg-[#8f8170]" />
      <span className="absolute bottom-2 right-2 h-[20px] w-[calc(48%-22px)] bg-[#d2c7b6]" />
    </span>
  );
}

// ── profile tiles (ProfileNights) ───────────────────────────────────────

const TILE =
  "mg-paper relative block w-full overflow-hidden rounded-[18px] border border-[#e4dece] text-left active:scale-[0.99] transition";

function TileRule({ place, right }) {
  return (
    <span className="mg-k mg-rule mt-2 flex justify-between gap-2.5 py-[5px] text-[#141414]">
      <span className="min-w-0 truncate">{place}</span>
      <span className="shrink-0 whitespace-nowrap">{right}</span>
    </span>
  );
}

// A night that's on now or been, in the profile list.
export function MagazineTile({ n, onOpen }) {
  const tense = nightTense(n.created_at);
  const live = tense === "now";
  const title = n.label || n.venue?.name || "Somewhere";
  const place = n.label && n.venue?.name ? n.venue.name : "";
  const whose =
    n.ownerName && n.ownerName !== "You" && n.isOthers ? `${n.ownerName}'s` : "";
  const pv = n.previews || [];
  const extra = n.photoCount - pv.length;
  return (
    <button type="button" onClick={onOpen} className={TILE} style={{ color: INK }}>
      <span className="block h-1 bg-[#141414]" aria-hidden="true" />
      <span className="block px-3.5 pb-3.5 pt-2.5">
        {live && (
          <span className="flex min-h-[22px] items-center">
            <OnNowTag className="ml-auto" />
          </span>
        )}
        <span className="mg-serif mt-0.5 block text-[30px] leading-[0.98] tracking-[-0.015em] break-words">
          <Headline title={title} />
        </span>
        <TileRule
          place={[place, whose].filter(Boolean).join(" · ")}
          right={magazineDateline(tense, n.created_at)}
        />
        {n.tagline && (
          <span className="mg-serif mt-2 block text-[18px] italic leading-[1.15] text-[#3d3932] line-clamp-2">
            {n.tagline}
          </span>
        )}
        {pv.length > 0 && (
          <span className="mt-3 flex h-[190px] gap-[3px]">
            <img src={pv[0].url} alt="" className="h-full min-w-0 flex-[1.2] object-cover" />
            {pv.length > 1 && (
              <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <img src={pv[1].url} alt="" className="min-h-0 w-full flex-1 object-cover" />
                {pv.length > 2 && (
                  <span className="flex min-h-0 flex-1 gap-[3px]">
                    {pv.slice(2, 4).map((p, i, arr) => (
                      <span key={p.id} className="relative min-w-0 flex-1">
                        <img src={p.url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                        {extra > 0 && i === arr.length - 1 && (
                          <span className="absolute inset-0 flex items-center justify-center bg-[#141414]/60 text-white">
                            <span className="mg-serif text-[22px] italic">+{extra}</span>
                          </span>
                        )}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            )}
          </span>
        )}
        {n.photoCount > 0 && (
          <span className="mt-2.5 block text-xs text-[#6b665c]">
            {n.photoCount} photo{n.photoCount === 1 ? "" : "s"}
          </span>
        )}
      </span>
    </button>
  );
}

// Coming up, on a profile.
export function MagazineComingTile({ n, onOpen }) {
  const title = n.label || n.venue?.name || "Somewhere";
  return (
    <button type="button" onClick={onOpen} className={TILE} style={{ color: INK }}>
      <span className="block h-1 bg-[#141414]" aria-hidden="true" />
      <span className="block px-3.5 pb-3.5 pt-2.5">
        <span className="mg-k block" style={{ color: n.invited ? RED : "#6b665c" }}>
          {n.invited ? "You're invited" : "Coming up"}
        </span>
        <span className="mg-serif mt-1 block text-[30px] leading-[0.98] tracking-[-0.015em] break-words">
          <Headline title={title} />
        </span>
        <TileRule
          place={n.venue?.name || ""}
          right={magazineDateline("coming_up", n.created_at)}
        />
      </span>
    </button>
  );
}
